/**
 * AF-PROJ-MARKER-ONEPASS: a newly created project marker must get
 * `project/<slug>`, `project-status/<status>` and `desc` on the same sync.
 * BUG-PROJ-DESC-CACHE: a project note written outside Obsidian has no
 * metadataCache entry; its frontmatter must be read from disk, not treated as
 * empty (which used to blank `description`).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => {
	class TFile {
		basename: string;
		constructor(public path: string) {
			this.basename = path.split('/').pop()!.replace(/\.md$/i, '');
		}
	}
	return { TFile, Notice: class { constructor(..._a: unknown[]) {} } };
});

import { TFile } from 'obsidian';

const settings: Record<string, unknown> = {};

vi.mock('@/settings', () => ({
	getSettings: () => settings,
	updateSettings: vi.fn(),
}));
vi.mock('@/db/projects', () => ({ getAllProjects: vi.fn() }));
vi.mock('@/utils/logger', () => ({ default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));
vi.mock('@/sync/vault-io', () => ({
	commitFrontMatter: vi.fn(async () => {}),
	commitVaultText: vi.fn(),
	readNoteForWrite: vi.fn(async () => ''),
	syncRead: vi.fn(async () => ''),
}));
vi.mock('@/services/writeTrace', () => ({ traceWrite: vi.fn() }));

import { readNoteForWrite } from '@/sync/vault-io';
import { updateSettings } from '@/settings';
import { getAllProjects } from '@/db/projects';
import { ProjectSchemeService } from '@/services/ProjectSchemeService';
import type { ITask } from '@/api/types/Task';

const NOTE = '10 Projects/Probe.md';
const PROJECT_TAG = 'project/probe';
const STATUS_TAG = 'project-status/in-progress';
const DESCRIPTION = 'Probe description from Obsidian';

function appWith(note: TFile, fm: Record<string, unknown> | null) {
	return {
		vault: {
			getAbstractFileByPath: (p: string) => (p === NOTE ? note : null),
			getMarkdownFiles: () => [note],
			createFolder: vi.fn(),
			create: vi.fn(),
			rename: vi.fn(),
		},
		metadataCache: {
			getFileCache: () => (fm ? { frontmatter: fm } : null),
			getFirstLinkpathDest: () => null,
		},
		fileManager: { renameFile: vi.fn() },
	};
}

function pluginWith(created: ITask) {
	return {
		tickTickRestAPI: {
			getTaskById: vi.fn(),
			createTask: vi.fn().mockResolvedValue(created),
			updateTask: vi.fn(),
			CloseTask: vi.fn(),
			OpenTask: vi.fn(),
		},
		saveSettings: vi.fn(),
		taskParser: { isMarkdownTask: () => false, getTickTickId: () => undefined },
	};
}

function createdTask(): ITask {
	return {
		id: 'NEW', title: 'Probe', projectId: 'pl1', parentId: '', tags: ['project', 'obsidian'],
		desc: '', content: '', status: 0,
	} as ITask;
}

describe('project marker metadata', () => {
	beforeEach(() => {
		for (const k of Object.keys(settings)) delete settings[k];
		Object.assign(settings, {
			projectSchemeEnabled: true,
			projectsFolder: '10 Projects',
			projectsListName: 'ProjectsTest',
			projectsListId: '',
			syncedLists: ['ProjectsTest'],
			projectTaskTags: ['project', 'obsidian'],
			projectSnapshot: {},
		});
		vi.mocked(getAllProjects).mockResolvedValue([{ id: 'pl1', name: 'ProjectsTest' }] as never);
		vi.mocked(readNoteForWrite).mockResolvedValue('');
	});

	it('writes project tag, status tag and desc on the create sync', async () => {
		const note = new TFile(NOTE);
		const fm = { tags: ['system/project'], status: '🟢 In Progress', description: DESCRIPTION };
		const plugin = pluginWith(createdTask());
		const scheme = new ProjectSchemeService(appWith(note, fm) as never, plugin as never);

		await scheme.run([]);

		expect(plugin.tickTickRestAPI.createTask).toHaveBeenCalledTimes(1);
		expect(plugin.tickTickRestAPI.updateTask).toHaveBeenCalledTimes(1);
		const sent = plugin.tickTickRestAPI.updateTask.mock.calls[0][0] as ITask;
		expect(sent.id).toBe('NEW');
		expect(sent.tags).toContain(PROJECT_TAG);
		expect(sent.tags).toContain(STATUS_TAG);
		expect(sent.desc).toBe(DESCRIPTION);
		expect(vi.mocked(updateSettings)).toHaveBeenCalledWith({
			projectSnapshot: expect.objectContaining({
				NEW: expect.objectContaining({ description: DESCRIPTION }),
			}),
		});
		// Note frontmatter is the source; nothing to write back.
		expect(fm.description).toBe(DESCRIPTION);
	});

	it('reads frontmatter from disk when Obsidian has not indexed the note', async () => {
		const note = new TFile(NOTE);
		vi.mocked(readNoteForWrite).mockResolvedValue(
			`---\ntags:\n  - system/project\nstatus: "🟢 In Progress"\ndescription: ${DESCRIPTION}\n---\n# Probe\n`,
		);
		const plugin = pluginWith(createdTask());
		const scheme = new ProjectSchemeService(appWith(note, null) as never, plugin as never);

		await scheme.run([]);

		expect(plugin.tickTickRestAPI.createTask).toHaveBeenCalledTimes(1);
		const sent = plugin.tickTickRestAPI.updateTask.mock.calls[0][0] as ITask;
		expect(sent.tags).toContain(PROJECT_TAG);
		expect(sent.tags).toContain(STATUS_TAG);
		expect(sent.desc).toBe(DESCRIPTION);
	});
});
