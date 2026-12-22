import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { db } from '@/db/dexie';
import { TaskDeletionModal } from '@/modals/TaskDeletionModal';

describe('QA-2 sync harness — lifecycle invariants', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		await world.dispose();
	});

	it('creates a TickTick task from a new vault checkbox and keeps state idempotent on a quiet sync', async () => {
		await world.addNote('notes/tasks.md', '- [ ] buy milk\n');
		const first = await world.sync();
		expect(first).toEqual({ ok: true });

		const tasks = world.tt.activeTasks();
		expect(tasks).toHaveLength(1);
		expect(tasks[0].title).toBe('buy milk');
		expect(world.markerCount(tasks[0].id)).toBe(1);
		expect(await world.liveRows()).toHaveLength(1);
		await world.assertInvariants();

		world.tt.clearLedgers();
		const writesBefore = world.vault.writes.length;
		const journalBefore = await db.journal.count();
		const second = await world.sync();
		expect(second).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.tt.mutationCount()).toBe(0);
		expect(world.vault.writes.length).toBe(writesBefore);
		const journalRows = await db.journal.orderBy('id').toArray();
		const quietEntries = journalRows.slice(journalBefore);
		expect(quietEntries.map(entry => entry.action)).toEqual(['sync:start', 'pull:complete', 'sync:end']);
		await world.assertInvariants();
	});

	it('converges title edit, complete, remote reopen and remote complete across syncs without duplicates', async () => {
		await world.addNote('notes/tasks.md', '- [ ] buy milk\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;

		// Vault title edit -> TickTick update.
		world.editNote('notes/tasks.md', `- [ ] buy oat milk #obsidian %%[ticktick_id:: ${id}]%%\n`);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.task(id)?.title).toBe('buy oat milk');
		expect(world.markerCount(id)).toBe(1);
		expect(await world.liveRows()).toHaveLength(1);
		await world.assertInvariants();

		// Vault completion -> TickTick completed.
		world.editNote('notes/tasks.md', `- [x] buy oat milk #obsidian %%[ticktick_id:: ${id}]%%\n`);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.task(id)?.status).toBe(2);
		await world.assertInvariants();

		// TickTick reopen -> vault checkbox becomes open again.
		world.tt.remoteReopenTask(id);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.task(id)?.status).toBe(0);
		expect(world.vault.text('notes/tasks.md')).toMatch(/- \[ \] buy oat milk/);
		await world.assertInvariants();

		// TickTick complete -> vault checkbox checked.
		world.tt.remoteCompleteTask(id);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.vault.text('notes/tasks.md')).toMatch(/- \[x\] buy oat milk/);
		expect(world.markerCount(id)).toBe(1);
		await world.assertInvariants();

		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.vault.writes.length).toBe(writes);
	});

	it('does not resurrect a TickTick-deleted task and detaches its marker, keeping checklist text', async () => {
		await world.addNote('notes/tasks.md', '- [ ] gone soon\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;

		world.tt.remoteDeleteTask(id);
		expect(await world.sync()).toEqual({ ok: true });

		const row = await db.tasks.where('taskId').equals(id).first();
		expect(row?.deleted).toBe(true);
		expect(world.markerCount(id)).toBe(0);
		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toContain('gone soon');
		expect(text).not.toContain(`ticktick_id:: ${id}`);
		await world.assertInvariants();

		// No duplicate create / resurrection on later syncs.
		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.activeTasks()).toHaveLength(0);
		expect(world.tt.mutationCount()).toBe(0);
		expect(world.vault.writes.length).toBe(writes);
		await world.assertInvariants();
	});

	it('DEL-1: deletes the TickTick task when its vault line is removed and confirmed, then stays converged', async () => {
		await world.addNote('notes/tasks.md', '- [ ] keep\n- [ ] remove me\n');
		expect(await world.sync()).toEqual({ ok: true });
		const removeId = world.tt.activeTasks().find(task => task.title === 'remove me')!.id;
		const keepId = world.tt.activeTasks().find(task => task.title === 'keep')!.id;

		const showModal = vi.spyOn(TaskDeletionModal.prototype, 'showModal').mockResolvedValue({ confirmed: true });
		try {
			const keepMarker = `#obsidian %%[ticktick_id:: ${keepId}]%%`;
			world.editNote('notes/tasks.md', `- [ ] keep #obsidian %%[ticktick_id:: ${keepId}]%%\n`);
			expect(world.vault.text('notes/tasks.md')).toContain(keepMarker);
			expect(await world.sync()).toEqual({ ok: true });
		} finally {
			showModal.mockRestore();
		}

		expect(world.tt.isDeleted(removeId)).toBe(true);
		expect(world.tt.task(keepId)?.status).toBe(0);
		expect(world.markerCount(removeId)).toBe(0);
		expect(world.markerCount(keepId)).toBe(1);
		const row = await db.tasks.where('taskId').equals(removeId).first();
		expect(row?.deleted).toBe(true);
		await world.assertInvariants();

		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.mutationCount()).toBe(0);
		expect(world.vault.writes.length).toBe(writes);
		await world.assertInvariants();
	});

	it('does not import a completed recurring occurrence into the vault (#369 / BUG-SYNC-SKIP-COMPLETED-IMPORT)', async () => {
		world.seedTask({ id: 'bbbbbbbbbbbbbbbbbbbbbbbb', title: 'daily done', status: 2, repeatTaskId: 'series-1', completedTime: '2026-06-01T12:00:00.000+0000' });
		const active = world.seedTask({ id: 'cccccccccccccccccccccccc', title: 'daily live', status: 0, repeatFlag: 'FREQ=DAILY;INTERVAL=1' });

		const result = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(result).toEqual({ ok: true });
		expect(world.markerCount('bbbbbbbbbbbbbbbbbbbbbbbb')).toBe(0);
		expect(world.markerCount(active.id)).toBe(1);
		expect(world.vault.allText()).not.toContain('daily done');
		await world.assertInvariants();
	});

	it('invariant checker rejects deliberate state corruption (negative check)', async () => {
		await world.addNote('notes/tasks.md', '- [ ] clean task\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		const goodText = world.vault.text('notes/tasks.md') ?? '';

		// Duplicate marker corruption in the vault.
		world.vault.seedFile('notes/tasks.md', goodText + goodText);
		await expect(world.assertInvariants()).rejects.toThrow(/duplicate vault task marker/);

		// Duplicate Dexie row corruption.
		world.vault.seedFile('notes/tasks.md', goodText);
		const row = await db.tasks.where('taskId').equals(id).first();
		await db.tasks.put({ ...row!, localId: `dup:${id}` });
		await expect(world.assertInvariants()).rejects.toThrow(/duplicate Dexie task row/);
	});

	it('Reset bootstrap (empty Dexie, checkPoint 0) keeps checklist text and does not strip vault lines', async () => {
		const ghost = 'aaaaaaaaaaaaaaaaaaaaaaaa';
		const live = 'dddddddddddddddddddddddd';
		world.seedTask({ id: live, title: 'remote live' });
		await world.addNote('notes/tasks.md', `- [ ] keep me %%[ticktick_id:: ${ghost}]%%\n`);
		// Simulate Reset local sync cache: Dexie empty, cursor/checkPoint zero.
		await db.tasks.clear();
		await db.files.clear();
		await db.projects.clear();
		await db.meta.update('sync', { lastFullSync: 0, lastDeltaSync: 0, lastVaultPushWallMs: 0, pluginWriteMtimes: {} });
		await world.addProject({ id: 'proj-1', name: 'TTS-Inbox' });
		const { updateSettings } = await import('@/settings');
		updateSettings({ checkPoint: 0 }, { persist: false });

		const result = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(result).toEqual({ ok: true });
		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toContain('keep me');
		expect(text).not.toContain(`ticktick_id:: ${ghost}`);
		// The remote task still imported after bootstrap.
		expect(world.markerCount(live)).toBe(1);
		await world.assertInvariants();
	});
});
