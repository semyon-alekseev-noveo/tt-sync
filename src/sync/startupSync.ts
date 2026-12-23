import type { SyncRunResult } from '@/sync/result';
import { waitForStartupSync } from '@/sync/startupDelay';

export interface StartupSyncDeps {
	automaticEnabled: boolean;
	waitForLayout: () => Promise<void>;
	waitForObsidianSync: () => Promise<void>;
	delaySeconds: number;
	runFullSync: () => Promise<SyncRunResult>;
	cleanup: () => Promise<void>;
	notifyLoaded: () => void;
	notifyResult: (result: SyncRunResult) => void;
	logError: (message: string, error: unknown) => void;
}

/**
 * TECH-START-1 (#86): startup sync runs without blocking plugin load. It still
 * waits for layout, Obsidian Sync and the configured delay before the full pull.
 */
export async function runStartupSync(deps: StartupSyncDeps): Promise<void> {
	// UX-SET-SYNC-MASTER-OFF: skip startup sync when master off (interval 0 alone does not).
	if (!deps.automaticEnabled) {
		deps.notifyLoaded();
		return;
	}
	try {
		await waitForStartupSync({
			ensureLayoutReady: deps.waitForLayout,
			waitForObsidianSync: deps.waitForObsidianSync,
			delaySeconds: deps.delaySeconds,
		});
		const loadedSync = await deps.runFullSync();
		await deps.cleanup();
		deps.notifyLoaded();
		if (!loadedSync.ok) deps.notifyResult(loadedSync);
	} catch (error) {
		deps.logError('Startup sync failed', error);
		deps.notifyResult({ ok: false, error: error instanceof Error ? error.message : String(error) });
	}
}
