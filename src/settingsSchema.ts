/**
 * ARCH-5 (#376) — versioned settings schema (source of truth for defaults,
 * validation, persistence key groups and schema migrations).
 *
 * `settings.ts` keeps the runtime singleton/accessors and re-exports the types/defaults
 * from here. `settingsMerge.ts` derives the preserve/login/omit key lists from
 * `SETTINGS_FIELD_SPECS` instead of maintaining parallel manual lists.
 */
import { DEFAULT_BKUP_FOLDER } from '@/ui/settings/settingsUxNames';

/** Bump when a persisted settings shape migration is added below. */
export const SETTINGS_SCHEMA_VERSION = 1;

export interface TaskDisplayModeSettings {
	link: 'show' | 'hide' | 'hover';
	id: boolean;
	tag: boolean;
}

export interface ITickTickSyncSettings {
	/** Version of the persisted settings schema (`SETTINGS_SCHEMA_VERSION`). */
	settingsSchemaVersion: number;

	baseURL: string;
	token?: string;
	// Optional stored credentials (plaintext in data.json, opt-in): when set, the plugin logs in at start
	// if there is no token or the token was rejected. Never required: login from settings still works.
	username?: string;
	password?: string;
	version?: string;

	automaticSynchronizationInterval: number;
	/**
	 * UX-SET-SYNC-MASTER-OFF: when false, automatic/reactive sync is off (startup, interval,
	 * open-note, file-modify, checkbox→TT). Explicit Synchronize still runs. Default true.
	 * Interval 0 only disables the timer — use this for a real kill switch.
	 */
	syncEnabled: boolean;
	/** When false (default), scheduled interval sync runs without the full-sync progress modal. */
	showSyncProgressOnScheduledSync: boolean;
	enableFullVaultSync: boolean;
	tagAndOr: number; // 1 == And ; 2 == Or
	SyncProject: string;
	SyncTag: string;
	// GTD scope: TickTick lists (name or id) that are pulled into the vault.
	// Empty = pull nothing (safe default, NOT "everything"). Replaces the single SyncProject
	// (migrated on load when this key is absent); SyncTag/SyncProject still narrow it further.
	// Per-list mirror stubs under TickTickTasksFilePath are created only when listStubFilesEnabled()
	// (off for newTasksFile hub and for Abyss/GTD: projectScheme + abyssTasksFormat + syncScopeFolders).
	syncedLists: string[];
	// Vault folders (prefix match, e.g. "00 Inbox/") that may push to TickTick. Empty = no folder
	// restriction. The tasks folder, the projects folder and newTasksFile are always in scope.
	syncScopeFolders: string[];
	defaultProjectId: string;
	defaultProjectName: string;
	TickTickTasksFilePath: string;
	keepProjectFolders: boolean;
	syncNotes: boolean;
	/**
	 * Opt-in: TickTick Notebook items (`kind: NOTE`) → markdown under `notebookFolder`.
	 * Default off. Not task-body `syncNotes` / NOTE-BODY.
	 */
	syncNotebook: boolean;
	/** Vault folder for Notebook MVP (TT→vault). */
	notebookFolder: string;
	noteDelimiter: string;
	// Abyss Tasks format: notes as `- > ` lines, comments as `- ` lines
	abyssTasksFormat: boolean;
	abyssIndent: 'tab' | 'spaces';
	/** Push `note/<file-slug>` and `proj/<moc-slug>` tags for TickTick filter views; stripped on pull. */
	syncNoteContextTags: boolean;
	/** Abyss `- stamp:` comments → TickTick Comments API (not `content` block). */
	syncAbyssCommentsViaApi: boolean;
	// ⏳ scheduled <-> TickTick startDate (when no 🛫)
	scheduledAsStartDate: boolean;
	tagMappings: { obsidian: string; ticktick: string }[];
	statusMappings: { char: string; tag: string }[];
	/**
	 * Abyss checkbox symbol → TickTick list (SoT for list when non-empty + abyssTasksFormat).
	 * Distinct from statusMappings (char → TT tag). When set, #gtd/* via tagListMappings
	 * does not drive list placement; stage tags are stripped on sync rewrite.
	 */
	statusListMappings: { char: string; list: string; listId?: string }[];
	projectMappings: { path: string; project: string }[];
	tagListMappings: { tag: string; list: string; listId?: string }[];
	/** GTD stage: Obsidian tag selects a TickTick list, or a TickTick tag for a filter view. */
	gtdStageVia: 'list' | 'tag';
	projectsListId?: string;
	syncMarkerTag: string;
	// If set: every TickTick list maps to this one file for NEW tasks; lists are
	// decided by tags, and list moves don't relocate lines between files.
	newTasksFile: string;
	// What to do when a task is deleted in TickTick: ask (modal) | cancel ([-] + detach)
	onTickTickDeletion: 'ask' | 'cancel';
	lastBackupDate: string; // YYYY-MM-DD of last startup backup
	projectSchemeEnabled: boolean;
	// Remove DB entries of files deleted from the vault without asking
	autoCleanupDatabase: boolean;
	projectsFolder: string;
	projectsListName: string;
	projectTaskTags: string[];
	// Optional vault path of a project note template, used when a project note is created from
	// TickTick. Templater blocks/prompts are skipped; title and id are filled. Empty = built-in template.
	projectTemplatePath: string;
	/** Abyss: flat TickTick tag name -> original Obsidian tag path (foo-bar -> foo/bar). */
	tagPathMap?: Record<string, string>;
	projectSnapshot: Record<string, { noteDone: boolean; ttDone: boolean; title?: string }>;
	/** 0 = not run; 1 = one-time project-as-tag migration completed. */
	projectAsTagMigrationVersion: number;
	fileLinksInTickTick: string;
	taskLinksInObsidian: string;
	bkupFolder: string;
	// Opt-in: stop injecting the "#ticktick" control tag as a real TickTick
	// tag. Historically the plugin force-added "ticktick" to every synced
	// task's TickTick tags; this lets users stop that behavior.
	stopInjectingTickTickTag: boolean;
	// Opt-in (only meaningful with stopInjectingTickTickTag): on a full task
	// reset, actively strip the legacy "ticktick" tag from existing TickTick
	// tasks so it gets cleaned up there too.
	stripTickTickTagOnReset: boolean;

