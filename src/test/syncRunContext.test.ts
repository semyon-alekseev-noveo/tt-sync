import { describe, it, expect, beforeEach } from 'vitest';
import { createSyncRunContext, withSyncRunContext } from '@/sync/SyncRunContext';
import { clearPendingMarkerTaskIds, isPendingMarkerTaskId } from '@/sync/vault-io';

describe('SyncRunContext', () => {
	beforeEach(() => {
		clearPendingMarkerTaskIds();
	});

	it('creates a stable identity and bridges pending marker helpers inside a run', async () => {
		const ctx = createSyncRunContext({ trigger: 'manual', fullSync: false });
		expect(ctx.syncId).toMatch(/^sync-/);
		expect(ctx.trigger).toBe('manual');
		expect(ctx.locallyEdited.size).toBe(0);

		await withSyncRunContext(ctx, async () => {
			ctx.registerPendingMarker('AbCdEf');
			expect(ctx.isPendingMarker('abcdef')).toBe(true);
			expect(isPendingMarkerTaskId('abcdef')).toBe(true);

			await ctx.reconcilePendingMarkers(async (ids) => {
				const map = new Map<string, string>();
				if (ids.includes('abcdef')) map.set('abcdef', 'note.md');
				return map;
			});
			expect(ctx.isPendingMarker('abcdef')).toBe(false);
		});
	});

	it('keeps pending markers isolated per run context', () => {
		const first = createSyncRunContext({ trigger: 'manual', fullSync: false });
		const second = createSyncRunContext({ trigger: 'scheduled', fullSync: false });
		first.registerPendingMarker('only-first');
		expect(first.isPendingMarker('only-first')).toBe(true);
		expect(second.isPendingMarker('only-first')).toBe(false);
	});

	it('resetLifecycle clears guarded pull handle and pull reentrancy flag', () => {
		const ctx = createSyncRunContext({ trigger: 'startup', fullSync: true });
		ctx.guardedPull = { applyDeletions: true, advanceCheckpoint: true };
		ctx.pullInFlight = true;
		ctx.resetLifecycle();
		expect(ctx.guardedPull).toBeUndefined();
		expect(ctx.pullInFlight).toBe(false);
	});
});
