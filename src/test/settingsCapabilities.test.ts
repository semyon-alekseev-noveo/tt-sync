/**
 * ARCH-5 (#376) — capability profiles: derive all mode/visibility/gate predicates
 * from one pure module and prove no behavior drift vs the old boolean formulas.
 */
import { describe, expect, it } from 'vitest';
import {
	SETTING_FLAG_CAPABILITY_MAP,
	deriveCapabilities,
	isAbyssConfigPresent,
	isAbyssGtdPathActive,
	isFmtOffLossy,
	resolveSettingsProfile,
	type SettingsCapabilitySlice,
} from '@/settingsCapabilities';
import {
	hideDefaultsTasksFolderTwin,
	hideExtraFilters,
	hideHubSingleTasksFile,
	hideKeepTickTickFolders,
	hideOrInactiveGtdStageMapping,
	statusListIsSourceOfTruth,
	statusListTableInactive,
	statusListTableVisible,
	tasksFolderHelp,
	TASKS_FOLDER_HELP_ABYSS,
	TASKS_FOLDER_HELP_CLASSIC,
} from '@/ui/settings/settingsUxVisibility';
import { fmtOffWarnPredicate } from '@/sync/fmtOffWarn';

const classic: SettingsCapabilitySlice = {
	projectSchemeEnabled: false,
	abyssTasksFormat: false,
	syncScopeFolders: [],
	syncedLists: [],
	statusListMappings: [],
	newTasksFile: '',
};

const abyss: SettingsCapabilitySlice = {
	projectSchemeEnabled: true,
	abyssTasksFormat: true,
	syncScopeFolders: ['00 Inbox/', '10 Projects/', '30 Tasks/'],
	syncedLists: ['TTS-Inbox'],
	statusListMappings: [{ char: '!', list: 'TTS-nextAction' }],
	newTasksFile: '',
};

const fmtOffLossy: SettingsCapabilitySlice = {
	...abyss,
	abyssTasksFormat: false,
};