	debugMode: boolean;
	/** Log every note write and update decision. Default off. Reload the plugin after turning it on. */
	debugWriteTrace: boolean;
	logLevel: string;
	/** Hold a sync's deletions when they exceed the count and percent, or when one side looks empty. */
	massDeleteGuardEnabled: boolean;
	/** Block when planned task deletions are more than this count AND more than the percent. */
	massDeleteTaskThreshold: number;
	massDeletePercentThreshold: number;
	/** How many planned deletions the guard dialog lists. The report lists all of them. */
	massDeletePreviewCount: number;
	/** Seconds after layout-ready and Obsidian Sync idle before the first sync. 0 skips the wait. */
	startupSyncDelaySeconds: number;
	journalRetentionDays: number;
	redoLogRetentionDays: number;
	deletedTaskRetentionDays: number;
	skipBackup?: boolean;

	//TODO look like one cache object
	inboxID: string;
	inboxName: string;
	checkPoint: number;

	vaultName: string;

	taskDisplay: {
		reading: TaskDisplayModeSettings;
		editing: TaskDisplayModeSettings;
	};

	devices: { deviceId: string; deviceLabel: string }[];

	// statistics: any;
}

export const DEFAULT_SETTINGS: ITickTickSyncSettings = {
	settingsSchemaVersion: SETTINGS_SCHEMA_VERSION,
	baseURL: 'ticktick.com',
	automaticSynchronizationInterval: 0, // 0 = no scheduled timer; open-note / startup still sync unless syncEnabled is false
	syncEnabled: true, // UX-SET-SYNC-MASTER-OFF: false = kill automatic/reactive paths; Synchronize still works
	showSyncProgressOnScheduledSync: false,
	enableFullVaultSync: false,
	tagAndOr: 1,
	debugMode: false,
	debugWriteTrace: false,
	logLevel: 'info',
	massDeleteGuardEnabled: true,
	massDeleteTaskThreshold: 10,
	massDeletePercentThreshold: 20,
	massDeletePreviewCount: 20,
	startupSyncDelaySeconds: 30,
	journalRetentionDays: 3,
	redoLogRetentionDays: 30,
	deletedTaskRetentionDays: 7,
	SyncProject: '',
	SyncTag: '',
	syncedLists: [], // safe default: nothing is pulled until lists are chosen
	syncScopeFolders: [],
	defaultProjectId: '',
	defaultProjectName: 'Inbox',
	TickTickTasksFilePath: '/',
	keepProjectFolders: false,
	syncNotes: true,
	syncNotebook: false,
	notebookFolder: 'TickTick Notebook',
	noteDelimiter: '-------------------------------------------------------------',
	abyssTasksFormat: false,
	abyssIndent: 'tab',
	syncNoteContextTags: true,
	syncAbyssCommentsViaApi: true,
	scheduledAsStartDate: false,
	tagMappings: [],
	statusMappings: [{ char: '/', tag: 'status/in-progress' }, { char: '-', tag: 'status/cancelled' }],
	statusListMappings: [],
	projectMappings: [],
	tagListMappings: [],
	gtdStageVia: 'list',
	syncMarkerTag: 'ticktick',
	newTasksFile: '',
	onTickTickDeletion: 'ask',
	lastBackupDate: '',
	projectSchemeEnabled: false,
	autoCleanupDatabase: false,
	projectsFolder: '10 Projects',
	projectsListName: 'Projects',
	projectTaskTags: ['project', 'obsidian'],
	projectTemplatePath: '',
	projectSnapshot: {},
	projectAsTagMigrationVersion: 0,
	// Fork defaults: no obsidian:// links in TickTick titles, no "ticktick" tag pushed to TickTick.
	fileLinksInTickTick: 'noLink',
	taskLinksInObsidian: 'taskLink',
	// Phase 3 #193 UX-SET-BKUP-DEFAULT: subfolder for new installs (existing data.json kept as-is).
	bkupFolder: DEFAULT_BKUP_FOLDER,
	stopInjectingTickTickTag: true,
	stripTickTickTagOnReset: false,

	inboxID: '',
	inboxName: 'Inbox',
	checkPoint: 0,
	skipBackup: false,

	vaultName: '',

	taskDisplay: {
		reading: {
			link: 'show',
			id: false,
			// Phase 3 #193 quiet reading: hide sync tag chrome in Reading mode for new installs.
			tag: false,
		},
		editing: {
			link: 'show',
			id: true,
			tag: true,
		},
	},

	devices: [],

	//statistics: {}
};

