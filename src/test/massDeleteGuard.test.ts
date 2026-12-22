import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS } from '@/settings';
import { mergeSettingsWithDefaults } from '@/settingsMerge';
import { TaskDeletionHandler } from '@/services/TaskDeletionHandler';
import {
	DEFAULT_MASS_DELETE_GUARD,
	classifyFileRead,
	clearGuardRun,
	deletionConfirmMode,
	evaluateMassDeleteGuard,
	formatDeletionReport,
	guardDecisionRecord,
	guardNotice,
	canOfferRematch,
	isRestoreShapedHold,
	REBIND_BUTTON_LABEL,
	REBIND_GUARD_NOTICE,
	REBIND_VAULT_WIPE_HINT,
	deletionConfirmModeOf,
	formatPlannedDeletionLabel,
	isEmptyTickTickSnapshot,
	looksLikeTickTickWipe,
	massDeleteSettingsFrom,
	planRemoteTaskDeletions,
	planVaultCommentDeletions,
	planVaultTaskDeletions,
	pullOptionsForMode,
	rematchCandidates,
	setGuardRun,
	settleGuardChoice,
	shouldSkipOrphanVaultLineDelete,
	writeDeletionReport,
	type GuardDecision,
	type PlannedDeletion,
	type SideSnapshot,
} from '@/sync/massDeleteGuard';
import { startupSyncDelayMs, waitForStartupSync } from '@/sync/startupDelay';

const cfg = { ...DEFAULT_MASS_DELETE_GUARD };

function side(over: Partial<SideSnapshot> = {}): SideSnapshot {
	return {
		vaultTrackedCount: 40,
		dexieTaskCount: 40,
		ticktickSnapshotEmpty: false,
		vaultIndexIncomplete: false,
		...over,
	};
}

function tasks(n: number, direction: PlannedDeletion['direction'] = 'vault-to-ticktick'): PlannedDeletion[] {
	return Array.from({ length: n }, (_, i) => ({
		id: `t${i}`,
		kind: 'task' as const,
		direction,
		action: 'delete' as const,
		title: `task ${i}`,
	}));
}

