import { describe, expect, it, vi } from 'vitest';
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import { fetchPullDelta, pullDeltaCursor } from '@/sync/pullDelta';

function makeApi(bySince: Record<number, { update: unknown[]; delete: unknown[] }>) {
	const getUpdatedTasks = vi.fn(async (since: number) => bySince[since] ?? { update: [], delete: [] });
	return { getUpdatedTasks, api: { getUpdatedTasks } as unknown as TickTickRestAPI };
}

describe('BUG-FULLSYNC-DELETE-CURSOR', () => {
	const meta = { lastFullSync: 1000, lastDeltaSync: 0 };

	it('delta after a full-only sync falls back to lastFullSync, not 0', async () => {
		expect(pullDeltaCursor(meta, false)).toBe(1000);
		expect(pullDeltaCursor({ lastFullSync: 1000, lastDeltaSync: 2000 }, false)).toBe(2000);
		expect(pullDeltaCursor(meta, true)).toBe(0);

		const { getUpdatedTasks, api } = makeApi({ 1000: { update: [], delete: ['gone'] } });
		await fetchPullDelta(api, meta, false);
		expect(getUpdatedTasks).toHaveBeenCalledTimes(1);
		expect(getUpdatedTasks).toHaveBeenCalledWith(1000);
	});

	it('full sync merges delete[] from the previous cursor into the checkpoint-0 snapshot', async () => {
		const active = { id: 'active', title: 'still here' };
		const { getUpdatedTasks, api } = makeApi({
			1000: { update: [], delete: ['gone-1', { taskId: 'gone-2' }] },
			0: { update: [active], delete: [] },
		});

		const delta = await fetchPullDelta(api, meta, true);

		expect(getUpdatedTasks.mock.calls.map((c: unknown[]) => c[0])).toEqual([1000, 0]);
		expect(delta.update).toEqual([active]);
		expect(delta.delete).toEqual(['gone-1', { taskId: 'gone-2' }]);
		expect(delta.snapshotCount).toBe(1);
	});

	it('full sync merges completed/abandoned updates missing from the active snapshot; snapshot wins for active ids', async () => {
		const activeSnapshot = { id: 'active', title: 'fresh snapshot title', status: 0 };
		const staleActive = { id: 'active', title: 'stale delta title', status: 0 };
		const completed = { id: 'done', title: 'completed while closed', status: 2 };
		const abandoned = { id: 'abandoned', title: 'abandoned while closed', status: -1 };
		const { api } = makeApi({
			1000: { update: [staleActive, completed, abandoned], delete: [] },
			0: { update: [activeSnapshot], delete: [] },
		});

		const delta = await fetchPullDelta(api, meta, true);

		expect(delta.update).toEqual([activeSnapshot, completed, abandoned]);
		expect(delta.snapshotCount).toBe(1);
	});

	it('full sync does not revive a previous-delta update whose id is deleted', async () => {
		const deletedButUpdated = { id: 'gone', title: 'deleted', status: 2 };
		const { api } = makeApi({
			1000: { update: [deletedButUpdated], delete: [] },
			0: { update: [], delete: ['gone'] },
		});

		const delta = await fetchPullDelta(api, meta, true);

		expect(delta.update).toEqual([]);
		expect(delta.delete).toEqual(['gone']);
		expect(delta.snapshotCount).toBe(0);
	});

	it('full sync without a previous cursor makes only the snapshot request', async () => {
		const { getUpdatedTasks, api } = makeApi({ 0: { update: [], delete: [] } });
		const delta = await fetchPullDelta(api, { lastFullSync: 0, lastDeltaSync: 0 }, true);
		expect(getUpdatedTasks).toHaveBeenCalledTimes(1);
		expect(getUpdatedTasks).toHaveBeenCalledWith(0);
		expect(delta.delete).toEqual([]);
	});

	it('dedupes delete entries returned by both snapshot and previous delta', async () => {
		const { api } = makeApi({
			1000: { update: [], delete: ['same', 'gone-2'] },
			0: { update: [], delete: ['same'] },
		});
		const delta = await fetchPullDelta(api, meta, true);
		expect(delta.delete).toEqual(['same', 'gone-2']);
	});
});
