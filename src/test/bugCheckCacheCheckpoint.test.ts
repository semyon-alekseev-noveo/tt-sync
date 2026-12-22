/**
 * BUG-CHECK-CACHE-CHECKPOINT — Check cache full dump must use checkpoint 0 and
 * must not advance the sync checkpoint. Behavior test (QA-5 #384).
 */
import { describe, expect, it, vi } from 'vitest';
import { Tick } from '@/api';
import { TickTickTaskAdapter } from '@/providers/ticktick/adapters';
import { getSettings, updateSettings } from '@/settings';

describe('BUG-CHECK-CACHE-CHECKPOINT', () => {
	it('getAllTasks calls getTaskDetails(0, false)', async () => {
		const getTaskDetails = vi.fn(async () => ({ update: [] }));
		const adapter = new TickTickTaskAdapter({ getTaskDetails } as never);
		expect(await adapter.getAllTasks()).toEqual({ update: [] });
		expect(getTaskDetails).toHaveBeenCalledWith(0, false);
	});

	it('getTaskDetails(0, false) restores the checkpoint and does not write settings.checkPoint', async () => {
		const previous = getSettings().checkPoint;
		updateSettings({ checkPoint: 77 }, { persist: false });
		try {
			const tick = new Tick({ token: 't', baseUrl: 'ticktick.com', checkPoint: 77 });
			tick.makeRequest = vi.fn(async () => ({
				checkPoint: 999,
				syncTaskBean: { update: [{ id: 't1' }] },
			})) as never;

			const rows = await tick.getTaskDetails(0, false) as unknown as { update: { id: string }[] };
			expect(rows.update).toHaveLength(1);
			expect(tick.checkpoint).toBe(77);
			expect(getSettings().checkPoint).toBe(77);

			tick.makeRequest = vi.fn(async () => ({
				checkPoint: 999,
				syncTaskBean: { update: [{ id: 't2' }] },
			})) as never;
			await tick.getTaskDetails(0, true);
			expect(tick.checkpoint).toBe(999);
			expect(getSettings().checkPoint).toBe(999);
		} finally {
			updateSettings({ checkPoint: previous }, { persist: false });
		}
	});
});
