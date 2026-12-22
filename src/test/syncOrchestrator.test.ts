/**
 * ARCH-3 (#379) — SyncOrchestrator is the only phase sequencer.
 * Full-order integration test: phase order, lock ownership, timings,
 * run-scoped context hand-offs and pending-marker isolation.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	LOCKED_SYNC_PHASES,
	SYNC_PHASE_ORDER,
	SyncOrchestrator,
	type SyncPhaseEvent,
	type SyncPhaseId,
	type SyncPhaseTable,
} from '@/sync/SyncOrchestrator';
import { createSyncRunContext, getActiveSyncRunContext } from '@/sync/SyncRunContext';
import { isPendingMarkerTaskId, registerPendingMarkerTaskId } from '@/sync/vault-io';
import type { SyncPhaseDeps } from '@/sync/phases/types';
import type { IProject } from '@/api/types/Project';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

const api = { id: 'fake-api' } as never;

function fakeUi() {
	return { setFullStep: vi.fn(), beginFull: vi.fn(), endFull: vi.fn() };
}

function fakePlugin() {
	return {
		syncRunning: false,
		app: { vault: { on: vi.fn(), off: vi.fn() } },
		tickTickRestAPI: api,
		taskCache: { clear: vi.fn() },
		applyExternalSettings: vi.fn(async () => undefined),
	};
}

function makeOptions(overrides: {
	phases?: Partial<SyncPhaseTable>;
	plugin?: unknown;
	onEvent?: (event: SyncPhaseEvent) => void;
	ctx?: ReturnType<typeof createSyncRunContext>;
} = {}) {
	const plugin = overrides.plugin ?? fakePlugin();
	return {
		plugin: plugin as never,
		service: {} as never,
		ui: fakeUi() as never,
		settings: {
			get: vi.fn(),
			snapshot: vi.fn(() => ({})),
			patch: vi.fn(),
		} as never,
		notifier: { info: vi.fn(), warn: vi.fn(), error: vi.fn() } as never,
		stores: {
			meta: { updateSyncMeta: vi.fn(async () => 0), getSyncMeta: vi.fn(async () => undefined) },
		} as never,
		fullSync: false,
		trigger: 'manual' as const,
		context: overrides.ctx,
		phases: overrides.phases,
		onEvent: overrides.onEvent,
	};
}

describe('ARCH-3 SyncOrchestrator', () => {
	it('runs the full phase order with lock ownership and typed hand-offs', async () => {
		const order: SyncPhaseId[] = [];
		const lockedDuring: Partial<Record<SyncPhaseId, boolean>> = {};
		const timed: string[] = [];
		const events: SyncPhaseEvent[] = [];
		const ctx = createSyncRunContext({ trigger: 'manual', fullSync: false });
		let inLock = false;
		let markerSeenInsideRun = false;

		const phase = (id: SyncPhaseId, fn?: (deps: SyncPhaseDeps) => Promise<void> | void) =>
			async (deps: SyncPhaseDeps) => {
				order.push(id);
				lockedDuring[id] = inLock;
				expect(getActiveSyncRunContext()).toBe(ctx);
				await fn?.(deps);
			};

		const phases: SyncPhaseTable = {
			prepare: async (deps) => {
				await phase('prepare', () => {
					deps.ctx.skipOrphanVaultLineDeletes = true;
				})(deps);
			},
			projects: async (deps) => {
				await phase('projects', () => {
					deps.ctx.projects = [{ id: 'p1', name: 'P1' } as IProject];
				})(deps);
				return deps.ctx.projects;
			},
			register: phase('register', (deps) => {
				expect(deps.ctx.projects).toEqual([{ id: 'p1', name: 'P1' }]);
				expect(deps.ctx.skipOrphanVaultLineDeletes).toBe(true);
				expect(deps.tickApi).toBe(api);
			}),
			deletionGuard: phase('deletionGuard', (deps) => {
				deps.ctx.guardedPull = { applyDeletions: true, advanceCheckpoint: true };
			}),
			push: phase('push', (deps) => {
				expect(deps.ctx.guardedPull).toEqual({ applyDeletions: true, advanceCheckpoint: true });
				deps.ctx.locallyEdited.add('notes/a.md');
				registerPendingMarkerTaskId('Marker-A');
				markerSeenInsideRun = deps.ctx.isPendingMarker('marker-a');
				expect(isPendingMarkerTaskId('marker-a')).toBe(true);
			}),
			pull: phase('pull', (deps) => {
				expect(deps.ctx.locallyEdited.has('notes/a.md')).toBe(true);
				expect(deps.tickApi).toBe(api);
			}),
			rematch: phase('rematch', (deps) => {
				expect(deps.tickApi).toBe(api);
			}),
			vaultReconcile: phase('vaultReconcile', (deps) => {
				expect(deps.tickApi).toBe(api);
			}),
			subtasks: phase('subtasks', (deps) => {
				expect(deps.tickApi).toBe(api);
			}),
			syncFiles: async (deps) => {
				await phase('syncFiles', () => {
					expect(deps.tickApi).toBeUndefined();
					expect(deps.ctx.locallyEdited.has('notes/a.md')).toBe(true);
				})(deps);
			},
		};

		const orchestrator = new SyncOrchestrator({
			...makeOptions({ phases, onEvent: (e) => events.push(e), ctx }),
			lock: async (fn) => {
				inLock = true;
				try {
					return await fn();
				} finally {
					inLock = false;
				}
			},
			time: async (name, fn) => {
				timed.push(name);
				return fn();
			},
		});

		await orchestrator.runPhases();

		expect(order).toEqual([...SYNC_PHASE_ORDER]);
		expect(order.filter(id => lockedDuring[id])).toEqual([...LOCKED_SYNC_PHASES]);
		expect(timed).toEqual(['prepare', ...LOCKED_SYNC_PHASES]);
		expect(events.filter(e => e.status === 'start').map(e => e.phase)).toEqual([...SYNC_PHASE_ORDER]);
		expect(events.filter(e => e.status === 'end').map(e => e.phase)).toEqual([...SYNC_PHASE_ORDER]);
		expect(markerSeenInsideRun).toBe(true);
		expect(orchestrator.context.projects).toEqual([{ id: 'p1', name: 'P1' }]);
		expect(getActiveSyncRunContext()).toBeNull();
	});

	it('emits an error event and propagates a phase failure', async () => {
		const events: SyncPhaseEvent[] = [];
		const phases: Partial<SyncPhaseTable> = {
			prepare: async () => undefined,
			projects: async () => { throw new Error('projects failed'); },
		};
		const orchestrator = new SyncOrchestrator({
			...makeOptions({ phases, onEvent: (e) => events.push(e) }),
			lock: async (fn) => fn(),
			time: async (_name, fn) => fn(),
		});

		await expect(orchestrator.runPhases()).rejects.toThrow('projects failed');
		expect(events.some(e => e.phase === 'projects' && e.status === 'error' && e.error === 'projects failed')).toBe(true);
		expect(getActiveSyncRunContext()).toBeNull();
	});

	it('run() catches phase errors, returns a failed result and clears syncRunning', async () => {
		const plugin = fakePlugin();
		const phases: Partial<SyncPhaseTable> = {
			prepare: async () => { throw new Error('boom'); },
		};
		const orchestrator = new SyncOrchestrator({
			...makeOptions({ phases, plugin }),
			lock: async (fn) => fn(),
			time: async (_name, fn) => fn(),
		});

		plugin.syncRunning = true;
		const result = await orchestrator.run();
		expect(result).toEqual({ ok: false, error: 'boom' });
		expect(plugin.syncRunning).toBe(false);
		expect(getActiveSyncRunContext()).toBeNull();
	});
});
