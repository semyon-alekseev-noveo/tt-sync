import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { db } from '@/db/dexie';

/**
 * BUG-TAG-API-ONLY-REVERT (#357): a tag-only TickTick edit made through the REST
 * API keeps `modifiedTime` but changes `etag`. The pull must rewrite the vault
 * line for the tag change, otherwise the push phase re-asserts the stale vault
 * tag and drops the remote edit.
 */
describe('BUG-TAG-API-ONLY-REVERT (#357)', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld({
			settings: {
				tagMappings: [{ obsidian: 'area/work', ticktick: 'work' }],
				syncNoteContextTags: true,
			},
		});
	});

	afterEach(async () => {
		await world.dispose();
	});

	async function seedTask(): Promise<{ id: string; path: string }> {
		const path = 'notes/tagmap.md';
		await world.addNote(path, '- [ ] TAGMAP-1 #area/work\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0].id;
		expect(world.tt.task(id)?.tags).toContain('work');
		return { id, path };
	}

	it('pulls a remote tag-only API edit into the vault instead of reverting it', async () => {
		const { id, path } = await seedTask();

		world.tt.remoteTagOnlyEdit(id, ['obsidian', 'note/tagmap', 'office']);
		world.tt.clearLedgers();

		expect(await world.sync()).toEqual({ ok: true });

		// Remote edit survives; the plugin did not push the old `work` tag back.
		expect(world.tt.task(id)?.tags).toEqual(['obsidian', 'note/tagmap', 'office']);
		expect(world.tt.mutations.filter(m => m.method === 'updateTask')).toEqual([]);
		// Vault line shows the mapped/unmapped remote tags.
		const text = world.vault.text(path) ?? '';
		expect(text).toContain('#office');
		expect(text).not.toContain('#area/work');
		expect((await db.tasks.where('taskId').equals(id).first())?.task.tags).toContain('office');

		// A quiet follow-up sync stays quiet.
		world.tt.clearLedgers();
		const writes = world.vault.writes.length;
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
		expect(world.tt.mutationCount()).toBe(0);
		expect(world.vault.writes.length).toBe(writes);
		await world.assertInvariants();
	});

	it('keeps a local vault tag edit pushing after the remote tag change', async () => {
		const { id, path } = await seedTask();

		world.tt.remoteTagOnlyEdit(id, ['obsidian', 'note/tagmap', 'office']);
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.vault.text(path)).toContain('#office');

		// User changes the tag in Obsidian: mapped `area/work` wins locally.
		const current = world.vault.text(path) ?? '';
		world.editNote(path, current.replace('#office', '#area/work'));
		expect(await world.sync()).toEqual({ ok: true });

		expect(world.tt.task(id)?.tags).toContain('work');
		expect(world.tt.task(id)?.tags).not.toContain('office');
		expect(world.vault.text(path)).toContain('#area/work');
		expect(world.vault.text(path)).not.toContain('#office');
		await world.assertInvariants();
	});

	it('converges on a full sync when the tag-only edit never reached the delta', async () => {
		const { id, path } = await seedTask();
		// Settle the delta cursor past the task so the tag-only edit is invisible to delta.
		expect(await world.sync()).toEqual({ ok: true });

		world.tt.remoteTagOnlyEdit(id, ['obsidian', 'note/tagmap', 'office']);
		world.tt.clearLedgers();

		// Delta-only sync cannot see the row; crucially it must not revert the remote tags.
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.task(id)?.tags).toEqual(['obsidian', 'note/tagmap', 'office']);
		expect(world.tt.mutations.filter(m => m.method === 'updateTask')).toEqual([]);

		// The next full sync delivers the row and updates the vault line.
		expect(await world.sync({ fullSync: true })).toEqual({ ok: true });
		expect(world.tt.task(id)?.tags).toEqual(['obsidian', 'note/tagmap', 'office']);
		const text = world.vault.text(path) ?? '';
		expect(text).toContain('#office');
		expect(text).not.toContain('#area/work');
		await world.assertInvariants();
	});
});
