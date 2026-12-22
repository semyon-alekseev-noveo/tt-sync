/**
 * ARCH-5 (#376) — capability profiles derived from settings flags.
 *
 * Single source for the flag combinations that used to be re-implemented in
 * `syncScope`, `fmtOffWarn` and `ui/settings/settingsUxVisibility`.
 * Pure: no Obsidian, settings runtime or I/O imports.
 *
 * Profiles:
 * - `abyss`   — Abyss/GTD path active (`projectSchemeEnabled` + `abyssTasksFormat` + configured push scope).
 * - `classic` — none of the mode flags (`projectSchemeEnabled`, `abyssTasksFormat`, configured push scope).
 * - `custom`  — any mixed combination (including the lossy fmt-off state and partial setup).
 *
 * A profile is derived, not stored: existing data.json flags remain the source of truth
 * and keep their exact behavior. See `docs/ADR-CAPABILITY-PROFILES.md`.
 */

export type SettingsProfile = 'abyss' | 'classic' | 'custom';

/** Minimal settings slice needed to derive capabilities. */
export interface SettingsCapabilitySlice {
	projectSchemeEnabled?: boolean | null;
	abyssTasksFormat?: boolean | null;
	syncScopeFolders?: readonly string[] | null;
	syncedLists?: readonly string[] | null;
	statusListMappings?: readonly unknown[] | null;
	newTasksFile?: string | null;
	syncNotes?: boolean | null;
	syncAbyssCommentsViaApi?: boolean | null;
}

export interface SettingsCapabilities {
	profile: SettingsProfile;
	/** `abyssTasksFormat` flag is ON. */
	abyssFormat: boolean;
	/** Project scheme (`#system/project` project notes) is ON. */
	projectScheme: boolean;
	/** Push scope has at least one non-blank folder. */
	pushScopeConfigured: boolean;
	/** `syncScopeFolders` array has at least one entry (even blank, legacy visibility predicate). */
	syncScopeFoldersPresent: boolean;
	/** Synced-lists allow-list is non-empty. */
	listAllowList: boolean;
	/** Status → list map is non-empty. */
	statusListMap: boolean;
	/** Single tasks file (hub) is configured. */
	hubMode: boolean;
	/** Abyss config present: scheme + status map + configured push scope. */
	abyssConfigPresent: boolean;
	/** Abyss/GTD path active: scheme + format + non-empty scope folders. */
	abyssGtdPathActive: boolean;
	/** Lossy state: Abyss config present while the format flag is OFF. */
	fmtOffLossy: boolean;
	/** Abyss `- stamp:` comments go through the TickTick Comments API. */
	abyssCommentsViaApi: boolean;
	/** Classic per-list mirror stubs (`TTS-*.md`) are created. */
	listStubFilesEnabled: boolean;
	/** Vault task lines stay in place instead of moving between files. */
	lineInPlace: boolean;
	/** Tasks in push scope sync without a per-line `#ticktick` marker. */
	pushWithoutMarker: boolean;
	hideDefaultsTasksFolderTwin: boolean;
	hideHubSingleTasksFile: boolean;
	hideKeepTickTickFolders: boolean;
	hideExtraFilters: boolean;
	statusListSourceOfTruth: boolean;
	statusListTableInactive: boolean;
	statusListTableVisible: boolean;
	hideOrInactiveGtdStageMapping: boolean;
	/** Which Tasks-folder help copy applies. */
	tasksFolderHelpMode: 'abyss' | 'classic';
}

const hasTrimmed = (list: readonly string[] | null | undefined): boolean =>
	Array.isArray(list) && list.some(f => typeof f === 'string' && f.trim().length > 0);

const hasEntries = (list: readonly unknown[] | null | undefined): boolean =>
	Array.isArray(list) && list.length > 0;

