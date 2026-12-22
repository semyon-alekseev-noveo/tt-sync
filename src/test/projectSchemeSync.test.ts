/**
 * QA-4 (#382): explicit traces for AF-2 / AF-3 project-scheme acceptance cases.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => {
	class TFile {
		path: string;
		basename: string;
		extension = 'md';
		stat = { mtime: 1, ctime: 1, size: 1 };
		constructor(path: string) {
			this.path = path;
			this.basename = path.split('/').pop()!.replace(/\.md$/i, '');
		}
	}
	class Notice { constructor(..._a: unknown[]) {} }
	return { TFile, Notice, TFolder: class {} };
});

import { TFile } from 'obsidian';

const settings: Record<string, unknown> = {};

vi.mock('@/settings', () => ({
	getSettings: () => settings,
	updateSettings: vi.fn((patch: Record<string, unknown>) => { Object.assign(settings, patch); }),
}));
vi.mock('@/db/projects', () => ({ getAllProjects: vi.fn() }));
vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@/services/writeTrace', () => ({ traceWrite: vi.fn() }));

import { getAllProjects } from '@/db/projects';
import { ProjectSchemeService } from '@/services/ProjectSchemeService';
import type { ITask } from '@/api/types/Task';

interface FakeNote {
	file: TFile;
	text: string;
	fm: Record<string, unknown>;
}

function makeApp(initial: Array<{ path: string; text: string; fm?: Record<string, unknown> }> = []) {
	const notes = new Map<string, FakeNote>();
	const folders = new Set<string>();
	const created: Array<{ path: string; text: string }> = [];
	const createFolder = vi.fn(async (path: string) => { folders.add(path); });
	const create = vi.fn(async (path: string, text: string) => {
		const file = new TFile(path);
		notes.set(path, { file, text, fm: {} });
		created.push({ path, text });
		return file;
	});
	for (const n of initial) {
		const file = new TFile(n.path);
		notes.set(n.path, { file, text: n.text, fm: n.fm ?? {} });
	}
	const app = {
		vault: {
			getAbstractFileByPath: (path: string) => {
				if (notes.has(path)) return notes.get(path)!.file;
				if (folders.has(path)) return { path };
				return null;
			},
			getMarkdownFiles: () => [...notes.values()].map(n => n.file),
			createFolder,
			create,
			read: async (file: { path: string }) => notes.get(file.path)?.text ?? '',
			process: async (file: { path: string }, fn: (data: string) => string) => {
				const note = notes.get(file.path);
				if (!note) return '';
				note.text = fn(note.text);
				return note.text;
			},
			adapter: { read: async () => { throw new Error('no abyss data'); } },
		},
		metadataCache: {
			getFileCache: (file: { path: string }) => {
				const note = notes.get(file.path);
				return note ? { frontmatter: note.fm, tags: [] } : null;
			},
		},
		fileManager: {
			processFrontMatter: async (file: { path: string }, fn: (fm: Record<string, unknown>) => void) => {
				const note = notes.get(file.path);
				if (!note) return;
				fn(note.fm);
			},
		},
		workspace: { iterateAllLeaves: () => undefined, activeEditor: null },
	};
	return { app, notes, created, createFolder };
}

function makePlugin(api: Record<string, unknown>) {
	return {
		tickTickRestAPI: api,
		saveSettings: vi.fn(async () => undefined),
		taskParser: {
			isMarkdownTask: (line: string) => /^\s*- \[[ xX!?~=-]\]/.test(line),
			getTickTickId: (line: string) => line.match(/ticktick_id::\s*([a-zA-Z0-9]+)/)?.[1],
		},
	};
}

function setupSettings() {
	Object.assign(settings, {
		projectSchemeEnabled: true,
		projectsFolder: '10 Projects',
		projectsListName: 'TTS-Projects',
		projectsListId: '',
		syncedLists: ['TTS-Projects'],
		projectTaskTags: ['project', 'obsidian'],
		projectSnapshot: {},
		SyncTag: '',
		SyncProject: '',
	});
	vi.mocked(getAllProjects).mockResolvedValue([
		{ id: 'inbox', name: 'TTS-Inbox' },
		{ id: 'proj', name: 'TTS-Projects' },
	] as never);
}

describe('project scheme sync (QA-4)', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		setupSettings();
	});

	it('AF-2: a projects-list parent task becomes a project note under 10 Projects/ with Active Zone, not a checkbox line', async () => {
		const { app, created, createFolder } = makeApp();
		const api = { createTask: vi.fn(), updateTask: vi.fn(), getTaskById: vi.fn() };
		const plugin = makePlugin(api);
		const scheme = new ProjectSchemeService(app as never, plugin as never);
		const parent = {
			id: 'parent-1',
			title: 'New Project',
			projectId: 'proj',
			parentId: '',
			tags: ['project', 'obsidian'],
			status: 0,
			content: 'project overview',
			desc: '',
		} as ITask;

		await scheme.run([parent]);

		expect(createFolder).toHaveBeenCalledWith('10 Projects');
		expect(created).toHaveLength(1);
		const note = created[0]!;
		expect(note.path).toBe('10 Projects/New Project.md');
		expect(note.text).toContain('## Active Zone');
		expect(note.text).toContain('system/project');
		expect(note.text).toContain('ticktick_id: parent-1');
		expect(note.text).toContain('project overview');
		expect(note.text).not.toMatch(/^\s*- \[[ xX]\] .*New Project/m);
		expect(note.text).not.toMatch(/^\s*- \[[ xX]\] .*parent-1/m);
		expect(api.createTask).not.toHaveBeenCalled();
	});

	it('AF-3: a new project note (10 Projects/, system/project) creates the projects-list parent task', async () => {
		const path = '10 Projects/Brand New.md';
		const { app, notes } = makeApp([
			{
				path,
				text: '---\ntags:\n  - system/project\n---\n\n## Active Zone\n',
				fm: { tags: ['system/project'] },
			},
		]);
		const createdParent = {
			id: 'new-parent',
			title: 'Brand New',
			projectId: 'proj',
			parentId: '',
			tags: ['obsidian', 'project'],
			status: 0,
			content: '',
			desc: '',
		} as ITask;
		const api = {
			createTask: vi.fn(async () => createdParent),
			updateTask: vi.fn(async (t: ITask) => t),
			getTaskById: vi.fn(),
			CloseTask: vi.fn(),
			OpenTask: vi.fn(),
		};
		const plugin = makePlugin(api);
		const scheme = new ProjectSchemeService(app as never, plugin as never);

		await scheme.run([]);

		expect(api.createTask).toHaveBeenCalledTimes(1);
		expect(api.createTask).toHaveBeenCalledWith(expect.objectContaining({
			title: 'Brand New',
			projectId: 'proj',
			parentId: '',
		}));
		expect(notes.get(path)?.fm.ticktick_id).toBe('new-parent');
	});
});
