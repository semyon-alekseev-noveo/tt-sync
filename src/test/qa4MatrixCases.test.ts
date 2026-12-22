/**
 * QA-4 (#382): explicit harness traces for open review-needed acceptance cases.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';
import { parseStatusListText } from '@/statusListMapping';
import { TaskDeletionModal } from '@/modals/TaskDeletionModal';
import { obsidianNotifier } from '@/ports';

describe('QA-4 coverage-matrix cases (harness)', () => {
	let world: SyncWorld;

	beforeEach(async () => {
		world = await createSyncWorld();
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		await world.dispose();
	});

	it('AF-1: empty syncedLists does not write TickTick tasks into the vault', async () => {
		await world.dispose();
		world = await createSyncWorld({ settings: { syncedLists: [] } });
		const remote = world.seedTask({ id: 'aaaaaaaaaaaaaaaaaaaaaaaa', title: 'remote task' });

		expect(await world.sync({ fullSync: true, trigger: 'manual' })).toEqual({ ok: true });

		expect(world.vault.allText()).not.toContain('remote task');
		expect(world.markerCount(remote.id)).toBe(0);
		await world.assertInvariants();
	});

	it('AF-7: moving a task to another mapped list rewrites the checkbox symbol on the same line', async () => {
		await world.dispose();
		world = await createSyncWorld({
			settings: {
				syncedLists: ['proj-1', 'wip'],
				statusListMappings: parseStatusListText('  = TTS-Inbox\n/ = TTS-WIP'),
				gtdStageVia: 'list',
			},
		});
		await world.addProject({ id: 'wip', name: 'TTS-WIP' });
		await world.addNote('notes/tasks.md', '- [ ] move me\n');
		expect(await world.sync()).toEqual({ ok: true });
		const id = world.tt.activeTasks()[0]!.id;
		expect(world.tt.task(id)?.projectId).toBe('proj-1');

		world.tt.remoteUpdateTask(id, { projectId: 'wip' });
		expect(await world.sync()).toEqual({ ok: true });

		const lines = world.vaultLinesFor(id);
		expect(lines).toHaveLength(1);
		expect(lines[0]).toMatch(/^- \[\/\] move me/);
		expect(lines[0]).toContain(`ticktick_id:: ${id}`);
		expect(lines[0]).not.toMatch(/#gtd\//);
		expect(world.tt.task(id)?.projectId).toBe('wip');
		await world.assertInvariants();
	});

	it('AF-NEST-1: nesting a synced sibling sets parentId, keeps the list and leaves stage tags unchanged', async () => {
		await world.addNote('notes/nest.md', '- [ ] parent task\n- [ ] child task\n');
		expect(await world.sync()).toEqual({ ok: true });
		const parent = world.tt.activeTasks().find(t => t.title === 'parent task')!;
		const child = world.tt.activeTasks().find(t => t.title === 'child task')!;
		expect(child.parentId).toBe('');
		const childTagsBefore = [...(child.tags ?? [])];

		const text = world.vault.text('notes/nest.md') ?? '';
		const lines = text.split('\n');
		const childIdx = lines.findIndex(line => line.includes('child task'));
		expect(childIdx).toBeGreaterThan(0);
		lines[childIdx] = `\t${lines[childIdx]}`;
		world.editNote('notes/nest.md', lines.join('\n'));
		expect(await world.sync()).toEqual({ ok: true });

		const updatedChild = world.tt.task(child.id)!;
		expect(updatedChild.parentId).toBe(parent.id);
		expect(updatedChild.projectId).toBe(parent.projectId);
		expect(updatedChild.tags).toEqual(childTagsBefore);
		await world.assertInvariants();
	});

	it('DEL-3: cancelling the deletion dialog keeps the TickTick task and does not claim success', async () => {
		await world.addNote('notes/tasks.md', '- [ ] keep\n- [ ] remove me\n');
		expect(await world.sync()).toEqual({ ok: true });
		const keepId = world.tt.activeTasks().find(task => task.title === 'keep')!.id;
		const removeId = world.tt.activeTasks().find(task => task.title === 'remove me')!.id;
		const warn = vi.spyOn(obsidianNotifier, 'warn').mockImplementation(() => undefined);
		const showModal = vi.spyOn(TaskDeletionModal.prototype, 'showModal')
			.mockResolvedValue({ confirmed: false });

		world.editNote('notes/tasks.md', `- [ ] keep #obsidian %%[ticktick_id:: ${keepId}]%%\n`);
		expect(await world.sync({ trigger: 'manual' })).toEqual({ ok: true });

		expect(showModal).toHaveBeenCalledTimes(1);
		expect(world.tt.isDeleted(removeId)).toBe(false);
		expect(world.tt.activeTasks().some(task => task.id === removeId)).toBe(true);
		expect(warn).toHaveBeenCalledWith(
			expect.stringContaining('TickTick tasks were not deleted'),
			expect.any(Number),
		);
		expect(warn.mock.calls.flat().join(' ')).not.toMatch(/deleted from TickTick/i);
		await world.assertInvariants();
	});
});
