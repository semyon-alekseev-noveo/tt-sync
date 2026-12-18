import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { db } from '@/db/dexie';

const COUNT = 12;

function taskLines(n: number): string {
	return Array.from({ length: n }, (_, i) => `- [ ] task ${i + 1}`).join('\n') + '\n';
}

describe('QA-2 sync harness — deletion-guard invariants', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		await world.dispose();
	});

	it('holds a vault→TickTick mass delete on a non-manual trigger: nothing is deleted and the cursor stays put', async () => {
		await world.addNote('notes/tasks.md', taskLines(COUNT));
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.activeTasks()).toHaveLength(COUNT);
		// Settle the created-task delta.
		expect(await world.sync()).toEqual({ ok: true });
		const beforeMeta = await db.meta.get('sync');
		const beforeFiles = await db.files.toArray();
		const beforeTaskCount = await db.tasks.count();
		expect(beforeFiles.length).toBeGreaterThan(0);

		// User deletes 11 of 12 lines: > count threshold and > percent threshold.
		world.editNote('notes/tasks.md', '- [ ] task 1\n');
		const result = await world.sync({ trigger: 'scheduled' });
		expect(result).toEqual({ ok: true });

		expect(world.tt.activeTasks()).toHaveLength(COUNT);
		const afterMeta = await db.meta.get('sync');
		expect(afterMeta?.lastDeltaSync).toBe(beforeMeta?.lastDeltaSync);
		expect(afterMeta?.lastFullSync).toBe(beforeMeta?.lastFullSync);
		expect(await db.tasks.count()).toBe(beforeTaskCount);
		const live = await world.liveRows();
		expect(live).toHaveLength(COUNT);
		// Removed lines are not resurrected by the held run.
		const text = world.vault.text('notes/tasks.md') ?? '';
		expect(text).toContain('task 1');
		expect(text).not.toContain('task 5');
		// A guard decision report was written to the adapter, not to a user note.
		expect([...world.vault.adapterFiles.keys()].some(path => path.includes('.tickticksync/reports/deletions-'))).toBe(true);
		await world.assertInvariants();
	});

	it('holds an empty-TickTick wipe-shaped delta: vault lines and local rows are preserved (BUG-208-EMPTY-TT-NO-AZ-STRIP)', async () => {
		await world.addNote('notes/tasks.md', taskLines(COUNT));
		expect(await world.sync()).toEqual({ ok: true });
		expect(await world.sync()).toEqual({ ok: true });
		const ids = world.tt.activeTasks().map(task => task.id);
		expect(ids).toHaveLength(COUNT);
		const beforeMeta = await db.meta.get('sync');

		// Everything disappears from TickTick while Obsidian was closed.
		for (const id of ids) world.tt.remoteDeleteTask(id);

		const result = await world.sync({ fullSync: true, trigger: 'startup' });
		expect(result).toEqual({ ok: true });

		const live = await world.liveRows();
		expect(live).toHaveLength(COUNT);
		for (const id of ids) expect(world.markerCount(id)).toBe(1);
		const text = world.vault.text('notes/tasks.md') ?? '';
		for (let i = 1; i <= COUNT; i++) expect(text).toContain(`task ${i}`);
		const afterMeta = await db.meta.get('sync');
		expect(afterMeta?.lastFullSync).toBe(beforeMeta?.lastFullSync);
		expect(afterMeta?.lastDeltaSync).toBe(beforeMeta?.lastDeltaSync);
		await world.assertInvariants();
	});
});