describe('ARCH-5 profiles', () => {
	it('resolves abyss / classic / custom profiles', () => {
		expect(resolveSettingsProfile(classic)).toBe('classic');
		expect(resolveSettingsProfile(abyss)).toBe('abyss');
		expect(resolveSettingsProfile(fmtOffLossy)).toBe('custom');
		expect(resolveSettingsProfile({ ...classic, projectSchemeEnabled: true })).toBe('custom');
		expect(resolveSettingsProfile({ ...classic, abyssTasksFormat: true })).toBe('custom');
		expect(resolveSettingsProfile({ ...classic, syncScopeFolders: ['00 Inbox/'] })).toBe('custom');
		// Hub mode is a classic variant, not a separate mode.
		expect(resolveSettingsProfile({ ...classic, newTasksFile: '30 Tasks/hub.md' })).toBe('classic');
	});

	it('classic with synced lists stays classic', () => {
		expect(resolveSettingsProfile({ ...classic, syncedLists: ['TTS-Inbox'] })).toBe('classic');
		expect(resolveSettingsProfile({})).toBe('classic');
	});

	it('exposes key capabilities for the Abyss path', () => {
		const caps = deriveCapabilities(abyss);
		expect(caps.abyssGtdPathActive).toBe(true);
		expect(caps.abyssConfigPresent).toBe(true);
		expect(caps.fmtOffLossy).toBe(false);
		expect(caps.listStubFilesEnabled).toBe(false);
		expect(caps.lineInPlace).toBe(true);
		expect(caps.pushWithoutMarker).toBe(true);
		expect(caps.abyssCommentsViaApi).toBe(false); // syncNotes/syncAbyssCommentsViaApi not in slice
		expect(caps.hideDefaultsTasksFolderTwin).toBe(true);
		expect(caps.hideHubSingleTasksFile).toBe(true);
		expect(caps.hideKeepTickTickFolders).toBe(true);
		expect(caps.hideExtraFilters).toBe(true);
		expect(caps.statusListSourceOfTruth).toBe(true);
		expect(caps.statusListTableInactive).toBe(false);
		expect(caps.statusListTableVisible).toBe(true);
		expect(caps.tasksFolderHelpMode).toBe('abyss');
	});

	it('flags fmt-off lossy state without changing the profile flags', () => {
		const caps = deriveCapabilities(fmtOffLossy);
		expect(caps.abyssConfigPresent).toBe(true);
		expect(caps.fmtOffLossy).toBe(true);
		expect(caps.statusListTableInactive).toBe(true);
		expect(caps.statusListTableVisible).toBe(true);
		expect(caps.listStubFilesEnabled).toBe(true);
		expect(caps.lineInPlace).toBe(true);
		expect(caps.pushWithoutMarker).toBe(false);
	});

	it('derives abyssCommentsViaApi from syncNotes + format + comments flag', () => {
		const base = { ...abyss, syncNotes: true, syncAbyssCommentsViaApi: true };
		expect(deriveCapabilities(base).abyssCommentsViaApi).toBe(true);
		expect(deriveCapabilities({ ...base, syncNotes: false }).abyssCommentsViaApi).toBe(false);
		expect(deriveCapabilities({ ...base, syncAbyssCommentsViaApi: false }).abyssCommentsViaApi).toBe(false);
		expect(deriveCapabilities({ ...base, abyssTasksFormat: false }).abyssCommentsViaApi).toBe(false);
	});

	it('handles blank scope entries exactly like the legacy predicates', () => {
		const blankScope = { ...abyss, syncScopeFolders: ['   '] };
		const caps = deriveCapabilities(blankScope);
		expect(caps.pushScopeConfigured).toBe(false);
		expect(caps.syncScopeFoldersPresent).toBe(true);
		expect(caps.abyssGtdPathActive).toBe(true);
		expect(caps.abyssConfigPresent).toBe(false);
		expect(caps.listStubFilesEnabled).toBe(true);
		// Format flag is ON in this slice, so lineInPlace stays true; pushWithoutMarker needs trimmed scope.
		expect(caps.lineInPlace).toBe(true);
		expect(caps.pushWithoutMarker).toBe(false);
	});

	it('predicate helpers agree with deriveCapabilities', () => {
		expect(isAbyssGtdPathActive(abyss)).toBe(true);
		expect(isAbyssGtdPathActive(classic)).toBe(false);
		expect(isAbyssConfigPresent(fmtOffLossy)).toBe(true);
		expect(isAbyssConfigPresent(classic)).toBe(false);
		expect(isFmtOffLossy(fmtOffLossy)).toBe(true);
		expect(isFmtOffLossy(abyss)).toBe(false);
	});

	it('every flag in the mapping table is a real settings key and capability', () => {
		const caps = deriveCapabilities(classic) as unknown as Record<string, unknown>;
		for (const entry of SETTING_FLAG_CAPABILITY_MAP) {
			expect(entry.capability in caps).toBe(true);
		}
		const flags = SETTING_FLAG_CAPABILITY_MAP.map(e => e.flag);
		for (const flag of [
			'projectSchemeEnabled',
			'abyssTasksFormat',
			'syncScopeFolders',
			'syncedLists',
			'statusListMappings',
			'newTasksFile',
			'gtdStageVia',
			'stopInjectingTickTickTag',
			'SyncTag',
			'SyncProject',
			'tagAndOr',
			'enableFullVaultSync',
			'tagListMappings',
		]) {
			expect(flags).toContain(flag);
		}
	});
});

