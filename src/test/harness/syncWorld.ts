import 'fake-indexeddb/auto';
import { db, initDB } from '@/db/dexie';
import { TickTickService } from '@/services';
import { VaultSyncCoordinator } from '@/services/VaultSyncCoordinator';
import { TaskModificationDetector } from '@/services/TaskModificationDetector';
import { TaskDeletionHandler } from '@/services/TaskDeletionHandler';
import { TaskOperationsService } from '@/services/TaskOperationsService';
import { ProjectSchemeService } from '@/services/ProjectSchemeService';
import { TagService } from '@/services/TagService';
import { TaskRepository } from '@/repositories/TaskRepository';
import { FileTaskQueries } from '@/repositories/FileTaskQueries';
import { FileMetadataService } from '@/repositories/FileMetadataService';
import { TaskCache } from '@/repositories/TaskCache';
import { SyncMetaRepository } from '@/repositories/SyncMetaRepository';
import { TaskParser } from '@/taskParser';
import { DateMan } from '@/dateMan';
import { FileOperation } from '@/fileOperation';
import { DEFAULT_SETTINGS, getSettings, setSettings, updateSettings, type ITickTickSyncSettings } from '@/settings';
import { upsertFile } from '@/db/files';
import { doTheSortMambo } from '@/sync/vault-pull/taskSort';
import { clearPluginWrites } from '@/utils/editedSince';
import { clearEditorActivity } from '@/services/editorActivity';
import { resetSyncPerfForTests } from '@/sync/perf';
import { clearGuardRun } from '@/sync/massDeleteGuard';
import { clearLocalLwwWins } from '@/sync/localLwwWin';
import { clearPreMergeNoteBase } from '@/sync/preMergeNoteBase';
import { clearPendingMarkerTaskIds } from '@/sync/vault-io';
import { clearPendingDeletions } from '@/modals/TaskDeletionModal';
import { HarnessClock, HARNESS_EPOCH_MS } from './clock';
import { FakeVault, makeFakeApp } from './fakeVault';
import { FakeTickTickServer, type FakeTaskSeed } from './fakeTickTick';
import type { ITask } from '@/api/types/Task';
import type { IProject } from '@/api/types/Project';

export interface SyncWorldOptions {
	/** Partial overrides merged over the harness default settings. */
	settings?: Partial<ITickTickSyncSettings>;
	/** Logical clock start (ms). Default HARNESS_EPOCH_MS. */
	startMs?: number;
	/** Seed a non-default project id/name (default `proj-1`). */
	project?: { id: string; name: string };
}

export interface SyncResult {
	ok: boolean;
	error?: string;
}

const DEFAULT_PROJECT = { id: 'proj-1', name: 'TTS-Inbox' };

const HARNESS_SETTINGS: Partial<ITickTickSyncSettings> = {
	vaultName: 'vitest-sync-harness',
	token: 'test-token',
	checkPoint: 0,
	syncedLists: [DEFAULT_PROJECT.id],
	syncScopeFolders: ['notes/'],
	syncNotes: true,
	abyssTasksFormat: true,
	syncAbyssCommentsViaApi: true,
	syncNoteContextTags: false,
	defaultProjectId: DEFAULT_PROJECT.id,
	defaultProjectName: DEFAULT_PROJECT.name,
	inboxID: DEFAULT_PROJECT.id,
	inboxName: 'Inbox',
	onTickTickDeletion: 'cancel',
	autoCleanupDatabase: true,
	fileLinksInTickTick: 'noLink',
	taskLinksInObsidian: 'noLink',
	stopInjectingTickTickTag: true,
	tagMappings: [],
	tagListMappings: [],
	statusListMappings: [],
	devices: [],
	projectSchemeEnabled: false,
};

/**
 * Remove FileOperation's 1-second "allow vault to settle" sleep. The real
 * `synchronizeToFile` path stays in use so writes, hashes, afterWrite jobs and
 * comment reconciliation are the production ones.
 */
function disableSettleSleep(fo: FileOperation): FileOperation {
	const inner = fo as unknown as {
		synchronizeToFile(taskFile: string, tasks: ITask[], updating: boolean): Promise<boolean>;
	};
	fo.synchronizeToVault = async (taskFile: string, tasks: ITask[], bUpdating: boolean): Promise<boolean> => {
		if (!tasks || tasks.length === 0) return false;
		return inner.synchronizeToFile.call(fo, taskFile, doTheSortMambo(tasks), bUpdating);
	};
	return fo;
}

function resetGlobalHarnessState(): void {
	clearPluginWrites();
	clearEditorActivity();
	clearPendingMarkerTaskIds();
	clearPreMergeNoteBase();
	clearLocalLwwWins();
	resetSyncPerfForTests();
	clearGuardRun();
	clearPendingDeletions();
}