/** Derive every capability/profile predicate from a settings slice. */
export function deriveCapabilities(s: SettingsCapabilitySlice = {}): SettingsCapabilities {
	const projectScheme = !!s.projectSchemeEnabled;
	const abyssFormat = !!s.abyssTasksFormat;
	const pushScopeConfigured = hasTrimmed(s.syncScopeFolders);
	const syncScopeFoldersPresent = hasEntries(s.syncScopeFolders);
	const listAllowList = hasEntries(s.syncedLists);
	const statusListMap = hasEntries(s.statusListMappings);
	const hubMode = !!s.newTasksFile?.trim();

	const abyssConfigPresent = projectScheme && statusListMap && pushScopeConfigured;
	const abyssGtdPathActive = projectScheme && abyssFormat && syncScopeFoldersPresent;
	const fmtOffLossy = !abyssFormat && abyssConfigPresent;
	const abyssCommentsViaApi = !!(s.syncNotes && abyssFormat && s.syncAbyssCommentsViaApi);

	const profile: SettingsProfile = abyssGtdPathActive
		? 'abyss'
		: !projectScheme && !abyssFormat && !pushScopeConfigured
			? 'classic'
			: 'custom';

	return {
		profile,
		abyssFormat,
		projectScheme,
		pushScopeConfigured,
		syncScopeFoldersPresent,
		listAllowList,
		statusListMap,
		hubMode,
		abyssConfigPresent,
		abyssGtdPathActive,
		fmtOffLossy,
		abyssCommentsViaApi,
		// UX-STUB-1 / AF-FMT-OFF-NO-STUBS: hub off, Abyss/GTD off.
		listStubFilesEnabled: !hubMode && !(projectScheme && abyssFormat && pushScopeConfigured),
		// AF-FMT-OFF-LIST-MOVE: hub, format ON, or scheme + configured push scope.
		lineInPlace: hubMode || abyssFormat || (projectScheme && pushScopeConfigured),
		// Step 4 / Abyss-first: format ON + configured push scope.
		pushWithoutMarker: abyssFormat && pushScopeConfigured,
		hideDefaultsTasksFolderTwin: abyssGtdPathActive,
		hideHubSingleTasksFile: abyssGtdPathActive,
		hideKeepTickTickFolders: projectScheme,
		hideExtraFilters: listAllowList,
		statusListSourceOfTruth: statusListMap,
		statusListTableInactive: fmtOffLossy,
		statusListTableVisible: abyssFormat || fmtOffLossy,
		hideOrInactiveGtdStageMapping: statusListMap,
		tasksFolderHelpMode: abyssGtdPathActive ? 'abyss' : 'classic',
	};
}

/** Resolve only the user-facing profile label. */
export function resolveSettingsProfile(s: SettingsCapabilitySlice = {}): SettingsProfile {
	return deriveCapabilities(s).profile;
}

/** Convenience predicates backed by `deriveCapabilities` (kept for call sites/tests). */
export function isAbyssConfigPresent(s: SettingsCapabilitySlice = {}): boolean {
	return deriveCapabilities(s).abyssConfigPresent;
}

export function isAbyssGtdPathActive(s: SettingsCapabilitySlice = {}): boolean {
	return deriveCapabilities(s).abyssGtdPathActive;
}

export function isFmtOffLossy(s: SettingsCapabilitySlice = {}): boolean {
	return deriveCapabilities(s).fmtOffLossy;
}

/**
 * Complete old-flag → capability mapping used by the ADR and completeness tests.
 * `kind: 'mode'` flags feed the profile; `kind: 'feature'` flags stay orthogonal.
 */
export const SETTING_FLAG_CAPABILITY_MAP = [
	{ flag: 'projectSchemeEnabled', kind: 'mode', capability: 'projectScheme' },
	{ flag: 'abyssTasksFormat', kind: 'mode', capability: 'abyssFormat' },
	{ flag: 'syncScopeFolders', kind: 'mode', capability: 'pushScopeConfigured' },
	{ flag: 'syncedLists', kind: 'feature', capability: 'listAllowList' },
	{ flag: 'statusListMappings', kind: 'feature', capability: 'statusListMap' },
	{ flag: 'newTasksFile', kind: 'feature', capability: 'hubMode' },
	{ flag: 'syncNotes', kind: 'feature', capability: 'abyssCommentsViaApi' },
	{ flag: 'syncAbyssCommentsViaApi', kind: 'feature', capability: 'abyssCommentsViaApi' },
	{ flag: 'tagListMappings', kind: 'feature', capability: 'statusListSourceOfTruth' },
	{ flag: 'gtdStageVia', kind: 'feature', capability: 'hideOrInactiveGtdStageMapping' },
	{ flag: 'stopInjectingTickTickTag', kind: 'feature', capability: 'pushWithoutMarker' },
	{ flag: 'SyncTag', kind: 'feature', capability: 'listAllowList' },
	{ flag: 'SyncProject', kind: 'feature', capability: 'listAllowList' },
	{ flag: 'tagAndOr', kind: 'feature', capability: 'listAllowList' },
	{ flag: 'enableFullVaultSync', kind: 'feature', capability: 'lineInPlace' },
] as const;

export type SettingFlagCapabilityMapEntry = (typeof SETTING_FLAG_CAPABILITY_MAP)[number];