describe('ARCH-5 pairwise profile/flag matrix — no behavior drift', () => {
	const bools = [false, true];

	function legacy(s: Required<Pick<SettingsCapabilitySlice,
		'projectSchemeEnabled' | 'abyssTasksFormat' | 'syncScopeFolders' | 'statusListMappings' | 'syncedLists' | 'newTasksFile'>>) {
		const scope = s.syncScopeFolders ?? [];
		const hasTrimmedScope = scope.some(f => !!f?.trim());
		const hasScope = scope.length > 0;
		const hasMap = s.statusListMappings.length > 0;
		const abyssGtdPathActive = !!(s.projectSchemeEnabled && s.abyssTasksFormat && hasScope);
		const abyssConfigPresent = !!(s.projectSchemeEnabled && hasMap && hasTrimmedScope);
		const fmtOffLossy = !s.abyssTasksFormat && abyssConfigPresent;
		return {
			abyssGtdPathActive,
			abyssConfigPresent,
			fmtOffLossy,
			listStubFilesEnabled: !s.newTasksFile.trim() && !(s.projectSchemeEnabled && s.abyssTasksFormat && hasTrimmedScope),
			lineInPlace: !!s.newTasksFile.trim() || s.abyssTasksFormat || (s.projectSchemeEnabled && hasTrimmedScope),
			pushWithoutMarker: !!s.abyssTasksFormat && hasTrimmedScope,
			hideDefaultsTasksFolderTwin: abyssGtdPathActive,
			hideHubSingleTasksFile: abyssGtdPathActive,
			hideKeepTickTickFolders: !!s.projectSchemeEnabled,
			hideExtraFilters: s.syncedLists.length > 0,
			statusListSourceOfTruth: hasMap,
			hideOrInactiveGtdStageMapping: hasMap,
			statusListTableInactive: fmtOffLossy,
			statusListTableVisible: !!s.abyssTasksFormat || fmtOffLossy,
			tasksFolderHelpMode: abyssGtdPathActive ? 'abyss' as const : 'classic' as const,
		};
	}

	it('matches legacy formulas for all 64 combinations of six flags', () => {
		let checked = 0;
		for (const projectSchemeEnabled of bools) {
			for (const abyssTasksFormat of bools) {
				for (const scopeOn of bools) {
					for (const statusOn of bools) {
						for (const listsOn of bools) {
							for (const hubOn of bools) {
								const s = {
									projectSchemeEnabled,
									abyssTasksFormat,
									syncScopeFolders: scopeOn ? ['00 Inbox/'] : [],
									statusListMappings: statusOn ? [{ char: '!', list: 'L' }] : [],
									syncedLists: listsOn ? ['TTS-Inbox'] : [],
									newTasksFile: hubOn ? '30 Tasks/hub.md' : '',
								};
								const expected = legacy(s);
								const caps = deriveCapabilities(s);
								for (const key of Object.keys(expected) as (keyof typeof expected)[]) {
									expect(caps[key], `${key} for ${JSON.stringify(s)}`).toEqual(expected[key]);
								}
								// UI helpers delegate to the same capabilities.
								expect(isAbyssGtdPathActive(s)).toBe(expected.abyssGtdPathActive);
								expect(hideDefaultsTasksFolderTwin(s)).toBe(expected.hideDefaultsTasksFolderTwin);
								expect(hideHubSingleTasksFile(s)).toBe(expected.hideHubSingleTasksFile);
								expect(hideKeepTickTickFolders(s)).toBe(expected.hideKeepTickTickFolders);
								expect(hideExtraFilters(s)).toBe(expected.hideExtraFilters);
								expect(statusListIsSourceOfTruth(s)).toBe(expected.statusListSourceOfTruth);
								expect(hideOrInactiveGtdStageMapping(s)).toBe(expected.hideOrInactiveGtdStageMapping);
								expect(statusListTableInactive(s)).toBe(expected.statusListTableInactive);
								expect(statusListTableVisible(s)).toBe(expected.statusListTableVisible);
								expect(tasksFolderHelp(s)).toBe(
									expected.tasksFolderHelpMode === 'abyss'
										? TASKS_FOLDER_HELP_ABYSS
										: TASKS_FOLDER_HELP_CLASSIC,
								);
								expect(fmtOffWarnPredicate(s)).toBe(expected.fmtOffLossy);
								checked++;
							}
						}
					}
				}
			}
		}
		expect(checked).toBe(64);
	});
});