export type SettingsFieldKind = 'boolean' | 'number' | 'string' | 'array' | 'object' | 'unknown';
export type SettingsPersistenceRole = 'none' | 'gtd-array' | 'gtd-scalar' | 'login-session';

export interface SettingsFieldSpec {
	key: keyof ITickTickSyncSettings;
	kind: SettingsFieldKind;
	defaultValue: unknown;
	persistence: SettingsPersistenceRole;
}

function kindOf(value: unknown): SettingsFieldKind {
	if (Array.isArray(value)) return 'array';
	const t = typeof value;
	if (t === 'boolean' || t === 'number' || t === 'string') return t;
	if (value !== null && t === 'object') return 'object';
	return 'unknown';
}

/**
 * Persistence roles replace the manual GTD_ARRAY_KEYS / GTD_SCALAR_KEYS / LOGIN_SESSION_KEYS
 * lists that used to live in `settingsMerge.ts`.
 */
const PERSISTENCE_ROLES: Partial<Record<keyof ITickTickSyncSettings, SettingsPersistenceRole>> = {
	syncedLists: 'gtd-array',
	tagListMappings: 'gtd-array',
	syncScopeFolders: 'gtd-array',
	statusListMappings: 'gtd-array',
	TickTickTasksFilePath: 'gtd-scalar',
	projectsFolder: 'gtd-scalar',
	projectsListName: 'gtd-scalar',
	newTasksFile: 'gtd-scalar',
	projectTemplatePath: 'gtd-scalar',
	projectsListId: 'gtd-scalar',
	defaultProjectId: 'gtd-scalar',
	defaultProjectName: 'gtd-scalar',
	gtdStageVia: 'gtd-scalar',
	token: 'login-session',
	inboxID: 'login-session',
	inboxName: 'login-session',
	checkPoint: 'login-session',
	username: 'login-session',
	password: 'login-session',
	baseURL: 'login-session',
};

/** Optional fields present in the interface but omitted from DEFAULT_SETTINGS. */
const OPTIONAL_FIELD_SPECS: readonly SettingsFieldSpec[] = [
	{ key: 'token', kind: 'string', defaultValue: undefined, persistence: 'login-session' },
	{ key: 'username', kind: 'string', defaultValue: undefined, persistence: 'login-session' },
	{ key: 'password', kind: 'string', defaultValue: undefined, persistence: 'login-session' },
	{ key: 'version', kind: 'string', defaultValue: undefined, persistence: 'none' },
	{ key: 'projectsListId', kind: 'string', defaultValue: undefined, persistence: 'gtd-scalar' },
	{ key: 'tagPathMap', kind: 'object', defaultValue: undefined, persistence: 'none' },
];

