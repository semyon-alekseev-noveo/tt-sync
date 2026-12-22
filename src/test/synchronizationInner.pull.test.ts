/**
 * synchronizationInner integration — pull, deletion and cursor.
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

describe('synchronizationInner integration — pull, deletion and cursor', () => {
	beforeAll(async () => { await setupSyncInnerSuite(); });
	afterAll(() => { restoreSyncInnerSuite(); });
	beforeEach(async () => { await resetSyncInnerDb(); });

	it('pulls a remote task into dexie and asks the vault to add it', async () => {
		const world = await makeWorld();
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 80;
			return {
				update: [{
					id: TASK,
					projectId: 'proj-1',
					title: 'from ticktick',
					content: '',
					status: 0,
					modifiedTime: '2026-10-19T01:00:00.000+0000',
					tags: [],
				}],
				delete: [],
			};
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result).toEqual({ ok: true });
		const row = await db.tasks.where('taskId').equals(TASK).first();
		expect(row?.task.title).toBe('from ticktick');
		expect(row?.deleted).toBeFalsy();
		const meta = await db.meta.get('sync');
		expect(meta?.lastDeltaSync).toBe(80);
		expect(world.writes.some(w => w.tasks.some(t => t.id === TASK))).toBe(true);
	});

	it('BUG-SYNC-SKIP-COMPLETED-IMPORT: completed recurring occurrence (repeatTaskId) is not added to the vault', async () => {
		const world = await makeWorld();
		const OCC = 'bbbbbbbbbbbbbbbbbbbbbbbb';
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 81;
			return {
				update: [{
					id: OCC, projectId: 'proj-1', title: 'daily', content: '', desc: '', status: 2,
					repeatTaskId: 'series-1', repeatFlag: '', tags: [],
					modifiedTime: '2026-10-19T01:00:00.000+0000', completedTime: '2026-10-19T01:00:00.000+0000',
				}],
				delete: [],
			};
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result).toEqual({ ok: true });
		expect(world.writes.some(w => w.tasks.some(t => t.id === OCC))).toBe(false);
	});

	it('AF-PROJ-SUBTASK-ROUTE: pulls a TT-born subtask of a project task into the project note', async () => {
		const world = await makeWorld();
		const PARENT = 'cccccccccccccccccccccccc';
		const CHILD = 'bbbbbbbbbbbbbbbbbbbbbbbb';
		const noteForTask = (task: { tags?: string[]; parentId?: string }, byId?: ReadonlyMap<string, { tags?: string[]; parentId?: string }>): string | undefined => {
			if (task.tags?.includes('project/p')) return '10 Projects/P.md';
			const parent = task.parentId ? byId?.get(task.parentId) : undefined;
			return parent ? noteForTask(parent, byId) : undefined;
		};
		world.plugin.projectScheme.noteForTask = vi.fn(noteForTask);
		world.plugin.projectScheme.noteForParent = () => undefined;
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 85;
			return {
				update: [
					{ id: PARENT, projectId: 'proj-1', title: 'project task', content: '', desc: '', status: 0, modifiedTime: '2026-10-19T01:00:00.000+0000', tags: ['project/p'], parentId: '' },
					{ id: CHILD, projectId: 'proj-1', title: 'tt-born subtask', content: '', desc: '', status: 0, modifiedTime: '2026-10-19T01:00:00.000+0000', tags: [], parentId: PARENT },
				],
				delete: [],
			};
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result).toEqual({ ok: true });
		const write = world.writes.find(w => w.tasks.some(t => t.id === CHILD));
		expect(write?.path).toBe('10 Projects/P.md');
		const childCall = world.plugin.projectScheme.noteForTask.mock.calls.find(c => (c[0] as { id?: string }).id === CHILD);
		expect((childCall?.[1] as ReadonlyMap<string, { tags?: string[] }>)?.get(PARENT)?.tags).toContain('project/p');
	});

	it('marks a remote deletion and drops taskCommentMaps', async () => {
		const world = await makeWorld();
		putFile(world, 'notes/a.md', `- [ ] gone %%[ticktick_id:: ${TASK}]%%\n`);
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: { id: TASK, projectId: 'proj-1', title: 'gone', content: '', status: 0, modifiedTime: '2026-10-18T00:00:00.000+0000' } as never,
			updatedAt: 500,
			lastVaultSync: 500,
			file: 'notes/a.md',
			source: 'ticktick',
			deleted: false,
		});
		await upsertCommentMap({
			id: commentMapId(TASK, 'note'),
			taskId: TASK,
			projectId: 'proj-1',
			fingerprint: 'note',
			ticktickCommentId: 'c1',
			body: 'note',
		});
		world.api.getUpdatedTasks.mockImplementation(async () => {
			world.api.checkpoint = 90;
			return { update: [], delete: [TASK] };
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		const row = await db.tasks.where('taskId').equals(TASK).first();
		expect(row?.deleted).toBe(true);
		expect(await listCommentMapsForTask(TASK)).toEqual([]);
	});

	it('BUG-FULLSYNC-DELETE-CURSOR: full sync pulls delete[] from the previous cursor and sets both cursors', async () => {
		const world = await makeWorld();
		putFile(world, 'notes/full-gone.md', `- [ ] gone %%[ticktick_id:: ${TASK}]%%\n`);
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: { id: TASK, projectId: 'proj-1', title: 'gone', content: '', status: 0, modifiedTime: '2026-10-18T00:00:00.000+0000' } as never,
			updatedAt: 500,
			lastVaultSync: 500,
			file: 'notes/full-gone.md',
			source: 'ticktick',
			deleted: false,
		});
		const ALIVE = 'eeeeeeeeeeeeeeeeeeeeeeee';
		world.api.getUpdatedTasks.mockImplementation(async (since: number) => {
			world.api.checkpoint = 91;
			if (since === 1000) return { update: [], delete: [TASK] };
			return {
				update: [{
					id: ALIVE, projectId: 'proj-1', title: 'alive', content: '', status: 0,
					modifiedTime: '2026-10-19T01:00:00.000+0000', tags: [],
				}],
				delete: [],
			};
		});

		const result = await world.service.synchronizationInner(true, 'startup');

		expect(result).toEqual({ ok: true });
		expect(world.api.getUpdatedTasks.mock.calls.map((c: unknown[]) => c[0])).toContain(1000);
		expect(world.api.getUpdatedTasks).toHaveBeenCalledWith(0);
		const meta = await db.meta.get('sync');
		expect(meta?.lastFullSync).toBe(91);
		expect(meta?.lastDeltaSync).toBe(91);
		const row = await db.tasks.where('taskId').equals(TASK).first();
		expect(row?.deleted).toBe(true);
	});

	it('BUG-FULLSYNC-UPDATE-CURSOR: full sync applies a completed update from the previous delta that is absent from the snapshot', async () => {
		const world = await makeWorld();
		putFile(world, 'notes/full-done.md', `- [ ] done later %%[ticktick_id:: ${TASK}]%%\n`);
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: { id: TASK, projectId: 'proj-1', title: 'done later', content: '', desc: '', status: 0, modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [] } as never,
			updatedAt: 500,
			lastVaultSync: 500,
			file: 'notes/full-done.md',
			source: 'ticktick',
			deleted: false,
		});
		const ALIVE = 'eeeeeeeeeeeeeeeeeeeeeeee';
		world.api.getUpdatedTasks.mockImplementation(async (since: number) => {
			world.api.checkpoint = 92;
			if (since === 1000) {
				return {
					update: [{
						id: TASK, projectId: 'proj-1', title: 'done later', content: '', desc: '', status: 2,
						modifiedTime: '2026-10-19T01:00:00.000+0000', tags: [],
					}],
					delete: [],
				};
			}
			return {
				update: [{
					id: ALIVE, projectId: 'proj-1', title: 'alive', content: '', status: 0,
					modifiedTime: '2026-10-19T01:00:00.000+0000', tags: [],
				}],
				delete: [],
			};
		});

		const result = await world.service.synchronizationInner(true, 'startup');

		expect(result).toEqual({ ok: true });
		const row = await db.tasks.where('taskId').equals(TASK).first();
		expect(row?.task.status).toBe(2);
	});

	it('BUG-SYNC-SILENT-FAIL returns a failed result and does not advance the checkpoint', async () => {
		const world = await makeWorld();
		world.api.getUpdatedTasks.mockRejectedValue(new Error('network down'));
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result).toEqual({ ok: false, error: 'network down' });
		const meta = await db.meta.get('sync');
		expect(meta?.lastDeltaSync).toBe(1000);
		expect(getSettings().checkPoint).toBe(10);
	});
});
