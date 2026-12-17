import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	contents: new Map<string, string>(),
	notices: [] as string[],
}));

vi.mock('obsidian', () => {
	class Notice {
		constructor(message: string) { h.notices.push(message); }
	}
	class TFolder {
		constructor(public path: string) {}
	}
	return { Notice, TFolder };
});

vi.mock('@/sync/vault-io', () => ({
	readNoteForWrite: vi.fn(async (_app: unknown, f: { path: string }) => h.contents.get(f.path) ?? ''),
	commitVaultText: vi.fn(async (_app: unknown, f: { path: string }, _snap: string, next: string) => {
		h.contents.set(f.path, next);
	}),
}));

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(), trace: vi.fn() },
}));

import { TFolder } from 'obsidian';
import { migrateSettingsVaultChange } from '@/settingsVaultMigrate';
import { commitVaultText, readNoteForWrite } from '@/sync/vault-io';

type FakeFile = { path: string };

function makeApp(files: FakeFile[], folders: string[] = []) {
	const folderSet = new Set(folders);
	const vault = {
		getMarkdownFiles: () => files,
		getAbstractFileByPath: (p: string) => {
			const f = files.find(x => x.path === p);
			if (f) return f;
			return folderSet.has(p) ? new TFolder(p) : null;
		},
		createFolder: vi.fn(async (p: string) => {
			folderSet.add(p);
			return new TFolder(p);
		}),
		rename: vi.fn(async (file: FakeFile, dest: string) => {
			const content = h.contents.get(file.path);
			const idx = files.indexOf(file);
			if (idx >= 0) files[idx] = { ...file, path: dest };
			if (content !== undefined) {
				h.contents.delete(file.path);
				h.contents.set(dest, content);
			}
		}),
	};
	return { vault, folderSet };
}

describe('migrateSettingsVaultChange (#66 settings-change vault migration)', () => {
	beforeEach(() => {
		h.contents.clear();
		h.notices.length = 0;
		vi.clearAllMocks();
	});

	it('rewrites renamed tags only on synced lines outside fences and reports the count', async () => {
		const files: FakeFile[] = [{ path: 'notes/a.md' }, { path: 'notes/b.md' }, { path: 'notes/c.md' }];
		h.contents.set('notes/a.md', '- [ ] Synced #area/work %%[ticktick_id:: abcdefabcdefabcdefabcdef]%%');
		h.contents.set('notes/b.md', '- [ ] Unsynced #area/work');
		h.contents.set('notes/c.md', '```\n- [ ] Fenced #area/work %%[ticktick_id:: abcdefabcdefabcdefabcdee]%%\n```');
		const app = makeApp(files, ['notes']);

		await migrateSettingsVaultChange(
			app as never,
			{ tagMappings: [{ obsidian: 'area/work', ticktick: 'work' }] },
			{ tagMappings: [{ obsidian: 'context/work', ticktick: 'work' }] },
		);

		expect(readNoteForWrite).toHaveBeenCalledTimes(3);
		expect(commitVaultText).toHaveBeenCalledTimes(1);
		expect(h.contents.get('notes/a.md')).toContain('#context/work');
		expect(h.contents.get('notes/b.md')).toContain('#area/work');
		expect(h.contents.get('notes/c.md')).toContain('#area/work');
		expect(h.notices).toEqual([
			expect.stringContaining('renamed #area/work → #context/work in 1 note(s)'),
		]);
	});

	it('is a no-op when mappings and projects folder did not change', async () => {
		const files: FakeFile[] = [{ path: 'notes/a.md' }];
		h.contents.set('notes/a.md', '- [ ] Task #area/work %%[ticktick_id:: abcdefabcdefabcdefabcdef]%%');
		const app = makeApp(files, ['notes', '10 Projects']);
		const snap = { tagMappings: [{ obsidian: 'area/work', ticktick: 'work' }], projectsFolder: '10 Projects' };

		await migrateSettingsVaultChange(app as never, snap, snap);

		expect(readNoteForWrite).not.toHaveBeenCalled();
		expect(commitVaultText).not.toHaveBeenCalled();
		expect(app.vault.rename).not.toHaveBeenCalled();
		expect(h.notices).toEqual([]);
	});

	it('moves project notes to the new projects folder and creates missing subfolders', async () => {
		const files: FakeFile[] = [{ path: '10 Projects/a.md' }, { path: '10 Projects/sub/b.md' }];
		h.contents.set('10 Projects/a.md', 'A');
		h.contents.set('10 Projects/sub/b.md', 'B');
		const app = makeApp(files, ['10 Projects', '20 Projects']);

		await migrateSettingsVaultChange(
			app as never,
			{ projectsFolder: '10 Projects' },
			{ projectsFolder: '20 Projects' },
		);

		expect(app.vault.createFolder).toHaveBeenCalledWith('20 Projects/sub');
		expect(app.vault.rename).toHaveBeenCalledTimes(2);
		expect(files.map(f => f.path).sort()).toEqual(['20 Projects/a.md', '20 Projects/sub/b.md']);
		expect(h.contents.get('20 Projects/a.md')).toBe('A');
		expect(h.contents.get('20 Projects/sub/b.md')).toBe('B');
		expect(h.notices).toEqual([expect.stringContaining('moved 2 project note(s) from 10 Projects to 20 Projects')]);
	});

	it('keeps a note when the destination already exists', async () => {
		const files: FakeFile[] = [{ path: '10 Projects/a.md' }, { path: '10 Projects/b.md' }, { path: '20 Projects/a.md' }];
		h.contents.set('10 Projects/a.md', 'OLD');
		h.contents.set('10 Projects/b.md', 'B');
		h.contents.set('20 Projects/a.md', 'EXISTING');
		const app = makeApp(files, ['10 Projects', '20 Projects']);

		await migrateSettingsVaultChange(
			app as never,
			{ projectsFolder: '10 Projects' },
			{ projectsFolder: '20 Projects' },
		);

		expect(app.vault.rename).toHaveBeenCalledTimes(1);
		expect(files.map(f => f.path).sort()).toEqual(['10 Projects/a.md', '20 Projects/a.md', '20 Projects/b.md']);
		expect(h.contents.get('20 Projects/a.md')).toBe('EXISTING');
		expect(h.notices).toEqual([expect.stringContaining('moved 1 project note(s)')]);
	});
});
