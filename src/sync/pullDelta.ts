import type { ITask } from '@/api/types/Task';
import type { SyncMeta } from '@/db/schema';
import { deletionIdOf } from '@/sync/massDeleteGuard';

export type PullDeletionItem = string | { id?: string; taskId?: string };

export interface PullDeltaResult {
	update: ITask[];
	delete: PullDeletionItem[];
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
 * Full `batch/check/0` returns only active tasks and no `delete[]`; deletions
 * made while Obsidian was closed (or since an earlier full sync) only appear
 * in the delta from the previous cursor. Fetch that delta too on full sync
 * and merge its deletions into the full snapshot.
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
	if (!previousDelta) return snapshot;
	return {
		update: snapshot.update ?? [],
		delete: mergeDeleteItems(snapshot.delete, previousDelta.delete),
	};
}
