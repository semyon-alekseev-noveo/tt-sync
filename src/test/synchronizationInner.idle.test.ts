/**
 * synchronizationInner integration — idle, editor safety and pull-wins-local.
 * Split from the former mega integration file (QA-5 #384); shared world in ./helpers/syncInnerWorld.
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/db/dexie';
import { getSettings } from '@/settings';
import { lastSyncPerf } from '@/sync/perf';
import { noteEditorActivity, clearEditorActivity } from '@/services/editorActivity';
import { commitVaultText, readNoteForWrite } from '@/sync/vault-io';
import { upsertCommentMap, listCommentMapsForTask, commentMapId } from '@/db/taskCommentMaps';
import { commentFingerprint } from '@/abyssFormat';
import { FileOperation } from '@/fileOperation';
import { TaskParser } from '@/taskParser';
import {
	makeWorld,
	putFile,
	vaultWriteCount,
	TASK,
	setupSyncInnerSuite,
	restoreSyncInnerSuite,
	resetSyncInnerDb,
	type World,
} from './helpers/syncInnerWorld';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

describe('synchronizationInner integration — idle, editor safety and pull-wins-local', () => {
	beforeAll(async () => { await setupSyncInnerSuite(); });
	afterAll(() => { restoreSyncInnerSuite(); });
	beforeEach(async () => { await resetSyncInnerDb(); });

	it('TP-IDLE-ZERO idle sync does not probe each quiet task', async () => {
		const world = await makeWorld();
		let reads = 0;
		const vault = (world.service.plugin as { app: { vault: { read: (f: { path: string }) => Promise<string> } } }).app.vault;
		const origRead = vault.read;
		vault.read = async (f: { path: string }) => { reads++; return origRead(f); };
		const ids = ['aaaaaaaaaaaaaaaaaaaaaaaa', 'bbbbbbbbbbbbbbbbbbbbbbbb', 'cccccccccccccccccccccccc'];
		const lines = ids.map(id => `- [ ] same title %%[ticktick_id:: ${id}]%%`).join('\n')
			+ '\n- [ ] local title %%[ticktick_id:: dddddddddddddddddddddddd]%%'
			+ '\n- [ ] gone %%[ticktick_id:: eeeeeeeeeeeeeeeeeeeeeeee]%%\n';
		putFile(world, 'notes/idle.md', lines, 0);
		const quiet = (id: string, title: string, deleted = false) => db.tasks.put({
			localId: `tt:${id}`,
			taskId: id,
			task: {
				id, projectId: 'proj-1', title, content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [],
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/idle.md',
			source: 'ticktick',
			deleted,
		});
		for (const id of ids) await quiet(id, 'same title');
		await quiet('dddddddddddddddddddddddd', 'ticktick title');
		await quiet('eeeeeeeeeeeeeeeeeeeeeeee', 'gone', true);
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		expect(world.api.getTaskById.mock.calls.length).toBe(0);
		expect(world.api.getTaskComments.mock.calls.length).toBe(0);
		const perf = lastSyncPerf();
		expect(perf?.ok).toBe(true);
		expect(perf?.trigger).toBe('manual');
		expect(perf?.counts.tasksProbedById).toBe(0);
		expect(perf?.counts.commentsFetched).toBe(0);
		expect(perf?.counts.tasksTotal).toBe(5);
		expect(perf?.counts.tasksChecked).toBe(5);
		expect(perf?.counts.tasksDelta).toBe(0);
		expect(perf?.phaseMs.pull).toBeGreaterThanOrEqual(0);
		expect(perf?.phaseMs.vaultReconcile).toBeGreaterThanOrEqual(0);
		expect(perf?.phaseMs.push).toBeGreaterThanOrEqual(0);
		expect(perf?.phaseMs.syncFiles).toBeGreaterThanOrEqual(0);
		expect(perf?.counts.httpByEndpoint.getTaskById ?? 0).toBe(0);
		// One shared plugin read of the note. The closed detach of the deleted line reads the file from disk again; vault.read itself is not cached.
		expect(reads).toBe(2);
		expect(reads).toBeLessThan(5);
	});

	it('TP-IDLE-ZERO a quiet sync performs zero vault writes', async () => {
		const world = await makeWorld();
		const id = 'aaaaaaaaaaaaaaaaaaaaaaaa';
		putFile(world, 'notes/quiet.md', `- [ ] same title %%[ticktick_id:: ${id}]%%\n`, 0);
		world.metadata['notes/quiet.md'] = { TickTickTasks: [{ taskId: id }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${id}`,
			taskId: id,
			task: {
				id, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 0,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/quiet.md',
			source: 'ticktick',
			deleted: false,
		});
		const writes = vaultWriteCount(world);
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		expect(world.writes).toEqual([]);
		expect(writes.count()).toBe(0);
		expect(world.api.getTaskById).not.toHaveBeenCalled();
		expect(world.api.getTaskComments).not.toHaveBeenCalled();
	});


	it('TP-NO-CARET-REWRITE does not roll the open line back to the copy just pushed', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		try {
			const world = await makeWorld({ realDetector: true });
			const plugin = world.service.plugin as {
				app: {
					vault: { getAbstractFileByPath: (p: string) => unknown };
					workspace: {
						activeEditor: unknown;
						getActiveFile: () => unknown;
						iterateAllLeaves?: (cb: (leaf: { view?: unknown }) => void) => void;
					};
				};
				fileOperation: { synchronizeToVault: (path: string, tasks: { id?: string; title?: string }[], updating: boolean) => Promise<unknown> };
			};
			const path = 'notes/open.md';
			const v1 = `- [ ] title v1 %%[ticktick_id:: ${TASK}]%%`;
			putFile(world, path, `${v1}\n`, 1_000);
			world.metadata[path] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
			await db.tasks.put({
				localId: `tt:${TASK}`,
				taskId: TASK,
				task: {
					id: TASK, projectId: 'proj-1', title: 'title v1', content: '', desc: '', status: 0,
					lineHash: 'stale', tags: [], items: [], priority: 0,
					modifiedTime: '2026-10-18T00:00:00.000+0000',
				} as never,
				updatedAt: 1000,
				lastVaultSync: 1000,
				file: path,
				source: 'obsidian',
				deleted: false,
			});
			const row = world.files.get(path)!;
			let buffer = `${v1}\n`;
			const transactions: string[] = [];
			const editor = {
				getValue: () => buffer,
				getLine: (i: number) => buffer.split('\n')[i] ?? '',
				lineCount: () => buffer.split('\n').length,
				hasFocus: () => true,
				getCursor: () => ({ line: 0, ch: 4 }),
				transaction: ({ changes }: { changes: { text: string }[] }) => {
					transactions.push(changes.map(c => c.text).join('\n'));
					for (const change of changes) {
						if (change.text) buffer = change.text.endsWith('\n') ? change.text : `${change.text}\n`;
					}
				},
				replaceRange: () => { transactions.push('replaceRange'); },
			};
			plugin.app.workspace.activeEditor = { file: row.file, editor };
			plugin.app.workspace.getActiveFile = () => row.file;
			plugin.app.workspace.iterateAllLeaves = (cb) => { cb({ view: { file: row.file, editor } }); };
			clearEditorActivity();
			await world.service.pushSettledActiveFile(path);
			transactions.length = 0;
			buffer = `- [ ] title v2 %%[ticktick_id:: ${TASK}]%%\n`;
			noteEditorActivity(path);
			vi.advanceTimersByTime(3000);
			plugin.fileOperation.synchronizeToVault = async (filePath, tasks, updating) => {
				world.writes.push({ path: filePath, tasks, updating });
				const file = plugin.app.vault.getAbstractFileByPath(filePath);
				if (!file) return false;
				const snapshot = await readNoteForWrite(plugin.app as never, file as never);
				const next = snapshot.split('\n').map(line => line.includes(TASK) ? v1 : line).join('\n');
				await commitVaultText(plugin.app as never, file as never, snapshot, next);
				return true;
			};
			const result = await world.service.synchronizationInner(false, 'manual');
			expect(result.ok).toBe(true);
			expect(buffer).toContain('title v2');
			expect(transactions.some(text => text.includes('title v1'))).toBe(false);
		} finally {
			vi.useRealTimers();
			clearEditorActivity();
		}
	});

	it('TP-ACTIVE-PUSH-DURING-SYNC treats a save during sync as a local edit next time', async () => {
		const world = await makeWorld({ realDetector: true });
		const path = 'notes/during.md';
		putFile(world, path, `- [ ] quiet %%[ticktick_id:: ${TASK}]%%\n`, 1_000);
		world.metadata[path] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.meta.update('sync', { lastFullSync: 0, lastDeltaSync: 0, lastVaultPushWallMs: 0 });
		let second = false;
		let pushesOnSecondPrePull = 0;
		world.api.getUpdatedTasks.mockImplementation(async () => {
			if (!second) {
				// A user save during this sync, after the push marker and before the sync ends.
				// The wait keeps the mtime later than that marker.
				await new Promise(r => setTimeout(r, 5));
				const row = world.files.get(path);
				if (row) row.file.stat.mtime = Date.now();
			}
			world.api.checkpoint = 60;
			return { update: [], delete: [] };
		});
		const first = await world.service.synchronizationInner(false, 'manual');
		expect(first.ok).toBe(true);
		second = true;
		const det = (world.service.plugin as { taskModificationDetector: { checkFileForModifications: (...args: unknown[]) => Promise<void> } }).taskModificationDetector;
		const spy = vi.spyOn(det, 'checkFileForModifications');
		// The mock replaces the method, so call through the prototype to avoid recursion.
		// Count only the pre-pull push. checkDB calls the same method with one argument later.
		spy.mockImplementation(async (...args: unknown[]) => {
			const stack = new Error().stack ?? '';
			// pre-pull push: path + optional pending + opts (BUG-RESET-CACHE-DELETE sticky flag)
			if (args[0] === path && args[1] == null && stack.includes('pushLocalEditsFirst')) pushesOnSecondPrePull++;
			return Object.getPrototypeOf(det).checkFileForModifications.apply(det, args);
		});
		const secondResult = await world.service.synchronizationInner(false, 'manual');
		expect(secondResult.ok).toBe(true);
		expect(pushesOnSecondPrePull).toBeGreaterThan(0);
		spy.mockRestore();
	});

	it('TP-NO-SELF-REPUSH does not rescan a file the plugin just wrote', async () => {
		const world = await makeWorld();
		putFile(world, 'notes/wrote.md', `- [ ] vault title %%[ticktick_id:: ${TASK}]%%\n`, 5_000);
		world.metadata['notes/wrote.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'ticktick title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [],
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/wrote.md',
			source: 'ticktick',
			deleted: false,
		});
		const plugin = world.service.plugin as {
			fileOperation: { synchronizeToVault: (...args: unknown[]) => Promise<unknown> };
			taskModificationDetector: { checkFileForModifications: ReturnType<typeof vi.fn> };
		};
		plugin.fileOperation.synchronizeToVault = vi.fn(async (path: unknown, tasks: unknown, updating: unknown) => {
			world.writes.push({ path: String(path), tasks: tasks as { id?: string }[], updating: Boolean(updating) });
			const row = world.files.get(String(path));
			if (row) row.file.stat.mtime = Date.now();
			return true;
		});
		const first = await world.service.synchronizationInner(false, 'manual');
		expect(first.ok).toBe(true);
		expect(world.writes.some(w => w.path === 'notes/wrote.md')).toBe(true);
		plugin.taskModificationDetector.checkFileForModifications.mockClear();
		const second = await world.service.synchronizationInner(false, 'manual');
		expect(second.ok).toBe(true);
		// TP-IDLE-MANUAL-SCOPE: quiet pre-pull is edited+active only; plugin write is
		// excluded by editedSince, so the second run must not pre-pull-rescan wrote.md.
		const pushCalls = plugin.taskModificationDetector.checkFileForModifications.mock.calls
			.filter((call: unknown[]) => call.length === 1);
		expect(pushCalls.map((c: unknown[]) => c[0])).not.toContain('notes/wrote.md');
	});


	it('RISK-PULL-WINS-LOCAL rewrites a stale vault line from the local winner', async () => {
		const world = await makeWorld();
		const id = '174174174174174174174174';
		const file = 'notes/local-win.md';
		putFile(world, file, `- [x] remote title %%[ticktick_id:: ${id}]%%\n\t- > remote body\n`);
		await db.tasks.put({
			localId: `tt:${id}`,
			taskId: id,
			task: {
				id,
				projectId: 'proj-1',
				title: 'local title',
				content: 'local body',
				desc: '',
				status: 0,
				modifiedTime: '2026-10-20T12:00:00.000+0000',
				etag: 'local-etag',
				lineHash: 'stale-not-the-vault-line',
				tags: [],
				items: [],
				priority: 0,
			} as never,
			updatedAt: 5_000,
			lastVaultSync: 5_000,
			file,
			source: 'obsidian',
			deleted: false,
		});
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 91;
			return {
				update: [{
					id,
					projectId: 'proj-1',
					title: 'remote title',
					content: 'remote body',
					status: 2,
					modifiedTime: '2026-10-19T12:00:00.000+0000',
					etag: 'remote-etag',
					tags: [],
				}],
				delete: [],
			};
		});

		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);

		const row = await db.tasks.where('taskId').equals(id).first();
		expect(row?.task.title).toBe('local title');
		expect(row?.task.content).toBe('local body');
		expect(row?.task.status).toBe(0);
		expect(row?.task.modifiedTime).toBe('2026-10-20T12:00:00.000+0000');

		const write = world.writes.find(w => w.updating && w.tasks.some(t => t.id === id));
		expect(write).toBeTruthy();
		const written = write!.tasks.find(t => t.id === id) as {
			title?: string;
			content?: string;
			status?: number;
			__localLwwRewrite?: boolean;
		};
		expect(written.title).toBe('local title');
		expect(written.content).toBe('local body');
		expect(written.status).toBe(0);
		expect(written.__localLwwRewrite).toBe(true);
	});

	it('RISK-PULL-WINS-LOCAL does not rewrite a vault line whose hash matches the local winner', async () => {
		const world = await makeWorld();
		const id = '174274274274274274274274';
		const file = 'notes/local-match.md';
		const line = `- [ ] local title %%[ticktick_id:: ${id}]%%`;
		const parser = (world.service.plugin as { taskParser: { getLineHash: (s: string) => Promise<string | undefined> } }).taskParser;
		const lineHash = await parser.getLineHash(line);
		expect(lineHash).toBeTruthy();
		putFile(world, file, `${line}\n`);
		await db.tasks.put({
			localId: `tt:${id}`,
			taskId: id,
			task: {
				id,
				projectId: 'proj-1',
				title: 'local title',
				content: '',
				desc: '',
				status: 0,
				modifiedTime: '2026-10-20T12:00:00.000+0000',
				etag: 'local-etag',
				lineHash,
				tags: [],
				items: [],
				priority: 0,
			} as never,
			updatedAt: 5_000,
			lastVaultSync: 5_000,
			file,
			source: 'obsidian',
			deleted: false,
		});
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 92;
			return {
				update: [{
					id,
					projectId: 'proj-1',
					title: 'remote title',
					content: 'remote body',
					status: 2,
					modifiedTime: '2026-10-19T12:00:00.000+0000',
					etag: 'remote-etag',
					tags: [],
				}],
				delete: [],
			};
		});

		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		const row = await db.tasks.where('taskId').equals(id).first();
		expect(row?.task.title).toBe('local title');
		expect(row?.task.status).toBe(0);
		expect(row?.task.content).toBe('');
		expect(world.writes.some(w => w.tasks.some(t => t.id === id))).toBe(false);
	});
});
