import { pullFromTickTick, type PullApplyOptions } from "./pull";
import { logSyncEvent } from "./journal";
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import { mergeDeviceLists } from '@/settings';
import { obsidianSettingsPort, type SettingsPort } from '@/ports';
import { defaultStorePorts, type StorePorts } from '@/repositories/defaults';
import type { SyncRunContext } from '@/sync/SyncRunContext';
import log from '@/utils/logger';

export async function syncTickTickWithDexie(
	ticktickRestApi: TickTickRestAPI,
	fullSync: boolean = false,
	pull?: PullApplyOptions,
	settings: SettingsPort = obsidianSettingsPort,
	stores: StorePorts = defaultStorePorts,
	ctx?: SyncRunContext,
) {
	if (ctx?.pullInFlight) return;
	if (ctx) ctx.pullInFlight = true;

	try {
		log.debug("[TickTickSync] sync started");
		const meta = await stores.meta.getSyncMeta();
		if (!meta) throw new Error('Sync metadata is missing; refusing to treat pull as successful');
log.debug("[TickTickSync] meta", meta);
		logSyncEvent(meta.deviceId, "sync:start");

		const pulled = await pullFromTickTick(
			ticktickRestApi,
			meta,
			fullSync,
			pull,
			settings,
			stores,
		);
log.debug("[TickTickSync] pulled", pulled);

		// Reconcile device lists between data.json (settings) and DB (meta)
		// This ensures devices added by other instances via Obsidian Sync are
		// preserved in both locations. Settings take precedence for label
		// (reflects user edits).
		const settingsDevices = settings.get('devices') || [];
		const dbDevices = meta.devices || [];
		const merged = mergeDeviceLists(dbDevices, settingsDevices);
		if (merged.length !== settingsDevices.length ||
			merged.some((d, i) => d.deviceId !== settingsDevices[i]?.deviceId)) {
			settings.patch({ devices: merged }, { persist: false });
			await stores.meta.updateSyncMeta({ devices: merged });
			await ticktickRestApi.plugin.saveSettings();
			log.debug("[TickTickSync] reconciled device list", merged);
		}

		logSyncEvent(meta.deviceId, "sync:end", {
			pulled
		});
	} catch (err) {
		log.error("[TickTickSync] sync failed", err);
		logSyncEvent("unknown", "sync:error", {
			message: (err as Error).message
		});
		throw err;
	} finally {
		if (ctx) ctx.pullInFlight = false;
	}
}
