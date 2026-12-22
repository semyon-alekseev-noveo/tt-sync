import type { ITask } from '@/api/types/Task';
import type { SyncMeta } from '@/repositories/types';
import { deletionIdOf } from '@/sync/massDeleteGuard';

export type PullDeletionItem = string | { id?: string; taskId?: string };

export interface PullDeltaResult {
	update: ITask[];
	delete: PullDeletionItem[];
	/** Full-sync only: number of active tasks in the checkpoint-0 snapshot. */
	snapshotCount?: number;
}

/** Minimal API shape used by pull helpers (avoids a service↔sync type cycle). */
export interface PullDeltaApi {
	getUpdatedTasks(since: number): Promise<PullDeltaResult>;
}

/**
 * Delta cursor for a pull. A full sync starts from 0; a delta after an older
 * full-only sync falls back to `lastFullSync` so it does not re-read from 0
 * and lose deletions between the full snapshot and now.
 */
export function pullDeltaCursor(
	meta: Pick<SyncMeta, 'lastFullSync' | 'lastDeltaSync'> | null | undefined,
	fullSync: boolean,
): number {
	if (fullSync) return 0;
	const delta = meta?.lastDeltaSync ?? 0;
	return delta > 0 ? delta : (meta?.lastFullSync ?? 0);
}

function taskIdOf(task: ITask): string {
	return String(task?.id ?? (task as { taskId?: string })?.taskId ?? '');
}

function mergeDeleteItems(
	first: readonly PullDeletionItem[] | undefined,
	second: readonly PullDeletionItem[] | undefined,
): PullDeletionItem[] {
	const seen = new Set<string>();
	const out: PullDeletionItem[] = [];
	for (const item of [...(first ?? []), ...(second ?? [])]) {
		const id = deletionIdOf(item);
		if (!id || seen.has(id)) continue;
		seen.add(id);
		out.push(item);
	}
	return out;
}

/**
 * Full `batch/check/0` returns only active tasks (completed/abandoned tasks are
 * absent) and no `delete[]`; deletions and status changes made while Obsidian
 * was closed only appear in the delta from the previous cursor. Fetch that delta
 * too on full sync: merge its deletions, and its updates for tasks missing from
 * the snapshot (completed/abandoned). The snapshot wins for active task ids.
 */
export async function fetchPullDelta(
	ticktickRestApi: PullDeltaApi,
	meta: Pick<SyncMeta, 'lastFullSync' | 'lastDeltaSync'> | null | undefined,
	fullSync: boolean,
): Promise<PullDeltaResult> {
	if (!fullSync) return ticktickRestApi.getUpdatedTasks(pullDeltaCursor(meta, false));

	const previousCursor = Math.max(meta?.lastFullSync ?? 0, meta?.lastDeltaSync ?? 0);
	const previousDelta = previousCursor > 0
		? await ticktickRestApi.getUpdatedTasks(previousCursor)
		: undefined;
	const snapshot = await ticktickRestApi.getUpdatedTasks(0);
	const snapshotUpdates = snapshot.update ?? [];
	const snapshotCount = snapshotUpdates.length;
	if (!previousDelta) return { ...snapshot, update: snapshotUpdates, snapshotCount };
	const deleted = mergeDeleteItems(snapshot.delete, previousDelta.delete);
	const snapshotIds = new Set(snapshotUpdates.map(taskIdOf).filter(Boolean));
	const deletedIds = new Set(deleted.map(deletionIdOf).filter((id): id is string => !!id));
	const extraUpdates = (previousDelta.update ?? []).filter(t => {
		const id = taskIdOf(t);
		return !!id && !snapshotIds.has(id) && !deletedIds.has(id);
	});
	return {
		update: extraUpdates.length ? [...snapshotUpdates, ...extraUpdates] : snapshotUpdates,
		delete: deleted,
		snapshotCount,
	};
}
