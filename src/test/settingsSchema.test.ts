/**
 * ARCH-5 (#376) — versioned settings schema: defaults, validation, persistence groups,
 * schema migration and merge/hydrate/wipe-guard integration.
 */
import { describe, expect, it } from 'vitest';
import {
	DEFAULT_SETTINGS,
	GTD_ARRAY_KEYS,
	GTD_SCALAR_KEYS,
	LOGIN_SESSION_KEYS,
	SETTINGS_FIELD_SPECS,
	SETTINGS_SCHEMA_VERSION,
	getSettingsSchema,
	migrateSettingsSchema,
	validateSettingsData,
	type ITickTickSyncSettings,
} from '@/settingsSchema';
import {
	buildPersistedSettings,
	hydrateSettingsFromDisk,
	mergeSettingsWithDefaults,
	preserveGtdFromDisk,
	wouldWipeGtdFromDisk,
} from '@/settingsMerge';

describe('ARCH-5 settings schema — defaults and completeness', () => {
	it('stamps the schema version in defaults', () => {
		expect(SETTINGS_SCHEMA_VERSION).toBeGreaterThanOrEqual(1);
		expect(DEFAULT_SETTINGS.settingsSchemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
		expect(getSettingsSchema().version).toBe(SETTINGS_SCHEMA_VERSION);
	});

	it('has a field spec for every DEFAULT_SETTINGS key (plus optional interface fields)', () => {
		const specKeys = new Set(SETTINGS_FIELD_SPECS.map(f => f.key));
		for (const key of Object.keys(DEFAULT_SETTINGS)) {
			expect(specKeys.has(key as keyof ITickTickSyncSettings), `missing spec: ${key}`).toBe(true);
		}
		for (const key of ['token', 'username', 'password', 'version', 'projectsListId', 'tagPathMap'] as const) {
			expect(specKeys.has(key), `missing optional spec: ${key}`).toBe(true);
		}
	});

	it('derives persistence groups from schema roles (GTD-ARRAY-KEYS / login / scalars)', () => {
		expect(GTD_ARRAY_KEYS).toEqual(expect.arrayContaining([
			'syncedLists',
			'tagListMappings',
			'syncScopeFolders',
			'statusListMappings',
		]));
		expect(LOGIN_SESSION_KEYS).toEqual(expect.arrayContaining([
			'token',
			'inboxID',
			'inboxName',
			'checkPoint',
			'username',
			'password',
			'baseURL',
		]));
		expect(GTD_SCALAR_KEYS).toEqual(expect.arrayContaining([
			'TickTickTasksFilePath',
			'projectsFolder',
			'projectsListName',
			'newTasksFile',
			'projectTemplatePath',
			'projectsListId',
			'defaultProjectId',
			'defaultProjectName',
			'gtdStageVia',
		]));
		// SyncTag is intentionally not a preserved scalar (BUG-SYNC-TAG-CLEAR).
		expect(GTD_SCALAR_KEYS).not.toContain('SyncTag');
	});
});

describe('ARCH-5 settings schema — validation', () => {
	it('replaces wrong-typed values with defaults and reports issues', () => {
		const out = validateSettingsData({
			syncEnabled: 'yes',
			automaticSynchronizationInterval: '20',
			projectSchemeEnabled: 1,
			syncedLists: 'TTS-Inbox',
			statusListMappings: null,
			token: 42,
			unknownKey: 'keep-me',
		});
		expect(out.issues).toEqual(expect.arrayContaining([
			expect.stringContaining('syncEnabled'),
			expect.stringContaining('automaticSynchronizationInterval'),
			expect.stringContaining('projectSchemeEnabled'),
			expect.stringContaining('syncedLists'),
			expect.stringContaining('statusListMappings'),
			expect.stringContaining('token'),
		]));
		expect(out.values.syncEnabled).toBe(DEFAULT_SETTINGS.syncEnabled);
		expect(out.values.automaticSynchronizationInterval).toBe(DEFAULT_SETTINGS.automaticSynchronizationInterval);
		expect(out.values.projectSchemeEnabled).toBe(DEFAULT_SETTINGS.projectSchemeEnabled);
		expect(out.values.syncedLists).toEqual([]);
		expect(out.values.statusListMappings).toEqual([]);
		expect(out.values.token).toBeUndefined();
		expect(out.values.unknownKey).toBe('keep-me');
	});

	it('accepts valid values untouched', () => {
		const out = validateSettingsData({
			syncEnabled: false,
			automaticSynchronizationInterval: 60,
			projectSchemeEnabled: true,
			syncedLists: ['TTS-Inbox'],
			statusListMappings: [{ char: '!', list: 'L' }],
			token: 'secret',
		});
		expect(out.issues).toEqual([]);
		expect(out.values.syncEnabled).toBe(false);
		expect(out.values.automaticSynchronizationInterval).toBe(60);
		expect(out.values.syncedLists).toEqual(['TTS-Inbox']);
		expect(out.values.token).toBe('secret');
	});
});

describe('ARCH-5 settings schema — migration', () => {
	it('stamps legacy data.json with schema version 1 without changing flags', () => {
		const legacy = {
			version: '2.0.107',
			projectSchemeEnabled: true,
			abyssTasksFormat: false,
			syncScopeFolders: ['00 Inbox/'],
			statusListMappings: [{ char: '!', list: 'TTS-nextAction' }],
			token: 'keep',
		};
		const migrated = migrateSettingsSchema(legacy);
		expect(migrated.settingsSchemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
		expect(migrated.projectSchemeEnabled).toBe(true);
		expect(migrated.abyssTasksFormat).toBe(false);
		expect(migrated.syncScopeFolders).toEqual(['00 Inbox/']);
		expect(migrated.statusListMappings).toEqual(legacy.statusListMappings);
		expect(migrated.token).toBe('keep');
		// Input is not mutated.
		expect('settingsSchemaVersion' in legacy).toBe(false);
	});

	it('is idempotent once at the current schema version', () => {
		const current = { settingsSchemaVersion: SETTINGS_SCHEMA_VERSION, token: 't' };
		expect(migrateSettingsSchema(current)).toBe(current);
	});

	it('mergeSettingsWithDefaults runs schema migration + validation', () => {
		const merged = mergeSettingsWithDefaults({
			syncEnabled: 'not-a-boolean',
			syncedLists: ['TTS-Inbox'],
			SyncProject: 'Legacy',
		});
		expect(merged.settingsSchemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
		expect(merged.syncEnabled).toBe(DEFAULT_SETTINGS.syncEnabled);
		expect(merged.syncedLists).toEqual(['TTS-Inbox']);
		// Legacy SyncProject migration still applies when syncedLists is absent.
		expect(mergeSettingsWithDefaults({ SyncProject: 'Legacy' }).syncedLists).toEqual(['Legacy']);
	});

	it('keeps wipe-guard and hydrate behavior after schema migration', () => {
		const disk = {
			version: '2.0.107',
			syncedLists: ['TTS-Inbox'],
			statusListMappings: [{ char: '!', list: 'TTS-nextAction' }],
			token: 'old-token',
		};
		const memory = { ...DEFAULT_SETTINGS } as ITickTickSyncSettings;
		expect(wouldWipeGtdFromDisk(memory, disk)).toBe(true);
		expect(preserveGtdFromDisk(memory, disk).syncedLists).toEqual(['TTS-Inbox']);
		expect(buildPersistedSettings(memory, disk).statusListMappings).toEqual(disk.statusListMappings);
		const hydrated = hydrateSettingsFromDisk({ ...memory, token: 'new-token' }, disk);
		expect(hydrated.syncedLists).toEqual(['TTS-Inbox']);
		expect(hydrated.token).toBe('new-token');
		expect(hydrated.settingsSchemaVersion).toBe(SETTINGS_SCHEMA_VERSION);
	});
});
