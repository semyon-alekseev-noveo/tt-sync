import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { listCommentMapsForTask } from '@/db/taskCommentMaps';

describe('QA-2 sync harness — comment convergence invariants', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		await world.dispose();
	});

	it('pushes a vault comment once, then a quiet sync performs no comment writes or deletes', async () => {
		await world.addNote('notes/tasks.md', '- [ ] commented\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		const line = world.vaultLinesFor(id)[0]!;

		world.editNote('notes/tasks.md', `${line}\n\t- 2026-06-01 12:00: vault note\n`);
		expect(await world.sync()).toEqual({ ok: true });

		const comments = world.tt.commentsFor(id);
		expect(comments).toHaveLength(1);
		expect(comments[0]!.title).toBe('vault note');
		expect(world.vault.text('notes/tasks.md')).toContain('vault note');
		expect((await listCommentMapsForTask(id)).length).toBeGreaterThan(0);
		await world.assertInvariants();

		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.tt.mutations).toEqual([]);
		expect(world.vault.writes.length).toBe(writes);
		expect(world.tt.commentsFor(id)).toHaveLength(1);
		await world.assertInvariants();
	});

	it('pulls a TickTick-only comment into the vault and keeps it across the next sync', async () => {
		await world.addNote('notes/tasks.md', '- [ ] commented\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;

		world.tt.seedComment(id, 'from ticktick');
		expect(await world.sync()).toEqual({ ok: true });

		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toContain('from ticktick');
		expect(world.tt.commentsFor(id)).toHaveLength(1);
		await world.assertInvariants();

		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.tt.mutations).toEqual([]);
		expect(world.vault.writes.length).toBe(writes);
		expect(world.vault.text('notes/tasks.md')).toContain('from ticktick');
		expect(world.tt.commentsFor(id)).toHaveLength(1);
	});

	it('removes a TickTick-deleted comment from the vault and does not re-POST it', async () => {
		await world.addNote('notes/tasks.md', '- [ ] commented\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		const line = world.vaultLinesFor(id)[0]!;
		world.editNote('notes/tasks.md', `${line}\n\t- 2026-06-01 12:00: vault note\n`);
		expect(await world.sync()).toEqual({ ok: true });
		const cid = world.tt.commentsFor(id)[0]!.id;

		world.tt.remoteDeleteComment(id, cid);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.vault.text('notes/tasks.md')).not.toContain('vault note');
		expect(world.tt.commentsFor(id)).toHaveLength(0);

		world.tt.clearLedgers();
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.callsFor('addTaskComment')).toEqual([]);
		expect(world.tt.mutations).toEqual([]);
		expect(world.tt.commentsFor(id)).toHaveLength(0);
		await world.assertInvariants();
	});

	it('does not mass-delete comments when the Comments API lookup fails (fail-open / unknown remote)', async () => {
		await world.addNote('notes/tasks.md', '- [ ] commented\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		world.tt.seedComment(id, 'alpha');
		world.tt.seedComment(id, 'beta');
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.commentsFor(id)).toHaveLength(2);
		expect(world.vault.text('notes/tasks.md')).toContain('alpha');
		expect(world.vault.text('notes/tasks.md')).toContain('beta');

		// Local title edit forces a push; every comment GET during this run fails open.
		const line = world.vaultLinesFor(id)[0]!;
		world.editNote('notes/tasks.md', `${line.replace('commented', 'commented renamed')}\n\t- 2026-06-01 12:00: alpha\n\t- 2026-06-01 12:01: beta\n`);
		world.tt.failNext('getTaskComments', { status: 500, times: 20 });
		expect(await world.sync()).toEqual({ ok: true });

		expect(world.tt.commentsFor(id)).toHaveLength(2);
		expect(world.tt.callsFor('deleteTaskComment')).toEqual([]);
		expect(world.tt.callsFor('addTaskComment')).toEqual([]);
		await world.assertInvariants();
	});
});
