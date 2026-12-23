import { describe, expect, it, vi } from 'vitest';
import { runStartupSync, type StartupSyncDeps } from '@/sync/startupSync';

/** TECH-START-1 (#86): deferred startup sync orchestration. */
function deps(overrides: Partial<StartupSyncDeps> = {}): StartupSyncDeps {
	return {
		automaticEnabled: true,
		waitForLayout: vi.fn(async () => undefined),
		waitForObsidianSync: vi.fn(async () => undefined),
		delaySeconds: 0,
		runFullSync: vi.fn(async () => ({ ok: true as const })),
		cleanup: vi.fn(async () => undefined),
		notifyLoaded: vi.fn(),
		notifyResult: vi.fn(),
		logError: vi.fn(),
		...overrides,
	};
}

describe('TECH-START-1 (#86) startup sync', () => {
	it('skips waiting and sync when automatic sync is off', async () => {
		const d = deps({ automaticEnabled: false });
		await runStartupSync(d);
		expect(d.waitForLayout).not.toHaveBeenCalled();
		expect(d.runFullSync).not.toHaveBeenCalled();
		expect(d.notifyLoaded).toHaveBeenCalledTimes(1);
	});

	it('waits for layout + Obsidian Sync, runs the full sync, cleans up and notifies', async () => {
		const order: string[] = [];
		const d = deps({
			waitForLayout: vi.fn(async () => { order.push('layout'); }),
			waitForObsidianSync: vi.fn(async () => { order.push('obsidian'); }),
			runFullSync: vi.fn(async () => { order.push('sync'); return { ok: true as const }; }),
			cleanup: vi.fn(async () => { order.push('cleanup'); }),
			notifyLoaded: vi.fn(() => { order.push('notify'); }),
		});
		await runStartupSync(d);
		expect(order).toEqual(['layout', 'obsidian', 'sync', 'cleanup', 'notify']);
		expect(d.notifyResult).not.toHaveBeenCalled();
	});

	it('reports a failed sync result after notifying loaded', async () => {
		const d = deps({
			runFullSync: vi.fn(async () => ({ ok: false as const, error: 'offline' })),
		});
		await runStartupSync(d);
		expect(d.notifyResult).toHaveBeenCalledWith({ ok: false, error: 'offline' });
	});

	it('converts a thrown wait/sync error into a failure notice', async () => {
		const d = deps({
			runFullSync: vi.fn(async () => { throw new Error('boom'); }),
		});
		await runStartupSync(d);
		expect(d.logError).toHaveBeenCalled();
		expect(d.notifyResult).toHaveBeenCalledWith({ ok: false, error: 'boom' });
	});
});
