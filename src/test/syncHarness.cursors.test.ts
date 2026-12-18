import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { db } from '@/db/dexie';

describe('QA-2 sync harness — cursor and full-sync invariants', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		await world.dispose();
	});

	it('full sync merges the previous delta (delete + completed update) and advances both cursors monotonically (#363/#367)', async () => {
		await world.addNote('notes/tasks.md', '- [ ] alpha\n- [ ] beta\n- [ ] gamma\n');
		expect(await world.sync()).toEqual({ ok: true });
		const alpha = world.tt.activeTasks().find(task => task.title === 'alpha')!;
		const beta = world.tt.activeTasks().find(task => task.title === 'beta')!;
		const gamma = world.tt.activeTasks().find(task => task.title === 'gamma')!;
		const beforeMeta = await db.meta.get('sync');
		const beforeCursor = Math.max(beforeMeta?.lastFullSync ?? 0, beforeMeta?.lastDeltaSync ?? 0);
		expect(beforeCursor).toBeGreaterThan(0);

		// Changes made while Obsidian was closed: one completed, one deleted.
		world.tt.remoteCompleteTask(alpha.id);
		world.tt.remoteDeleteTask(beta.id);

		const result = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(result).toEqual({ ok: true });

		const afterMeta = await db.meta.get('sync');
		expect(afterMeta?.lastFullSync).toBe(world.tt.checkpoint);
		expect(afterMeta?.lastDeltaSync).toBe(world.tt.checkpoint);
		expect(afterMeta?.lastFullSync).toBeGreaterThan(beforeCursor);
		expect(afterMeta?.lastDeltaSync).toBeGreaterThan(beforeCursor);

		const alphaRow = await db.tasks.where('taskId').equals(alpha.id).first();
		expect(alphaRow?.task.status).toBe(2);
		const betaRow = await db.tasks.where('taskId').equals(beta.id).first();
		expect(betaRow?.deleted).toBe(true);

		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toMatch(/- \[x\] alpha/);
		expect(text).toContain('beta');
		expect(world.markerCount(beta.id)).toBe(0);
		expect(world.markerCount(gamma.id)).toBe(1);
		expect(world.tt.task(gamma.id)?.status).toBe(0);
		await world.assertInvariants();
	});

	it('delta cursor advances monotonically across remote edits and keeps changes after retry', async () => {
		await world.addNote('notes/tasks.md', '- [ ] first\n');
		expect(await world.sync()).toEqual({ ok: true });
		const task = world.tt.activeTasks()[0];

		const cursors: number[] = [];
		for (let i = 1; i <= 3; i++) {
			world.tt.remoteUpdateTask(task.id, { title: `first v${i}` });
			expect(await world.sync()).toEqual({ ok: true });
			const meta = await db.meta.get('sync');
			cursors.push(meta?.lastDeltaSync ?? 0);
			expect(meta?.lastDeltaSync).toBe(world.tt.checkpoint);
		}
		expect(cursors[0]!).toBeGreaterThan(0);
		expect(cursors[1]!).toBeGreaterThan(cursors[0]!);
		expect(cursors[2]!).toBeGreaterThan(cursors[1]!);
		expect(world.vault.text('notes/tasks.md')).toContain('first v3');
		await world.assertInvariants();
	});

	it('delta after a full-only cursor falls back to lastFullSync instead of 0', async () => {
		await world.addNote('notes/tasks.md', '- [ ] fallback\n');
		expect(await world.sync()).toEqual({ ok: true });
		const theTask = world.tt.activeTasks()[0];

		// Establish a real full-only cursor while the task is active (snapshot non-empty).
		expect(await world.sync({ fullSync: true, trigger: 'startup' })).toEqual({ ok: true });
		const meta = await db.meta.get('sync');
		const fullCursor = meta?.lastFullSync ?? 0;
		expect(fullCursor).toBeGreaterThan(0);
		await db.meta.update('sync', { lastDeltaSync: 0 });
		world.tt.remoteUpdateTask(theTask.id, { title: 'fallback changed' });
		world.tt.clearLedgers();

		expect(await world.sync()).toEqual({ ok: true });
		const getUpdatedCalls = world.tt.callsFor('getUpdatedTasks');
		expect(getUpdatedCalls.length).toBeGreaterThan(0);
		expect(getUpdatedCalls[0]!.args[0]).toBe(fullCursor);
		expect(world.vault.text('notes/tasks.md')).toContain('fallback changed');
		await world.assertInvariants();
	});
});