export interface SyncWorld {
	clock: HarnessClock;
	vault: FakeVault;
	tt: FakeTickTickServer;
	app: ReturnType<typeof makeFakeApp>;
	plugin: Record<string, unknown>;
	service: TickTickService;
	previousSettings: ITickTickSyncSettings;
	project: { id: string; name: string };

	/** Run one synchronization pass against the in-memory world. */
	sync(opts?: { fullSync?: boolean; trigger?: 'manual' | 'scheduled' | 'startup' }): Promise<SyncResult>;

	/** Seed a vault note (file + files-table row). No plugin write recorded. */
	addNote(path: string, text: string, opts?: { projectId?: string }): Promise<void>;
	/** External edit of an existing note (bumps mtime, no plugin write). */
	editNote(path: string, text: string): void;
	removeNote(path: string): void;
	/** Register a project in both TickTick and Dexie. */
	addProject(input: { id: string; name: string } & Partial<IProject>): Promise<IProject>;
	/** Seed a TickTick task without touching Dexie/vault. */
	seedTask(input: FakeTaskSeed): ITask;

	/** All `%%[ticktick_id:: <id>]%%` markers in the vault with file/line info. */
	vaultMarkers(): Array<{ id: string; path: string; line: number; text: string }>;
	/** Occurrences of a task marker in the vault. */
	markerCount(taskId: string): number;
	/** Vault lines matching the marker id. */
	vaultLinesFor(taskId: string): string[];
	/** Live non-deleted Dexie rows. */
	liveRows(): Promise<Array<{ taskId: string; file: string; deleted?: boolean }>>;
	/** Structural invariants; rejects with a readable message when violated. */
	assertInvariants(): Promise<void>;

	/** Restore settings, globals and fake timers. */
	dispose(): Promise<void>;
}

