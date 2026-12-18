import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { db } from '@/db/dexie';
import { getSettings } from '@/settings';

describe('QA-2 sync harness — fault injection and recovery', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		await world.dispose();
	});

	it('fails closed on API 500/429 without advancing the cursor, then applies the same delta on retry', async () => {
		await world.addNote('notes/tasks.md', '- [ ] fault target\n');
		expect(await world.sync()).toEqual({ ok: true });
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		const beforeMeta = await db.meta.get('sync');
		const beforeText = world.vault.text('notes/tasks.md');
		const beforeCheckPoint = getSettings().checkPoint;

		world.tt.remoteUpdateTask(id, { title: 'fault target v2' });

		world.tt.failNext('getUpdatedTasks', { status: 500 });
		const failed500 = await world.sync();
		expect(failed500.ok).toBe(false);
		expect(failed500.error).toMatch(/500/);
		expect((await db.meta.get('sync'))?.lastDeltaSync).toBe(beforeMeta?.lastDeltaSync);
		expect(getSettings().checkPoint).toBe(beforeCheckPoint);
		expect(world.vault.text('notes/tasks.md')).toBe(beforeText);
		expect(world.tt.checkpoint).not.toBeGreaterThan(beforeMeta?.lastDeltaSync ?? 0);

		world.tt.failNext('getUpdatedTasks', { status: 429 });
		const failed429 = await world.sync();
		expect(failed429.ok).toBe(false);
		expect(failed429.error).toMatch(/429/);
		expect((await db.meta.get('sync'))?.lastDeltaSync).toBe(beforeMeta?.lastDeltaSync);

		const retry = await world.sync();
		expect(retry).toEqual({ ok: true });
		const afterMeta = await db.meta.get('sync');
		expect(afterMeta?.lastDeltaSync).toBe(world.tt.checkpoint);
		expect(afterMeta?.lastDeltaSync).toBeGreaterThan(beforeMeta?.lastDeltaSync ?? 0);
		expect(world.vault.text('notes/tasks.md')).toContain('fault target v2');
		expect(world.tt.task(id)?.title).toBe('fault target v2');
		await world.assertInvariants();
	});

	it('recovers from a partial full-sync failure (previous delta ok, snapshot 500) and retries cleanly', async () => {
		await world.addNote('notes/tasks.md', '- [ ] one\n- [ ] two\n');
		expect(await world.sync()).toEqual({ ok: true });
		expect(await world.sync()).toEqual({ ok: true });
		const tasks = world.tt.activeTasks();
		const one = tasks.find(task => task.title === 'one')!;
		const two = tasks.find(task => task.title === 'two')!;
		expect(one && two).toBeTruthy();
		const beforeMeta = await db.meta.get('sync');

		world.tt.remoteUpdateTask(one.id, { title: 'one changed' });
		world.tt.remoteCompleteTask(two.id);

		// Full sync: call 1 = previous delta, call 2 = snapshot.
		world.tt.failOnNextCall('getUpdatedTasks', 2, { status: 500 });
		const failed = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(failed.ok).toBe(false);
		expect((await db.meta.get('sync'))?.lastFullSync).toBe(beforeMeta?.lastFullSync);
		expect((await db.meta.get('sync'))?.lastDeltaSync).toBe(beforeMeta?.lastDeltaSync);
		expect(world.vault.text('notes/tasks.md')).toContain('one');
		expect(world.vault.text('notes/tasks.md')).not.toContain('one changed');

		const retry = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(retry).toEqual({ ok: true });
		const afterMeta = await db.meta.get('sync');
		expect(afterMeta?.lastFullSync).toBe(afterMeta?.lastDeltaSync);
		expect(afterMeta?.lastFullSync).toBeGreaterThan(beforeMeta?.lastFullSync ?? 0);
		expect(world.vault.text('notes/tasks.md')).toContain('one changed');
		expect(world.vault.text('notes/tasks.md')).toMatch(/- \[x\] two/);
		await world.assertInvariants();
	});

	it('recovers from a failed vault write without losing the pulled task state', async () => {
		await world.addNote('notes/tasks.md', '- [ ] vault write target\n');
		expect(await world.sync()).toEqual({ ok: true });
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		const beforeText = world.vault.text('notes/tasks.md');

		world.tt.remoteUpdateTask(id, { title: 'vault write v2' });
		world.vault.failNextWrite({
			kind: 'process',
			error: new Error('simulated vault write failure'),
		});
		const first = await world.sync();
		// Fail closed: no stale vault line is pushed back over TickTick/Dexie.
		expect(first.ok).toBe(false);
		expect(first.error).toMatch(/Vault write failed/);
		expect(world.vault.text('notes/tasks.md')).toBe(beforeText);
		expect(world.tt.task(id)?.title).toBe('vault write v2');
		const stored = await db.tasks.where('taskId').equals(id).first();
		expect(stored?.task.title).toBe('vault write v2');
		await world.assertInvariants();

		expect(await world.sync()).toEqual({ ok: true });
		expect(world.vault.text('notes/tasks.md')).toContain('vault write v2');
		expect(world.markerCount(id)).toBe(1);
		await world.assertInvariants();
	});

	it('keeps an external vault edit made while a sync is running', async () => {
		await world.addNote('notes/tasks.md', '- [ ] alpha\n- [ ] beta\n');
		expect(await world.sync()).toEqual({ ok: true });
		expect(await world.sync()).toEqual({ ok: true });
		const tasks = world.tt.activeTasks();
		const alpha = tasks.find(task => task.title === 'alpha')!;
		const beta = tasks.find(task => task.title === 'beta')!;
		expect(alpha && beta).toBeTruthy();

		world.tt.remoteUpdateTask(alpha.id, { title: 'alpha remote' });
		let edited = false;
		const unhook = world.tt.hook('getUpdatedTasks', () => {
			if (edited) return;
			edited = true;
			// A user saves the note while the sync is in flight (before the push phase).
			const text = world.vault.text('notes/tasks.md') ?? '';
			world.vault.writeUser('notes/tasks.md', text.replace('beta', 'beta edited during sync'));
		});
		try {
			expect(await world.sync()).toEqual({ ok: true });
		} finally {
			unhook();
		}

		expect(world.tt.task(alpha.id)?.title).toBe('alpha remote');
		expect(world.tt.task(beta.id)?.title).toBe('beta edited during sync');
		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toContain('alpha remote');
		expect(text).toContain('beta edited during sync');
		expect(world.markerCount(alpha.id)).toBe(1);
		expect(world.markerCount(beta.id)).toBe(1);

		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.vault.writes.length).toBe(writes);
		await world.assertInvariants();
	});
});
