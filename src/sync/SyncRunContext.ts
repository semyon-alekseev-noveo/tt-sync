/**
 * Per-run state for one `synchronizationInner` execution.
 *
 * Goal: orchestration passes a single context through phase functions so
 * vault-io, push, pull, and lifecycle do not rely on scattered module globals.
 * Phase extraction PRs will take `SyncRunContext` as the first argument.
 */
import type { IProject } from '@/api/types/Project';
import type { GuardedPull } from '@/sync/guardedPull';
import type { SyncPerfTrigger } from '@/sync/perf';

/** Names match `timePhase` in `TickTickService.synchronizationInner`. */
export type SyncPhaseName =
	| 'prepare'
	| 'projects'
	| 'register'
	| 'deletionGuard'
	| 'push'
	| 'pull'
	| 'rematch'
	| 'vaultReconcile'
	| 'subtasks'
	| 'syncFiles'
	| 'vaultDeletion'
	| 'activeFile';

export interface CreateSyncRunContextOptions {
	trigger: SyncPerfTrigger;
	fullSync: boolean;
	/** Redo journal prefix when a session is open; otherwise `sync-<id>`. */
	syncIdPrefix?: string;
}

export interface SyncRunContext {
	readonly syncId: string;
	readonly trigger: SyncPerfTrigger;
	readonly fullSync: boolean;
	readonly startedAt: number;

	/** `lastVaultPushWallMs` snapshot for this run's vault→TT push. */
	pushSinceMs: number;

	/** Projects loaded in the `projects` phase; used by deletionGuard and pull. */
	projects?: IProject[];

	/** Set by deletionGuard; consumed by pull. */
	guardedPull?: GuardedPull;

	/** File paths edited locally during push (subtask order). */
	locallyEdited: Set<string>;

	/**
	 * BUG-RESET-CACHE-DELETE: set when this run starts with empty Dexie or
	 * checkPoint 0. Sticky for the whole Synchronize so a mid-run pull cannot
	 * re-enable vault-line orphan stripping for pre-wipe ids.
	 */
	skipOrphanVaultLineDeletes: boolean;

	/** Reentrancy guard for the pull phase (replaces module-global `syncing`). */
	pullInFlight: boolean;

	/** Task ids created/updated in TT before `%%[ticktick_id:: …]%%` is in the vault. */
	registerPendingMarker(taskId: string): void;
	isPendingMarker(taskId: string): boolean;
	pendingMarkerCount(): number;
	clearPendingMarkers(): void;
	reconcilePendingMarkers(
		present: (ids: string[]) => Promise<Map<string, string>>,
	): Promise<void>;

	resetLifecycle(): void;
}

let syncIdCounter = 0;

function nextSyncId(prefix: string): string {
	syncIdCounter += 1;
	return `${prefix}-${Date.now().toString(36)}-${syncIdCounter}`;
}

export function createSyncRunContext(options: CreateSyncRunContextOptions): SyncRunContext {
	const syncId = nextSyncId(options.syncIdPrefix ?? 'sync');
	const pendingMarkers = new Set<string>();
	const ctx: SyncRunContext = {
		syncId,
		trigger: options.trigger,
		fullSync: options.fullSync,
		startedAt: Date.now(),
		pushSinceMs: 0,
		guardedPull: undefined,
		locallyEdited: new Set(),
		skipOrphanVaultLineDeletes: false,
		pullInFlight: false,

		registerPendingMarker(taskId: string) {
			if (taskId) pendingMarkers.add(taskId.toLowerCase());
		},
		isPendingMarker(taskId: string) {
			return pendingMarkers.has(taskId.toLowerCase());
		},
		pendingMarkerCount() {
			return pendingMarkers.size;
		},
		clearPendingMarkers() {
			pendingMarkers.clear();
		},
		async reconcilePendingMarkers(present) {
			if (pendingMarkers.size === 0) return;
			const ids = [...pendingMarkers];
			const where = await present(ids);
			for (const id of ids) {
				if (where.has(id.toLowerCase())) pendingMarkers.delete(id.toLowerCase());
			}
		},
		resetLifecycle() {
			this.guardedPull = undefined;
			this.pullInFlight = false;
		},
	};
	return ctx;
}

let activeRunContext: SyncRunContext | null = null;

/** Active run context for legacy helpers (`registerPendingMarkerTaskId`) (ARCH-3). */
export function getActiveSyncRunContext(): SyncRunContext | null {
	return activeRunContext;
}

/** Bind a run-scoped context while the orchestrator executes phases. */
export async function withSyncRunContext<T>(ctx: SyncRunContext, fn: () => Promise<T>): Promise<T> {
	const previous = activeRunContext;
	activeRunContext = ctx;
	try {
		return await fn();
	} finally {
		activeRunContext = previous;
	}
}
