import {
	DEFAULT_SETTINGS,
	type ITickTickSyncSettings,
	type TaskDisplayModeSettings,
} from '@/settingsSchema';

export { DEFAULT_SETTINGS, type ITickTickSyncSettings, type TaskDisplayModeSettings } from '@/settingsSchema';

type DeviceInfo = ITickTickSyncSettings['devices'][number];

//two places for settings, move all ref from main to here

export let settings: ITickTickSyncSettings = { ...DEFAULT_SETTINGS };

export const getSettings = (): ITickTickSyncSettings => {
	return settings;
};

export const setSettings = (value: ITickTickSyncSettings) => {
	settings = value;
};

/**
 * Narrow surface of the Svelte settings store that `updateSettings` needs.
 * The store registers itself via `registerSettingsStore` (see ui/settings/settingsstore.ts),
 * so the import stays one-way (store → settings). Importing the store here created a
 * settings ↔ store cycle that pulled every module calling `getSettings()` into a
 * circular import (73 allowlisted cycles before this change).
 */
type SettingsStoreLike = {
	set: (value: ITickTickSyncSettings) => void;
	update: (updater: (current: ITickTickSyncSettings) => ITickTickSyncSettings) => void;
};

let settingsStore: SettingsStoreLike | null = null;

/** Called by the Svelte settings store when it is created (settings tab first open). */
export function registerSettingsStore(store: SettingsStoreLike): void {
	settingsStore = store;
}

export type UpdateSettingsOptions = { persist?: boolean };

export const updateSettings = (
	newSettings: Partial<ITickTickSyncSettings>,
	opts?: UpdateSettingsOptions,
): ITickTickSyncSettings => {
	settings = { ...settings, ...newSettings } as const;
	if (settingsStore) {
		// Default: sync Svelte store only; disk writes go through plugin.saveSettings().
		if (opts?.persist === true) {
			settingsStore.set(settings);
		} else {
			settingsStore.update(() => ({ ...settings }));
		}
	}
	return getSettings();
};

/**
 * Merge two device lists, deduplicating by deviceId.
 * `override` entries take precedence for label when IDs match.
 */
export function mergeDeviceLists(base: DeviceInfo[], override: DeviceInfo[]): DeviceInfo[] {
	const map = new Map<string, DeviceInfo>();
	for (const d of base) map.set(d.deviceId, d);
	for (const d of override) map.set(d.deviceId, d);
	return Array.from(map.values());
}

export const getDefaultFolder = (): string => {
	let path = settings.TickTickTasksFilePath;
	if (!path || path === '/') {
		return '';
	}
	// Remove leading slash
	if (path.startsWith('/')) {
		path = path.substring(1);
	}
	// Remove trailing slash
	if (path.endsWith('/')) {
		path = path.substring(0, path.length - 1);
	}
	return path;
};
