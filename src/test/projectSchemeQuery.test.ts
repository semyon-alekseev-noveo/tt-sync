/**
 * AF-PROJECT-QUERY-WIRING — the project scheme uses Abyss `membershipQuery`
 * when available, falls back to folder + `system/project`, and no longer
 * follows a `project:` frontmatter link (option a).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => {
	class TFile { constructor(public path: string) {} }
	return { TFile, Notice: class { constructor(..._a: unknown[]) {} } };
});

import { TFile } from 'obsidian';

const settings: Record<string, unknown> = {};

vi.mock('@/settings', () => ({ getSettings: () => settings, updateSettings: vi.fn() }));
vi.mock('@/db/projects', () => ({ getAllProjects: vi.fn() }));
vi.mock('@/utils/logger', () => ({ default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

import { getAllProjects } from '@/db/projects';
import { ProjectSchemeService } from '@/services/ProjectSchemeService';

const PARENT = '6ad1dc711befa8582aceadd7';

function appWith(files: TFile[], fm: Record<string, unknown>, abyss?: unknown) {
	return {
		vault: {
			getAbstractFileByPath: (p: string) => files.find(f => f.path === p) ?? null,
			getMarkdownFiles: () => files,
			adapter: {
				read: vi.fn(async () => {
					if (abyss === undefined) throw new Error('no abyss data');
					return JSON.stringify(abyss);
				}),
			},
		},
		metadataCache: {
			getFileCache: (f: TFile) => ({ frontmatter: fm[f.path] }),
			getFirstLinkpathDest: () => null,
		},
	};
}

describe('AF-PROJECT-QUERY-WIRING', () => {
	beforeEach(() => {
		Object.assign(settings, {
			projectSchemeEnabled: true,
			projectsFolder: '10 Projects',
			projectsListName: 'TTS-Projects',
			projectsListId: '',
			syncedLists: ['TTS-Projects'],
			projectTaskTags: ['project', 'obsidian'],
		});
		vi.mocked(getAllProjects).mockResolvedValue([
			{ id: 'inbox', name: 'TTS-Inbox' },
			{ id: 'proj', name: 'TTS-Projects' },
		] as never);
	});

	it('recognizes a project outside 10 Projects/ when Abyss membershipQuery says so', async () => {
		const note = new TFile('notes/Kitchen.md');
		const app = appWith([note], { 'notes/Kitchen.md': { tags: ['myproj'], ticktick_id: PARENT } }, {
			projects: { membershipQuery: '#myproj', createFolder: 'notes' },
		});
		const scheme = new ProjectSchemeService(app as never, {} as never);
		await scheme.ensurePushContext();
		expect(scheme.resolveForFile('notes/Kitchen.md')).toEqual({
			parentId: PARENT, listId: 'proj', tag: 'project/kitchen', notePath: 'notes/Kitchen.md',
		});
	});

	it('does not treat a folder+tag note as a project when the Abyss query rejects it', async () => {
		const old = new TFile('10 Projects/Old.md');
		const app = appWith([old], { '10 Projects/Old.md': { tags: ['system/project'], ticktick_id: PARENT } }, {
			projects: { membershipQuery: '#myproj' },
		});
		const scheme = new ProjectSchemeService(app as never, {} as never);
		await scheme.ensurePushContext();
		expect(scheme.resolveForFile('10 Projects/Old.md')).toBeUndefined();
	});

	it('falls back to folder + system/project when Abyss data is unavailable', async () => {
		const note = new TFile('10 Projects/Old.md');
		const app = appWith([note], { '10 Projects/Old.md': { tags: ['system/project'], ticktick_id: PARENT } });
		const scheme = new ProjectSchemeService(app as never, {} as never);
		await scheme.ensurePushContext();
		expect(scheme.resolveForFile('10 Projects/Old.md')).toEqual({
			parentId: PARENT, listId: 'proj', tag: 'project/old', notePath: '10 Projects/Old.md',
		});
	});

	it('option (a): a project: frontmatter link does not make an ordinary note a project task', async () => {
		const daily = new TFile('00 Inbox/2026-12-11.md');
		const app = appWith([daily], { '00 Inbox/2026-12-11.md': { project: '[[Kitchen]]', ticktick_id: PARENT } }, {
			projects: { membershipQuery: '#system/project and "10 Projects/"' },
		});
		const scheme = new ProjectSchemeService(app as never, {} as never);
		await scheme.ensurePushContext();
		expect(scheme.resolveForFile('00 Inbox/2026-12-11.md')).toBeUndefined();
	});

	it('created project notes are checked against the query after creation', async () => {
		const src = readFileSync(join(__dirname, '../services/ProjectSchemeService.ts'), 'utf8');
		expect(src).toContain('creationFolder()');
		expect(src).toContain('ensureNoteMatchesQuery(at)');
		expect(src).toContain('ensureNoteMatchesQuery(path)');
	});
});
