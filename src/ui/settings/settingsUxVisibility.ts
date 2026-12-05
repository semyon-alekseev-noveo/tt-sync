/**
 * Settings UX Phase 2 (#192) — Abyss/GTD redundancy visibility.
 * Visibility / merge only. No sync-semantics change.
 * Cases: UX-SET-HIDE-DEFAULTS, UX-SET-EXTRA-FILTERS, UX-SET-STATUS-VS-STAGE
 * (+ hub / strip-on-reset / Keep TickTick folders from #192 scope).
 */
import { fmtOffWarnPredicate } from '@/sync/fmtOffWarn';

export type SettingsUxSlice = {
	projectSchemeEnabled?: boolean | null;
	abyssTasksFormat?: boolean | null;
	syncScopeFolders?: readonly string[] | null;
	syncedLists?: readonly string[] | null;
	statusListMappings?: readonly unknown[] | null;
};

/** Same stack as UX-STUB-1 / UX-SET-HIDE-DEFAULTS. */
export function isAbyssGtdPathActive(s: SettingsUxSlice): boolean {
	return !!(
		s.projectSchemeEnabled &&
		s.abyssTasksFormat &&
		(s.syncScopeFolders?.length ?? 0) > 0
	);
}

/** UX-SET-HIDE-DEFAULTS — Defaults folder twin of GTD Tasks folder (`TickTickTasksFilePath`). */
export function hideDefaultsTasksFolderTwin(s: SettingsUxSlice): boolean {
	return isAbyssGtdPathActive(s);
}

/** UX-SET-EXTRA-FILTERS — hide Legacy SyncProject / AND-OR when GTD lists are active. */
export function hideExtraFilters(s: SettingsUxSlice): boolean {
	return (s.syncedLists?.length ?? 0) > 0;
}

/** Single tasks file (hub) — Abyss path owns placement; hub is classic noise. */
export function hideHubSingleTasksFile(s: SettingsUxSlice): boolean {
	return isAbyssGtdPathActive(s);
}

/**
 * Strip ticktick on reset — dead with wipe-only Reset (UX-RESET-1).
 * Always hide; setting may remain in data.json unused.
 */
export function hideStripTickTickOnReset(): boolean {
	return true;
}

/** Keep / organize by TickTick folders — hide when project scheme is on. */
export function hideKeepTickTickFolders(s: SettingsUxSlice): boolean {
	return !!s.projectSchemeEnabled;
}

/** UX-SET-STATUS-VS-STAGE — list SoT = status→list when mappings non-empty. */
export function statusListIsSourceOfTruth(s: SettingsUxSlice): boolean {
	return (s.statusListMappings?.length ?? 0) > 0;
}

export function hideOrInactiveGtdStageMapping(s: SettingsUxSlice): boolean {
	return statusListIsSourceOfTruth(s);
}

export const DEFAULTS_FOLDER_MERGED_NOTE =
	'Tasks folder is configured under GTD and projects (same setting). Defaults folder is hidden in Abyss/GTD mode.';

/** UX-SET-TASKS-FOLDER-COPY (#202) — classic copy talks about per-list files that the Abyss path never creates. */
export const TASKS_FOLDER_LABEL = 'Tasks folder';
export const TASKS_FOLDER_HELP_CLASSIC =
	'Folder for list files, e.g. 30 Tasks/TickTick. / = vault root. Existing files are not moved (use "Move Existing Files" in Defaults).';
export const TASKS_FOLDER_HELP_ABYSS =
	'No per-list files are created in Abyss/GTD mode — tasks stay in the note where you write them. This folder is still always inside the push scope, so lines written here can sync.';

/** Pick the Tasks folder help that matches the active path. */
export function tasksFolderHelp(s: SettingsUxSlice): string {
	return isAbyssGtdPathActive(s) ? TASKS_FOLDER_HELP_ABYSS : TASKS_FOLDER_HELP_CLASSIC;
}

export const EXTRA_FILTERS_HIDDEN_NOTE =
	'Extra filters (legacy SyncProject / AND-OR) are hidden while synced lists are the allow-list.';

/** #205 §9 — say «tag», not «stage» */
export const GTD_STAGE_INACTIVE_BANNER =
	'Inactive: Status → list is the source of truth. GTD tag → list (#gtd/* style maps) does not move the TickTick list while Status → list rows are set.';

export const GTD_TAG_LIST_MAPPING_LABEL = 'GTD tag → list mapping';
export const GTD_TAG_LIST_INACTIVE_LABEL = 'GTD tag → list mapping (inactive)';

export const HUB_HIDDEN_NOTE =
	'Single tasks file (hub) is hidden in Abyss/GTD mode; tasks stay in scoped notes / project notes.';

/**
 * R3 of the FMT-OFF matrix (#201 / #332): while `abyssTasksFormat` is OFF but the
 * Abyss config is present, the status → list table stays visible but read-only.
 * The predicate is the same one R1 warns on (`fmtOffWarnPredicate`), kept as a single
 * source so the warning and the read-only state cannot drift.
 */
export const STATUS_LIST_OFF_RO_LABEL = 'Status → list mapping (inactive)';
export const STATUS_LIST_OFF_RO_BANNER =
	'Inactive: Abyss format is OFF. The status → list map still drives checkbox symbols, but this editor is read-only until the flag is back on.';

export function statusListTableInactive(s: SettingsUxSlice): boolean {
	return fmtOffWarnPredicate(s);
}

/** Visible when the flag is ON, or while OFF with the Abyss config (read-only in that case). */
export function statusListTableVisible(s: SettingsUxSlice): boolean {
	return !!s.abyssTasksFormat || statusListTableInactive(s);
}