export async function createSyncWorld(opts: SyncWorldOptions = {}): Promise<SyncWorld> {
	const previousSettings = { ...getSettings() };
	const clock = new HarnessClock(opts.startMs ?? HARNESS_EPOCH_MS);
	const vault = new FakeVault(clock);
	const tt = new FakeTickTickServer(clock);
	const project = opts.project ?? { ...DEFAULT_PROJECT };

	resetGlobalHarnessState();
	updateSettings({
		...DEFAULT_SETTINGS,
		...HARNESS_SETTINGS,
		syncedLists: [project.id],
		defaultProjectId: project.id,
		defaultProjectName: project.name,
		inboxID: project.id,
		...opts.settings,
	}, { persist: false });

	await initDB();
	await Promise.all([
		db.tasks.clear(),
		db.taskCommentMaps.clear(),
		db.files.clear(),
		db.projects.clear(),
		db.projectGroups.clear(),
		db.tags.clear(),
		db.journal.clear(),
		db.mappings.clear(),
	]);
	const existingMeta = await db.meta.get('sync');
	if (existingMeta) {
		await db.meta.put({
			...existingMeta,
			key: 'sync',
			lastFullSync: 0,
			lastDeltaSync: 0,
			lastVaultPushWallMs: 0,
			pluginWriteMtimes: {},
			devices: [],
		});
	} else {
		await db.meta.put({
			key: 'sync',
			lastFullSync: 0,
			lastDeltaSync: 0,
			lastVaultPushWallMs: 0,
			pluginWriteMtimes: {},
			deviceId: 'harness-device',
			deviceLabel: 'Harness',
			devices: [],
			schemaVersion: 6,
		});
	}
	// Re-apply checkpoint after initDB/meta setup (initDB may merge migrations).
	updateSettings({ checkPoint: 0 }, { persist: false });

	const app = makeFakeApp(vault);

	const plugin: Record<string, unknown> = {
		app,
		manifest: { id: 'tickticksync-abyss', name: 'TickTick Sync Abyss', version: 'test' },
		syncRunning: false,
		settingsReady: true,
		lastLines: new Map<string, number>(),
		syncActivity: {
			beginFull: () => undefined,
			setFullStep: () => undefined,
			endFull: () => undefined,
			runInline: async (_label: string, fn: () => Promise<unknown>) => fn(),
		},
		applyExternalSettings: async () => undefined,
		checkSettingsMigration: async () => undefined,
		saveSettings: async () => undefined,
		loadData: async () => null,
		taskCache: new TaskCache(),
		tickTickRestAPI: tt,
		redo: undefined,
		taskParser: undefined,
		dateMan: new DateMan(),
		tagService: new TagService(),
		taskRepository: new TaskRepository(),
		fileMetadataService: new FileMetadataService(),
		fileTaskQueries: new FileTaskQueries(),
		syncMeta: new SyncMetaRepository(),
	};
	plugin.settings = getSettings();
	// Harness tasks carry the Abyss source tag. Pre-register the source tags so
	// the first push does not emit a one-off CreateTags bookkeeping mutation.
	const tagService = plugin.tagService as TagService;
	await tagService.addTag('obsidian', 'obsidian', null);
	await tagService.addTag('ticktick', 'ticktick', null);

	const parser = new TaskParser(app as never, plugin as never);
	plugin.taskParser = parser;
	const projectScheme = new ProjectSchemeService(app as never, plugin as never);
	plugin.projectScheme = projectScheme;
	const fileOperation = disableSettleSleep(new FileOperation(app as never, plugin as never));
	plugin.fileOperation = fileOperation;
	const taskModificationDetector = new TaskModificationDetector(app as never, plugin as never);
	plugin.taskModificationDetector = taskModificationDetector;
	const vaultSyncCoordinator = new VaultSyncCoordinator(app as never, plugin as never);
	plugin.vaultSyncCoordinator = vaultSyncCoordinator;
	const taskDeletionHandler = new TaskDeletionHandler(app as never, plugin as never);
	plugin.taskDeletionHandler = taskDeletionHandler;
	const taskOperationsService = new TaskOperationsService(app as never, plugin as never);
	plugin.taskOperationsService = taskOperationsService;

	const service = new TickTickService(plugin as never);
	plugin.service = service;
	tt.plugin = plugin;

	async function addProject(input: { id: string; name: string } & Partial<IProject>): Promise<IProject> {
		const seeded = tt.seedProject(input);
		await db.projects.put({ id: seeded.id, project: seeded });
		return seeded;
	}
	const seededProject = await addProject(project);

	const world: SyncWorld = {
		clock,
		vault,
		tt,
		app,
		plugin,
		service,
		previousSettings,
		project: { ...project },

		async sync(opts2) {
			return service.synchronizationInner(opts2?.fullSync ?? false, opts2?.trigger ?? 'manual');
		},

		async addNote(path, text, opts2) {
			vault.seedFile(path, text);
			await upsertFile(path, opts2?.projectId ?? project.id);
		},

		editNote(path, text) {
			if (!vault.files.has(path)) throw new Error(`Note not found: ${path}`);
			vault.writeUser(path, text);
		},

		removeNote(path) {
			vault.removeUser(path);
		},

		addProject,

		seedTask(input) {
			return tt.seedTask({ projectId: project.id, ...input });
		},

		vaultMarkers() {
			const re = /%%\[ticktick_id::\s*([a-zA-Z0-9]+)\]%%/g;
			const out: Array<{ id: string; path: string; line: number; text: string }> = [];
			for (const [path, row] of vault.files) {
				const lines = row.text.split('\n');
				for (let line = 0; line < lines.length; line++) {
					re.lastIndex = 0;
					let match: RegExpExecArray | null;
					while ((match = re.exec(lines[line]))) {
						out.push({ id: match[1]!, path, line, text: lines[line] });
					}
				}
			}
			return out;
		},

		markerCount(taskId) {
			return world.vaultMarkers().filter(marker => marker.id === taskId).length;
		},

		vaultLinesFor(taskId) {
			return world.vaultMarkers().filter(marker => marker.id === taskId).map(marker => marker.text);
		},

		async liveRows() {
			const rows = await db.tasks.toArray();
			return rows
				.filter(row => !row.deleted)
				.map(row => ({ taskId: row.taskId, file: row.file, deleted: row.deleted }));
		},

		async assertInvariants() {
			const markers = world.vaultMarkers();
			const counts = new Map<string, number>();
			for (const marker of markers) counts.set(marker.id, (counts.get(marker.id) ?? 0) + 1);
			const duplicateMarkers = [...counts.entries()].filter(([, count]) => count > 1);
			if (duplicateMarkers.length) {
				throw new Error(`invariant violation: duplicate vault task marker(s): ${duplicateMarkers.map(([id, n]) => `${id} ×${n}`).join(', ')}`);
			}
			if (markers.some(marker => !marker.path.endsWith('.md'))) {
				throw new Error('invariant violation: task marker outside markdown file');
			}
			const rows = await db.tasks.toArray();
			const rowCounts = new Map<string, number>();
			for (const row of rows) {
				if (!row.taskId) continue;
				rowCounts.set(row.taskId, (rowCounts.get(row.taskId) ?? 0) + 1);
			}
			const duplicateRows = [...rowCounts.entries()].filter(([, count]) => count > 1);
			if (duplicateRows.length) {
				throw new Error(`invariant violation: duplicate Dexie task row(s): ${duplicateRows.map(([id, n]) => `${id} ×${n}`).join(', ')}`);
			}
		},

		async dispose() {
			clearPendingDeletions();
			resetGlobalHarnessState();
			clearGuardRun();
			setSettings({ ...previousSettings });
			clock.dispose();
		},
	};

	return world;
}