/** One entry per settings key; complete by construction over DEFAULT_SETTINGS + optional fields. */
export const SETTINGS_FIELD_SPECS: readonly SettingsFieldSpec[] = [
	...(Object.keys(DEFAULT_SETTINGS) as (keyof ITickTickSyncSettings)[]).map(key => ({
		key,
		kind: kindOf(DEFAULT_SETTINGS[key]),
		defaultValue: DEFAULT_SETTINGS[key],
		persistence: PERSISTENCE_ROLES[key] ?? 'none' as SettingsPersistenceRole,
	})),
	...OPTIONAL_FIELD_SPECS,
];

const keysWithRole = (role: SettingsPersistenceRole): (keyof ITickTickSyncSettings)[] =>
	SETTINGS_FIELD_SPECS.filter(f => f.persistence === role).map(f => f.key);

/** GTD arrays that must not be replaced by empty in-memory defaults when disk still has data. */
export const GTD_ARRAY_KEYS: readonly (keyof ITickTickSyncSettings)[] = keysWithRole('gtd-array');

/** Scalars restored from disk when memory still equals DEFAULT (upgrade / early-save race). */
export const GTD_SCALAR_KEYS: readonly (keyof ITickTickSyncSettings)[] = keysWithRole('gtd-scalar');

/** Session / login fields that may be updated before loadSettings finishes. */
export const LOGIN_SESSION_KEYS: readonly (keyof ITickTickSyncSettings)[] = keysWithRole('login-session');

/** Legacy blobs dropped from persisted data.json. */
export const PERSIST_OMIT_KEYS = ['fileMetadata', 'TickTickTasksData', '__migratedDBData'] as const;

export interface SettingsValidationResult {
	values: Record<string, unknown>;
	issues: string[];
}

function matchesKind(value: unknown, kind: SettingsFieldKind): boolean {
	switch (kind) {
		case 'boolean':
			return typeof value === 'boolean';
		case 'number':
			return typeof value === 'number' && Number.isFinite(value);
		case 'string':
			return typeof value === 'string';
		case 'array':
			return Array.isArray(value);
		case 'object':
			return value !== null && typeof value === 'object' && !Array.isArray(value);
		case 'unknown':
			return true;
	}
}

/**
 * Type-check persisted settings against the schema defaults. Invalid values fall back
 * to the schema default and are reported in `issues`; unknown keys are preserved.
 */
export function validateSettingsData(data: Record<string, unknown>): SettingsValidationResult {
	const values: Record<string, unknown> = { ...data };
	const issues: string[] = [];
	for (const spec of SETTINGS_FIELD_SPECS) {
		const key = spec.key;
		if (!(key in values) || values[key] === undefined) continue;
		if (matchesKind(values[key], spec.kind)) continue;
		issues.push(`${key}: expected ${spec.kind}, got ${kindOf(values[key])}`);
		values[key] = spec.defaultValue;
	}
	return { values, issues };
}

type SettingsSchemaMigration = (data: Record<string, unknown>) => Record<string, unknown>;

/**
 * Ordered schema migrations. v1 only stamps `settingsSchemaVersion`; existing flags keep
 * their behavior (no user-visible change without a migration note).
 */
const SETTINGS_SCHEMA_MIGRATIONS: Record<number, SettingsSchemaMigration> = {
	1: data => ({ ...data, settingsSchemaVersion: 1 }),
};

/** Bring persisted data.json up to the current settings schema version. */
export function migrateSettingsSchema(data: Record<string, unknown>): Record<string, unknown> {
	if (!data || typeof data !== 'object') return data;
	const raw = data.settingsSchemaVersion;
	const from = typeof raw === 'number' && Number.isFinite(raw) ? Math.trunc(raw) : 0;
	if (from >= SETTINGS_SCHEMA_VERSION) return data;
	let out = { ...data };
	for (let version = Math.max(1, from + 1); version <= SETTINGS_SCHEMA_VERSION; version++) {
		const step = SETTINGS_SCHEMA_MIGRATIONS[version];
		if (step) out = step(out);
	}
	out.settingsSchemaVersion = SETTINGS_SCHEMA_VERSION;
	return out;
}

/** Schema snapshot for docs/tests: version, fields, and defaults. */
export function getSettingsSchema() {
	return {
		version: SETTINGS_SCHEMA_VERSION,
		fields: SETTINGS_FIELD_SPECS,
		defaults: DEFAULT_SETTINGS,
	};
}