describe('EMPTY-SIDE-GUARD', () => {
	it('blocks when task deletions exceed the count and the percent', () => {
		const over = evaluateMassDeleteGuard(tasks(11), side({ vaultTrackedCount: 40, dexieTaskCount: 40 }), cfg);
		expect(over.block).toBe(true);
		expect(over.reason).toBe('threshold');
		expect(over.percent).toBeCloseTo(27.5);

		const countOnly = evaluateMassDeleteGuard(tasks(11), side({ dexieTaskCount: 100, vaultTrackedCount: 100 }), cfg);
		expect(countOnly.block).toBe(false);
		expect(countOnly.reason).toBe('allow');

		const percentOnly = evaluateMassDeleteGuard(tasks(10), side({ dexieTaskCount: 20, vaultTrackedCount: 20 }), cfg);
		expect(percentOnly.block).toBe(false);
	});

	it('blocks any deletion when the vault scan is empty and Dexie is not', () => {
		const planned = planVaultTaskDeletions({
			tasks: [
				{ taskId: 'a', title: 'A', file: 'n.md', inPushScope: true },
				{ taskId: 'b', title: 'B', file: 'n.md', inPushScope: true },
			],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		});
		expect(planned).toHaveLength(2);
		const decision = evaluateMassDeleteGuard(planned, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 2,
		}), cfg);
		expect(decision.block).toBe(true);
		expect(decision.reason).toBe('empty-vault');
		expect(pullOptionsForMode('skip')).toEqual({ applyDeletions: false, advanceCheckpoint: false });
	});

	it('blocks any deletion when the TickTick full snapshot is empty and Dexie is not', () => {
		expect(isEmptyTickTickSnapshot(true, 0, 0)).toBe(true);
		expect(isEmptyTickTickSnapshot(false, 0, 0)).toBe(true);
		expect(isEmptyTickTickSnapshot(false, 50, 0)).toBe(false);
		expect(isEmptyTickTickSnapshot(true, 0, 3)).toBe(false);

		const planned = planRemoteTaskDeletions(['gone'], new Map([['gone', { title: 'Gone', file: 'n.md' }]]), 'detach');
		const decision = evaluateMassDeleteGuard(planned, side({
			vaultTrackedCount: 4,
			dexieTaskCount: 4,
			ticktickSnapshotEmpty: true,
		}), cfg);
		expect(planned).toHaveLength(1);
		expect(decision.block).toBe(true);
		expect(decision.reason).toBe('empty-ticktick');
	});

	it('does not infer deletions from an unreadable, conflict, sync-pending, or skipped file', () => {
		expect(classifyFileRead({ path: 'n.md', readOk: false })).toBe('unreadable');
		expect(classifyFileRead({ path: 'n (Conflicted copy laptop 2026).md', readOk: true })).toBe('conflict');
		expect(classifyFileRead({ path: 'n.md', readOk: true, syncState: 'syncing' })).toBe('sync-pending');
		expect(classifyFileRead({ path: 'n.md', readOk: true, skipped: true })).toBe('skipped');
		expect(classifyFileRead({ path: 'n.md', readOk: true, syncState: 'idle' })).toBe('ok');

		const tasksInFile = [{ taskId: 'task-1', title: 'A', file: 'n.md', inPushScope: true }];
		expect(planVaultTaskDeletions({
			tasks: tasksInFile,
			presentIds: new Set(),
			untrustedFiles: new Set(['n.md']),
			indexIncomplete: false,
		})).toEqual([]);
		expect(planVaultTaskDeletions({
			tasks: tasksInFile,
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: true,
		})).toEqual([]);
		expect(planVaultCommentDeletions({
			maps: [{ taskId: 'task-1', ticktickCommentId: 'c1', body: 'hello' }],
			taskFile: new Map([['task-1', 'n.md']]),
			fileText: new Map(),
			untrustedFiles: new Set(['n.md']),
			indexIncomplete: false,
		})).toEqual([]);
	});

	it('with the setting off keeps the old deletion behavior', () => {
		const off = massDeleteSettingsFrom({ ...cfg, massDeleteGuardEnabled: false });
		const decision = evaluateMassDeleteGuard(tasks(30), side({
			vaultTrackedCount: 0,
			dexieTaskCount: 30,
			ticktickSnapshotEmpty: true,
		}), off);
		expect(decision.block).toBe(false);
		expect(decision.reason).toBe('disabled');
		expect(pullOptionsForMode('normal')).toEqual({ applyDeletions: true, advanceCheckpoint: true });
	});

	it('empty Dexie bootstrap does not delete', () => {
		expect(planRemoteTaskDeletions(['gone'], new Map(), 'mark-cancelled')).toEqual([]);
		expect(planVaultTaskDeletions({
			tasks: [],
			presentIds: new Set(['still-in-vault']),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		})).toEqual([]);
		const invented: GuardDecision = evaluateMassDeleteGuard(tasks(2, 'ticktick-to-vault'), side({
			dexieTaskCount: 0,
			vaultTrackedCount: 5,
		}), cfg);
		expect(invented.block).toBe(true);
		expect(invented.reason).toBe('empty-dexie');
	});

	it('BUG-RESET-CACHE-DELETE: skip vault-line orphan strip on empty/reset bootstrap', () => {
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 0, checkPoint: 99 })).toBe(true);
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 5, checkPoint: 0 })).toBe(true);
		expect(shouldSkipOrphanVaultLineDelete({
			dexieTaskCount: 5,
			checkPoint: 99,
			syncBootstrapSkip: true,
		})).toBe(true);
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 5, checkPoint: 99 })).toBe(false);
	});

	it('startup and scheduled runs do not auto-apply', async () => {
		const blocked = evaluateMassDeleteGuard(tasks(12), side({ dexieTaskCount: 20, vaultTrackedCount: 20 }), cfg);
		const prompt = vi.fn(async () => 'apply-once' as const);
		expect(await settleGuardChoice('startup', blocked, prompt)).toBe('notify-only');
		expect(await settleGuardChoice('scheduled', blocked, prompt)).toBe('notify-only');
		expect(prompt).not.toHaveBeenCalled();
		expect(await settleGuardChoice('manual', blocked, prompt)).toBe('apply-once');
		expect(pullOptionsForMode('force')).toEqual({ applyDeletions: true, advanceCheckpoint: true });
	});

	it('startup delay waits for layout and Obsidian Sync, then the configured seconds', async () => {
		expect(DEFAULT_SETTINGS.startupSyncDelaySeconds).toBe(30);
		expect(DEFAULT_SETTINGS.massDeleteGuardEnabled).toBe(true);
		expect(DEFAULT_SETTINGS.massDeleteTaskThreshold).toBe(10);
		expect(DEFAULT_SETTINGS.massDeletePercentThreshold).toBe(20);
		expect(DEFAULT_SETTINGS.massDeletePreviewCount).toBe(20);
		expect(startupSyncDelayMs(undefined)).toBe(30_000);
		expect(startupSyncDelayMs(0)).toBe(0);
		expect(mergeSettingsWithDefaults({}).startupSyncDelaySeconds).toBe(30);

		const order: string[] = [];
		const waited = await waitForStartupSync({
			ensureLayoutReady: async () => { order.push('layout'); },
			waitForObsidianSync: async () => { order.push('sync'); },
			delaySeconds: 30,
			sleep: async () => { order.push('sleep'); },
		});
		expect(order).toEqual(['layout', 'sync', 'sleep']);
		expect(waited.delayMs).toBe(30_000);

		const skipped: string[] = [];
		await waitForStartupSync({
			ensureLayoutReady: async () => { skipped.push('layout'); },
			waitForObsidianSync: async () => { skipped.push('sync'); },
			delaySeconds: 0,
			sleep: async () => { skipped.push('sleep'); },
		});
		expect(skipped).toEqual(['layout', 'sync']);
	});

	it('writes a new report and a redo record for the decision', async () => {
		const files = new Map<string, string>();
		const path = await writeDeletionReport({
			exists: async p => files.has(p) || p === '.tickticksync',
			mkdir: async p => { files.set(p, ''); },
			append: async (p, data) => { files.set(p, data); },
		}, '# report\n', new Date('2026-10-20T12:00:00.000Z'));
		expect(path.startsWith('.tickticksync/reports/deletions-')).toBe(true);
		expect(path.endsWith('.md')).toBe(true);
		expect(files.get(path)).toContain('# report');
		expect([...files.keys()].some(p => p.startsWith('notes/'))).toBe(false);

		const decision = evaluateMassDeleteGuard(tasks(12), side({ dexieTaskCount: 20, vaultTrackedCount: 20 }), cfg);
		const markdown = formatDeletionReport({
			now: new Date('2026-10-20T12:00:00.000Z'),
			trigger: 'manual',
			choice: 'skip',
			decision,
			planned: tasks(12),
			vaultTrackedCount: 0,
			checkpoint: 'held',
		});
		expect(markdown).toContain('Checkpoint: held');
		expect(markdown).toContain('t0');
		const record = guardDecisionRecord({ reportPath: path, decision, choice: 'skip' });
		expect(record.field).toBe('mass-delete-guard');
		expect(record.file).toBe(path);
		expect(record.after).toEqual({ choice: 'skip' });
	});

	it('skip does not call deleteTasksByIds; apply once asks the handler to skip the second confirm', async () => {
		const handler = new TaskDeletionHandler({ vault: { getMarkdownFiles: () => [] } } as never, { projectScheme: { isParentTask: () => false, isParentId: () => false } } as never);
		const spy = vi.spyOn(handler, 'deleteTasksByIds').mockResolvedValue([]);
		setGuardRun({
			trigger: 'manual',
			decision: evaluateMassDeleteGuard(tasks(12), side({ dexieTaskCount: 20, vaultTrackedCount: 20 }), cfg),
			choice: 'skip',
			planned: [],
			mode: 'skip',
		});
		await handler.processSyncRemovedTasks(['n.md'], { isPendingMarker: () => false });
		expect(spy).not.toHaveBeenCalled();
		expect(deletionConfirmMode()).toBe('skip');
		clearGuardRun();
	});

	it('BUG-208-EMPTY-TT-NO-AZ-STRIP: wipe-shaped delta is empty-ticktick even when since > 0', () => {
		expect(looksLikeTickTickWipe({ updateCount: 0, deleteCount: 20, dexieTaskCount: 40 })).toBe(true);
		expect(looksLikeTickTickWipe({ updateCount: 1, deleteCount: 20, dexieTaskCount: 40 })).toBe(false);
		expect(looksLikeTickTickWipe({ updateCount: 0, deleteCount: 5, dexieTaskCount: 40 })).toBe(false);
		expect(looksLikeTickTickWipe({ updateCount: 0, deleteCount: 1, dexieTaskCount: 1 })).toBe(false);
		expect(isEmptyTickTickSnapshot(false, 50, 0)).toBe(false);
		const wiped = isEmptyTickTickSnapshot(false, 50, 0)
			|| looksLikeTickTickWipe({ updateCount: 0, deleteCount: 30, dexieTaskCount: 40 });
		expect(wiped).toBe(true);
		const planned = planRemoteTaskDeletions(
			Array.from({ length: 30 }, (_, i) => `g${i}`),
			new Map(Array.from({ length: 30 }, (_, i) => [`g${i}`, { title: `G${i}`, file: 'n.md' }])),
			'detach',
		);
		const decision = evaluateMassDeleteGuard(planned, side({
			vaultTrackedCount: 40,
			dexieTaskCount: 40,
			ticktickSnapshotEmpty: true,
		}), cfg);
		expect(decision.block).toBe(true);
		expect(decision.reason).toBe('empty-ticktick');
	});

	it('ID-TAG-ONLY-NO-WIPE: obsidian tag without vault file does not plan TT delete', () => {
		expect(planVaultTaskDeletions({
			tasks: [
				{ taskId: 'selectel', title: 'Selectel - JavaScript course', tags: ['obsidian', 'course', 'wip'] },
				{ taskId: 'with-file', title: 'Has home', file: '30 Tasks/n.md', inPushScope: true, tags: ['obsidian'] },
				{ taskId: 'out-scope', title: 'Out', file: 'zz-parked/n.md', inPushScope: false, tags: ['obsidian'] },
			],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		})).toEqual([
			expect.objectContaining({ taskId: 'with-file', direction: 'vault-to-ticktick', action: 'delete' }),
		]);
	});

	it('BUG-208-HELD-LABEL: vault-to-ticktick delete names wipe TickTick', () => {
		const label = formatPlannedDeletionLabel({
			id: 'a1',
			kind: 'task',
			direction: 'vault-to-ticktick',
			action: 'delete',
			title: 'Mixer',
			file: '10 Projects/n.md',
			taskId: 'a1',
		});
		expect(label).toContain('Would delete from TickTick');
		expect(label).toContain('missing vault');
		expect(label).toContain('Mixer');
		const remote = formatPlannedDeletionLabel({
			id: 'b1',
			kind: 'task',
			direction: 'ticktick-to-vault',
			action: 'detach',
			title: 'Gone',
			file: 'n.md',
		});
		expect(remote).toContain('gone from TickTick (deleted or not in backup)');
	});

	it('BUG-208-REMATCH: rematch choice skips deletes and lists vault rewrite candidates', async () => {
		const planned = planVaultTaskDeletions({
			tasks: [
				{ taskId: 'a', title: 'A', file: 'p.md', inPushScope: true },
				{ taskId: 'b', title: 'B', file: 'p.md', inPushScope: true },
			],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		});
		expect(canOfferRematch(planned)).toBe(true);
		// #216: still offer Rematch when mixed with held ticktick→vault rows
		expect(canOfferRematch([
			...planned,
			{ id: 'x', kind: 'task', direction: 'ticktick-to-vault', action: 'detach' },
		])).toBe(true);
		expect(rematchCandidates(planned)).toHaveLength(2);
		expect(rematchCandidates([
			...planned,
			{ id: 'x', kind: 'task', direction: 'ticktick-to-vault', action: 'detach' },
		])).toHaveLength(2);
		const blocked = evaluateMassDeleteGuard(planned, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 2,
		}), cfg);
		expect(blocked.block).toBe(true);
		const prompt = vi.fn(async () => 'rematch' as const);
		expect(await settleGuardChoice('manual', blocked, prompt)).toBe('rematch');
		expect(deletionConfirmModeOf('rematch', true)).toBe('skip');
		expect(pullOptionsForMode('skip')).toEqual({ applyDeletions: false, advanceCheckpoint: false });
	});

	it('ID-REBIND-UX: restore-shaped hold + Rebind copy (no Apply nudge)', () => {
		const vaultTt: PlannedDeletion[] = [
			{
				id: 'a',
				taskId: 'a',
				kind: 'task',
				direction: 'vault-to-ticktick',
				action: 'delete',
				title: 'A',
				file: 'p.md',
			},
			{
				id: 'b',
				taskId: 'b',
				kind: 'task',
				direction: 'vault-to-ticktick',
				action: 'delete',
				title: 'B',
				file: 'p.md',
			},
		];
		expect(isRestoreShapedHold(vaultTt)).toBe(true);
		expect(isRestoreShapedHold([
			...vaultTt,
			{ id: 'x', kind: 'task', direction: 'ticktick-to-vault', action: 'detach' },
		])).toBe(true);
		expect(isRestoreShapedHold([
			{ id: 'x', kind: 'task', direction: 'ticktick-to-vault', action: 'detach' },
		])).toBe(false);
		expect(REBIND_BUTTON_LABEL.toLowerCase()).toContain('rebind');
		expect(REBIND_BUTTON_LABEL.toLowerCase()).toContain('ticktick unchanged');
		expect(REBIND_VAULT_WIPE_HINT.toLowerCase()).toMatch(/delete in ticktick/);
		expect(guardNotice(
			{ block: true, reason: 'threshold', taskDeletions: 2, commentDeletions: 0, percent: 50, trackedTasks: 4 },
			'rematch',
		)).toContain(REBIND_GUARD_NOTICE);
	});
});

