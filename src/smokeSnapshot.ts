/**
 * QA-6 (#380) — pure builder for the Obsidian smoke harness runtime snapshot.
 * Exposes only non-secret state (never token/password/cookies).
 */
import { deriveCapabilities } from '@/settingsCapabilities';
import type { ITickTickSyncSettings } from '@/settingsSchema';

export interface SmokeSnapshotInput {
	settings: Partial<ITickTickSyncSettings>;
	manifest: { id: string; version: string };
	settingsReady: boolean;
	syncRunning: boolean;
	activeFile?: string | null;
	eventHandlerRegistered: boolean;
	serviceInitialized: boolean;
}

export interface SmokeSnapshot {
	pluginId: string;
	version: string;
	settingsReady: boolean;
	syncRunning: boolean;
	syncEnabled: boolean;
	profile: string;
	abyssTasksFormat: boolean;
	projectSchemeEnabled: boolean;
	pushScopeFolders: number;
	syncedLists: number;
	hasToken: boolean;
	activeFile: string | null;
	eventHandlerRegistered: boolean;
	serviceInitialized: boolean;
}

export function buildSmokeSnapshot(input: SmokeSnapshotInput): SmokeSnapshot {
	const s = input.settings;
	const caps = deriveCapabilities(s);
	return {
		pluginId: input.manifest.id,
		version: input.manifest.version,
		settingsReady: input.settingsReady,
		syncRunning: input.syncRunning,
		syncEnabled: s.syncEnabled !== false,
		profile: caps.profile,
		abyssTasksFormat: caps.abyssFormat,
		projectSchemeEnabled: caps.projectScheme,
		pushScopeFolders: (s.syncScopeFolders ?? []).length,
		syncedLists: (s.syncedLists ?? []).length,
		hasToken: !!s.token,
		activeFile: input.activeFile ?? null,
		eventHandlerRegistered: input.eventHandlerRegistered,
		serviceInitialized: input.serviceInitialized,
	};
}
