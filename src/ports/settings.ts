/**
 * ARCH-1 (#377) — narrow settings port for sync phases/services.
 *
 * Production code reads/patch through this interface instead of importing the
 * global settings module. The real adapter (`obsidianSettingsPort`) lives at
 * the edge and wraps `@/settings`; tests can pass a fake implementation.
 */
import {
	getSettings,
	updateSettings,
	type ITickTickSyncSettings,
} from '@/settings';

export type SettingsPatchOptions = { persist?: boolean };

export interface SettingsPort {
	/** Typed read of one setting from the current in-memory snapshot. */
	get<K extends keyof ITickTickSyncSettings>(key: K): ITickTickSyncSettings[K];
	/** Whole current settings snapshot (read-only view). */
	snapshot(): Readonly<ITickTickSyncSettings>;
	/** Patch settings; `persist` defaults to false like `updateSettings`. */
	patch(
		partial: Partial<ITickTickSyncSettings>,
		opts?: SettingsPatchOptions,
	): ITickTickSyncSettings;
}

/** Real adapter at the Obsidian/settings-module edge. */
export const obsidianSettingsPort: SettingsPort = {
	get: (key) => getSettings()[key],
	snapshot: () => getSettings(),
	patch: (partial, opts) => (opts === undefined ? updateSettings(partial) : updateSettings(partial, opts)),
};