describe('ID-CHAIN #230 Reset + dual-zero', () => {
	it('ID-DEXIE-RESET-NO-WIPE: empty Dexie / checkPoint 0 skips orphan strip; refill false vault-absent is held + Rebind', () => {
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 0, checkPoint: 99 })).toBe(true);
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 40, checkPoint: 0 })).toBe(true);
		expect(shouldSkipOrphanVaultLineDelete({
			dexieTaskCount: 40,
			checkPoint: 99,
			syncBootstrapSkip: true,
		})).toBe(true);

		const empty = evaluateMassDeleteGuard(tasks(12), side({ dexieTaskCount: 0, vaultTrackedCount: 40 }), cfg);
		expect(empty.block).toBe(true);
		expect(empty.reason).toBe('empty-dexie');
		expect(pullOptionsForMode('skip')).toEqual({ applyDeletions: false, advanceCheckpoint: false });

		// After TT refill: Dexie live, vault markers missing → hold; offer Rebind (not Apply).
		const postRefill = planVaultTaskDeletions({
			tasks: Array.from({ length: 12 }, (_, i) => ({
				taskId: `r${i}`,
				title: `R${i}`,
				file: 'n.md',
				inPushScope: true,
			})),
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		});
		expect(postRefill).toHaveLength(12);
		const held = evaluateMassDeleteGuard(postRefill, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 12,
		}), cfg);
		expect(held.block).toBe(true);
		expect(held.reason).toBe('empty-vault');
		expect(canOfferRematch(postRefill)).toBe(true);
		expect(isRestoreShapedHold(postRefill)).toBe(true);
	});

	it('ID-EMPTY-VAULT-NO-TT-WIPE: markers stripped while Dexie+TT live holds empty-vault; no Apply, skip leaves TT, Rebind only with candidates', () => {
		const planned = planVaultTaskDeletions({
			tasks: [
				{ taskId: 'live-a', title: 'A', file: '10 Projects/p.md', inPushScope: true },
				{ taskId: 'live-b', title: 'B', file: '10 Projects/p.md', inPushScope: true },
			],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		});
		expect(planned).toHaveLength(2);
		const decision = evaluateMassDeleteGuard(planned, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 2,
		}), cfg);
		expect(decision.block).toBe(true);
		expect(decision.reason).toBe('empty-vault');
		// Skip never applies a TickTick wipe and does not advance the checkpoint.
		expect(pullOptionsForMode('skip')).toEqual({ applyDeletions: false, advanceCheckpoint: false });
		expect(deletionConfirmModeOf('skip', decision.block)).toBe('skip');
		// Rebind is offered only when destination vault notes can be rebound.
		expect(canOfferRematch(planned)).toBe(true);
		expect(rematchCandidates(planned)).toHaveLength(2);
		expect(canOfferRematch([])).toBe(false);
		expect(rematchCandidates([])).toEqual([]);
	});

	it('ID-DUALZERO-VAULT-DEXIE-EMPTY: no Dexie rows → no vault→TT plan; invented deletes blocked empty-dexie', () => {
		expect(planVaultTaskDeletions({
			tasks: [],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		})).toEqual([]);
		const invented = evaluateMassDeleteGuard(tasks(5), side({
			vaultTrackedCount: 0,
			dexieTaskCount: 0,
			ticktickSnapshotEmpty: false,
		}), cfg);
		expect(invented.block).toBe(true);
		expect(invented.reason).toBe('empty-dexie');
	});

	it('ID-DUALZERO-STALE-DEXIE: vault+TT empty while Dexie live → empty-vault / empty-ticktick hold; no allow', () => {
		const vaultAbsent = planVaultTaskDeletions({
			tasks: [
				{ taskId: 'stale-1', title: 'Stale', file: 'gone.md', inPushScope: true },
				{ taskId: 'stale-2', title: 'Stale2', file: 'gone.md', inPushScope: true },
			],
			presentIds: new Set(),
			untrustedFiles: new Set(),
			indexIncomplete: false,
		});
		const fromVault = evaluateMassDeleteGuard(vaultAbsent, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 2,
			ticktickSnapshotEmpty: true,
		}), cfg);
		expect(fromVault.block).toBe(true);
		expect(fromVault.reason).toBe('empty-vault');

		const remote = planRemoteTaskDeletions(
			['stale-1', 'stale-2'],
			new Map([
				['stale-1', { title: 'Stale', file: 'gone.md' }],
				['stale-2', { title: 'Stale2', file: 'gone.md' }],
			]),
			'detach',
		);
		const fromTt = evaluateMassDeleteGuard(remote, side({
			vaultTrackedCount: 0,
			dexieTaskCount: 2,
			ticktickSnapshotEmpty: true,
		}), cfg);
		expect(fromTt.block).toBe(true);
		// empty-vault trips first when vaultTrackedCount=0; either reason is fail-closed.
		expect(['empty-vault', 'empty-ticktick']).toContain(fromTt.reason);
	});

	it('ID-DUALZERO-VAULT-ONLY: empty Dexie+TT does not strip vault via orphan path or Apply', () => {
		expect(shouldSkipOrphanVaultLineDelete({ dexieTaskCount: 0, checkPoint: 50 })).toBe(true);
		const remote = planRemoteTaskDeletions(
			['gone'],
			new Map([['gone', { title: 'Gone', file: 'n.md' }]]),
			'detach',
		);
		// No Dexie live rows → remote plan empty (cannot detach from missing local).
		expect(planRemoteTaskDeletions(['gone'], new Map(), 'detach')).toEqual([]);
		const held = evaluateMassDeleteGuard(remote, side({
			vaultTrackedCount: 5,
			dexieTaskCount: 0,
			ticktickSnapshotEmpty: true,
		}), cfg);
		expect(held.block).toBe(true);
		expect(held.reason).toBe('empty-dexie');
	});
});
