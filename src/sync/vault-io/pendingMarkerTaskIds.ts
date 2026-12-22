/**
 * TickTick tasks upserted to Dexie before %%[ticktick_id:: …]%% lands in the vault
 * (e.g. commitVaultText deferred while the caret is on the new line).
 *
 * ARCH-3 (#379): during a sync run the store lives in the run-scoped
 * `SyncRunContext`; the fallback set keeps standalone/reset helpers working
 * outside an orchestrator run.
 */
import { getActiveSyncRunContext } from '@/sync/SyncRunContext';

const fallbackPending = new Set<string>();

export function registerPendingMarkerTaskId(taskId: string): void {
	const ctx = getActiveSyncRunContext();
	if (ctx) {
		ctx.registerPendingMarker(taskId);
		return;
	}
	if (taskId) fallbackPending.add(taskId.toLowerCase());
}

export function clearPendingMarkerTaskIds(): void {
	const ctx = getActiveSyncRunContext();
	if (ctx) ctx.clearPendingMarkers();
	fallbackPending.clear();
}

export function isPendingMarkerTaskId(taskId: string): boolean {
	const ctx = getActiveSyncRunContext();
	if (ctx) return ctx.isPendingMarker(taskId);
	return fallbackPending.has(taskId.toLowerCase());
}

/** Drop ids whose marker now appears anywhere in the vault (per-sync reconcile). */
export async function prunePendingMarkerTaskIds(
	present: (ids: string[]) => Promise<Map<string, string>>,
): Promise<void> {
	const ctx = getActiveSyncRunContext();
	if (ctx) {
		await ctx.reconcilePendingMarkers(present);
		return;
	}
	if (fallbackPending.size === 0) return;
	const ids = [...fallbackPending];
	const where = await present(ids);
	for (const id of ids) {
		if (where.has(id.toLowerCase())) fallbackPending.delete(id.toLowerCase());
	}
}

export function pendingMarkerTaskIdCount(): number {
	const ctx = getActiveSyncRunContext();
	if (ctx) return ctx.pendingMarkerCount();
	return fallbackPending.size;
}
