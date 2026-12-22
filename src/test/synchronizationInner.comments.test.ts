/**
 * synchronizationInner integration — comments.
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

describe('synchronizationInner integration — comments', () => {
	beforeAll(async () => { await setupSyncInnerSuite(); });
	afterAll(() => { restoreSyncInnerSuite(); });
	beforeEach(async () => { await resetSyncInnerDb(); });

	it('pushes a locally edited file before pull', async () => {
		const world = await makeWorld();
		world.metadata['notes/push.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		putFile(world, 'notes/push.md', `- [ ] parent %%[ticktick_id:: ${TASK}]%%\n`, Date.now());
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		const detector = (world.service.plugin as { taskModificationDetector: { checkFileForModifications: ReturnType<typeof vi.fn> } }).taskModificationDetector;
		expect(detector.checkFileForModifications.mock.calls.some(
			(c) => c[0] === 'notes/push.md',
		)).toBe(true);
	});

	it('BUG-PULL-COMMENT-STALE rewrites the vault line when TickTick has an API comment the note lacks', async () => {
		const world = await makeWorld();
		const line = `- [ ] same title %%[ticktick_id:: ${TASK}]%%\n`;
		putFile(world, 'notes/a.md', line);
		world.metadata['notes/a.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 1,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/a.md',
			source: 'ticktick',
			deleted: false,
		});
		world.api.getTaskComments.mockResolvedValue([{ id: 'c1', title: 'from ticktick' }]);
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		expect(world.api.getTaskComments).toHaveBeenCalled();
		expect(world.writes.some(w => w.updating && w.tasks.some(t => t.id === TASK))).toBe(true);
	});

	it('BUG-COMMENT-NO-PUSH pushes comments when vault mtime is below TickTick checkpoint', async () => {
		const world = await makeWorld({ realDetector: true });
		await db.meta.update('sync', {
			lastFullSync: 5000,
			lastDeltaSync: 5000,
			lastVaultPushWallMs: 1000,
		});
		const line = `- [ ] parent %%[ticktick_id:: ${TASK}]%%`;
		const text = `${line}\n\t- 2026-10-19 20:00: gate-comment-push\n`;
		// Mtime after last push but before checkpoint — old code skipped pre-pull push.
		putFile(world, 'notes/push.md', text, 2000);
		world.metadata['notes/push.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'parent', content: '', desc: '', status: 0,
				lineHash: 'stale', tags: [], items: [], priority: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000',
			} as never,
			updatedAt: 1000,
			lastVaultSync: 1000,
			file: 'notes/push.md',
			source: 'obsidian',
			deleted: false,
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		expect(world.api.addTaskComment).toHaveBeenCalled();
		const meta = await db.meta.get('sync');
		expect(meta?.lastVaultPushWallMs).toBeGreaterThan(0);
	});

	it('BUG-COMMENT-INLINE push path sends a child comment through synchronizationInner', async () => {
		const world = await makeWorld({ realDetector: true });
		const line = `- [ ] parent %%[ticktick_id:: ${TASK}]%%`;
		const text = `${line}\n\t- 2026-10-19 20:00: hello from the note\n`;
		putFile(world, 'notes/push.md', text, Date.now());
		world.metadata['notes/push.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'parent', content: '', desc: '', status: 0,
				lineHash: 'stale', tags: [], items: [], priority: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000',
			} as never,
			updatedAt: 1000,
			lastVaultSync: 1000,
			file: 'notes/push.md',
			source: 'obsidian',
			deleted: false,
		});
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		const pushed = world.api.updateTask.mock.calls.length + world.api.addTaskComment.mock.calls.length;
		expect(pushed).toBeGreaterThan(0);
	});


	it('TP-IDLE-ZERO matched commentCount with vault threads does not getTaskComments', async () => {
		const world = await makeWorld();
		const id = 'aaaaaaaaaaaaaaaaaaaaaaaa';
		const lines = [
			`- [ ] same title %%[ticktick_id:: ${id}]%%`,
			'\t- 2026-10-21T11:25:21+07:00: comment 1',
			'\t- 2026-10-21T12:09:07+07:00: comment 2',
		].join('\n') + '\n';
		putFile(world, 'notes/quiet-comments.md', lines, 0);
		world.metadata['notes/quiet-comments.md'] = { TickTickTasks: [{ taskId: id }], defaultProjectId: 'proj-1' };
		const { TaskParser } = await import('@/taskParser');
		const { abyssLinesToNote } = await import('@/abyssFormat');
		const parser = new TaskParser({} as never, world.service.plugin as never);
		const taskLine = lines.split('\n')[0];
		const childLines = lines.split('\n').slice(1).filter(Boolean);
		const lineHash = await parser.getLineHash(taskLine + abyssLinesToNote(childLines));
		await db.tasks.put({
			localId: `tt:${id}`,
			taskId: id,
			task: {
				id, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 2, lineHash,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/quiet-comments.md',
			source: 'ticktick',
			deleted: false,
		});
		const writes = vaultWriteCount(world);
		const result = await world.service.synchronizationInner(false, 'manual');
		expect(result.ok).toBe(true);
		expect(writes.count()).toBe(0);
		expect(world.api.getTaskById).not.toHaveBeenCalled();
		expect(world.api.getTaskComments).not.toHaveBeenCalled();
		const perf = lastSyncPerf();
		expect(perf?.counts.commentsFetched).toBe(0);
		expect(perf?.counts.tasksProbedById).toBe(0);
	});

	it('TP-COMMENT-TT-DELETE removes a TickTick-deleted comment and the next sync writes nothing', async () => {
		const world = await makeWorld();
		const plugin = world.service.plugin as {
			app: unknown;
			lastLines?: Map<string, number>;
			fileOperation: unknown;
			fileTaskQueries: { filepathHasDefaultProjectID?: () => Promise<boolean> };
		};
		plugin.lastLines = new Map();
		plugin.fileTaskQueries.filepathHasDefaultProjectID = async () => true;
		const tagged = plugin as { tagService?: Record<string, unknown> };
		tagged.tagService = {
			...(tagged.tagService ?? {}),
			resolveHierarchicalLabel: () => null,
			getLabel: (name: string) => name,
			getParent: () => null,
			isKnownTag: () => true,
			resolveToName: (raw: string) => raw,
			addTag: async () => undefined,
		};
		plugin.fileOperation = new FileOperation(plugin.app as never, plugin as never);
		const body = '2026-10-20 12:00: deleted-in-ticktick';
		const text = `- [ ] same title %%[ticktick_id:: ${TASK}]%%\n\t- ${body}\n`;
		putFile(world, 'notes/a.md', text, 0);
		world.metadata['notes/a.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await upsertCommentMap({
			id: commentMapId(TASK, commentFingerprint(body)),
			taskId: TASK,
			projectId: 'proj-1',
			fingerprint: commentFingerprint(body),
			ticktickCommentId: 'c-old',
			body,
		});
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 0,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/a.md',
			source: 'ticktick',
			deleted: false,
		});
		world.api.getTaskComments.mockResolvedValue([]);
		world.api.addTaskComment.mockClear();
		const writes = vaultWriteCount(world);
		const first = await world.service.synchronizationInner(false, 'manual');
		expect(first.ok).toBe(true);
		const after = world.files.get('notes/a.md')?.text ?? '';
		if (after.includes('deleted-in-ticktick')) {
			const log = (await import('@/utils/logger')).default as { error: { mock: { calls: unknown[] } } };
			throw new Error(`writes=${writes.count()} err=${JSON.stringify(log.error.mock.calls).slice(0, 2500)}`);
		}
		expect(after).not.toContain('deleted-in-ticktick');
		// BUG-COMMENT-DELETE-REPOST / H3: persist/flush must not recreate the deleted comment.
		expect(world.api.addTaskComment).not.toHaveBeenCalled();
		expect(writes.count()).toBeGreaterThan(0);
		const afterFirst = writes.count();
		world.api.getTaskComments.mockClear();
		world.api.addTaskComment.mockClear();
		const second = await world.service.synchronizationInner(false, 'manual');
		expect(second.ok).toBe(true);
		expect(writes.count()).toBe(afterFirst);
		expect(world.api.getTaskComments).not.toHaveBeenCalled();
		expect(world.api.addTaskComment).not.toHaveBeenCalled();
	}, 20_000);

	it('TP-COMMENT-TT-DELETE #104: API-seed key match without a map does not re-POST and strips when the list is in scope', async () => {
		const world = await makeWorld({ realDetector: true });
		const plugin = world.service.plugin as {
			app: unknown;
			lastLines?: Map<string, number>;
			fileOperation: unknown;
			fileTaskQueries: { filepathHasDefaultProjectID?: () => Promise<boolean> };
		};
		plugin.lastLines = new Map();
		plugin.fileTaskQueries.filepathHasDefaultProjectID = async () => true;
		const tagged = plugin as { tagService?: Record<string, unknown> };
		tagged.tagService = {
			...(tagged.tagService ?? {}),
			resolveHierarchicalLabel: () => null,
			getLabel: (name: string) => name,
			getParent: () => null,
			isKnownTag: () => true,
			resolveToName: (raw: string) => raw,
			addTag: async () => undefined,
		};
		plugin.fileOperation = new FileOperation(plugin.app as never, plugin as never);
		const body = 'post288-ttdelete-seed';
		const commentId = '432b67b390c34e8db8d29585';
		const text = `- [ ] same title %%[ticktick_id:: ${TASK}]%%\n\t- ${body}\n`;
		putFile(world, 'notes/a.md', text, 0);
		world.metadata['notes/a.md'] = { TickTickTasks: [{ taskId: TASK }], defaultProjectId: 'proj-1' };
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 1,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/a.md',
			source: 'ticktick',
			deleted: false,
		});
		// No taskCommentMap: the comment was seeded on TickTick and mirrored as a vault bullet.
		world.api.getTaskComments.mockResolvedValue([{ id: commentId, title: body }]);
		world.api.addTaskComment.mockClear();
		const first = await world.service.synchronizationInner(false, 'manual');
		expect(first.ok).toBe(true);
		expect(world.api.addTaskComment).not.toHaveBeenCalled();
		const linked = await listCommentMapsForTask(TASK);
		expect(linked.map(m => m.ticktickCommentId)).toContain(commentId);

		// Push can rewrite tags on the parent line. Restore a quiet note and run
		// reconcile only, with the map the push just stored and commentCount 0
		// (the task pull after a TickTick delete). syncedLists includes proj-1.
		(plugin as { taskModificationDetector: { checkFileForModifications: ReturnType<typeof vi.fn>; checkFileForNewTasks: ReturnType<typeof vi.fn> } }).taskModificationDetector = {
			checkFileForModifications: vi.fn(async () => undefined),
			checkFileForNewTasks: vi.fn(async () => undefined),
		};
		putFile(world, 'notes/a.md', text, 0);
		await db.tasks.put({
			localId: `tt:${TASK}`,
			taskId: TASK,
			task: {
				id: TASK, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0,
				modifiedTime: '2026-10-18T00:00:00.000+0000', tags: [], commentCount: 0,
			} as never,
			updatedAt: 1000,
			lastVaultSync: 5000,
			file: 'notes/a.md',
			source: 'ticktick',
			deleted: false,
		});
		world.api.getTaskComments.mockResolvedValue([]);
		world.api.addTaskComment.mockClear();
		const second = await world.service.synchronizationInner(false, 'manual');
		expect(second.ok).toBe(true);
		expect(world.api.addTaskComment).not.toHaveBeenCalled();
		expect(world.files.get('notes/a.md')?.text ?? '').not.toContain(body);
	}, 20_000);
});
