/**
 * Shared world for the split `synchronizationInner.*` integration suites.
 * Builds a fake TickTick API + fake-indexeddb + in-memory vault plugin host.
 * Documented in docs/SOURCE-TEST-INVENTORY.md.
 */
import { vi, type Mock } from 'vitest';
import { TFile } from 'obsidian';
import { db, initDB } from '@/db/dexie';
import { TickTickService } from '@/services';
import { VaultSyncCoordinator } from '@/services/VaultSyncCoordinator';
import { TaskModificationDetector } from '@/services/TaskModificationDetector';
import { TaskRepository } from '@/repositories/TaskRepository';
import { TaskParser } from '@/taskParser';
import { DEFAULT_SETTINGS, getSettings, updateSettings } from '@/settings';

export class MemFile extends TFile {
	path: string;
	name: string;
	basename: string;
	stat: { mtime: number; ctime: number; size: number };
	constructor(path: string, mtime = Date.now()) {
		super();
		this.path = path;
		this.name = path.split('/').pop() ?? path;
		this.basename = this.name.replace(/\.md$/, '');
		this.stat = { mtime, ctime: 0, size: 1 };
	}
}

export const TASK = 'abcdefabcdefabcdefabcdef';
const savedSettings = { ...getSettings() };

export interface World {
	service: TickTickService;
	api: {
		checkpoint: number;
		getUpdatedTasks: ReturnType<typeof vi.fn>;
		getTaskById: ReturnType<typeof vi.fn>;
		getTaskComments: ReturnType<typeof vi.fn>;
		addTaskComment: ReturnType<typeof vi.fn>;
		deleteTaskComment: ReturnType<typeof vi.fn>;
		updateTask: ReturnType<typeof vi.fn>;
		deleteTask: ReturnType<typeof vi.fn>;
	};
	writes: { path: string; tasks: { id?: string }[]; updating: boolean }[];
	files: Map<string, { file: MemFile; text: string }>;
	metadata: Record<string, { TickTickTasks: { taskId: string }[]; defaultProjectId?: string }>;
	plugin: {
		projectScheme: {
			noteForTask?: Mock<(task: { id?: string; tags?: string[]; parentId?: string }, byId?: ReadonlyMap<string, { tags?: string[]; parentId?: string }>) => string | undefined>;
			noteForParent?: (id?: string | null) => string | undefined;
		};
	};
}

export function putFile(world: World, path: string, text: string, mtime = Date.now()) {
	world.files.set(path, { file: new MemFile(path, mtime), text });
}

export async function makeWorld(opts?: { realDetector?: boolean }): Promise<World> {
	const files = new Map<string, { file: MemFile; text: string }>();
	const metadata: World['metadata'] = {};
	const writes: World['writes'] = [];
	const api = {
		checkpoint: 10,
		getUpdatedTasks: vi.fn(async () => {
			api.checkpoint = 50;
			return { update: [] as unknown[], delete: [] as unknown[] };
		}),
		getTaskById: vi.fn(async (id: string) => ({
			id, projectId: 'proj-1', title: 'same title', content: '', desc: '', status: 0, tags: [], items: [],
		})),
		getTaskComments: vi.fn(async () => [] as { id: string; title: string }[]),
		addTaskComment: vi.fn(async (_p: string, _t: string, body: string) => ({ id: 'c-new', title: body })),
		deleteTaskComment: vi.fn(async () => true),
		updateTask: vi.fn(async (task: { id: string }) => ({ ...task, modifiedTime: '2026-10-19T12:00:00.000+0000' })),
		deleteTask: vi.fn(async () => true),
		moveTaskProject: vi.fn(async () => true),
		getAllTasks: vi.fn(async () => ({ update: [] })),
		plugin: undefined as unknown,
	};

	const plugin = {
		syncRunning: false,
		syncActivity: {
			beginFull: () => undefined,
			setFullStep: () => undefined,
			endFull: () => undefined,
			runInline: async (_label: string, fn: () => Promise<unknown>) => fn(),
		},
		applyExternalSettings: async () => undefined,
		checkSettingsMigration: async () => undefined,
		saveSettings: async () => undefined,
		taskCache: { fill: async () => undefined, clear: () => undefined },
		tickTickRestAPI: api,
		redo: undefined,
		projectScheme: {
			enabled: () => false,
			isParentTask: () => false,
			isParentId: () => false,
			ensurePushContext: async () => undefined,
			run: async () => undefined,
			noteForParent: () => undefined,
		},
		dateMan: {
			parseDates: () => ({}),
			stripDatesFromLine: (s: string) => s,
			formatDateToISO: () => '2026-10-19T00:00:00.000+0000',
			addDatesToLine: (s: string) => s,
			areDatesChanged: () => false,
			addDateHolderToTask: () => undefined,
		},
		fileTaskQueries: { getDefaultProjectIdForFilepath: async () => 'proj-1' },
		taskRepository: new TaskRepository(),
		syncMeta: {
			getSyncMeta: async () => db.meta.get('sync'),
			updateSyncMeta: async (partial) => db.meta.update('sync', partial),
		},
		fileMetadataService: {
			getAllFileMetadata: async () => metadata,
			checkForDuplicates: async () => ({ duplicates: {}, taskIds: {} }),
			deleteFileMetadata: vi.fn(),
			clearTaskFile: vi.fn(),
			getFilepathForTask: async (id: string) => {
				const row = await db.tasks.where('taskId').equals(id).first();
				return row?.file || '';
			},
			getDeletionItems: async () => [],
		},
		fileOperation: {
			isMarkdownFile: (name: string) => name.endsWith('.md'),
			readFileContent: async (file: { path: string }) => files.get(file.path)?.text ?? '',
			checkForDuplicates: async () => ({ duplicates: {} }),
			synchronizeToVault: vi.fn(async (path: string, tasks: { id?: string }[], updating: boolean) => {
				writes.push({ path, tasks, updating });
				return true;
			}),
			deleteTasksFromSpecificFile: vi.fn(async () => []),
		},
		taskDeletionHandler: { processSyncRemovedTasks: vi.fn(async () => undefined), checkFileForDeletedTasks: vi.fn() },
		folderSyncService: undefined,
		tagService: { saveTags: async () => undefined, loadFromDb: async () => undefined },
	} as unknown as ConstructorParameters<typeof TickTickService>[0];
	api.plugin = plugin;

	const app = {
		metadataCache: { getFileCache: () => ({ listItems: [] }) },
		vault: {
			getMarkdownFiles: () => [...files.values()].map(f => f.file),
			getAbstractFileByPath: (p: string) => files.get(p)?.file,
			read: async (f: { path: string }) => files.get(f.path)?.text ?? '',
			cachedRead: async (f: { path: string }) => files.get(f.path)?.text ?? '',
			process: async (f: { path: string }, fn: (d: string) => string) => {
				const row = files.get(f.path);
				if (row) row.text = fn(row.text);
			},
			modify: async (f: { path: string }, text: string) => {
				const row = files.get(f.path);
				if (row) row.text = text;
			},
			adapter: { read: async () => { throw new Error('no abyss preset'); } },
		},
		workspace: { getActiveFile: () => null },
	};
	(plugin as { app: unknown }).app = app;
	const parser = new TaskParser(app as never, plugin as never);
	(plugin as { taskParser: TaskParser }).taskParser = parser;
	parser.plugin = plugin as never;

	const world: World = { service: undefined as never, api, writes, files, metadata, plugin: plugin as unknown as World['plugin'] };
	(plugin as { vaultSyncCoordinator: VaultSyncCoordinator }).vaultSyncCoordinator =
		new VaultSyncCoordinator(app as never, plugin as never);
	if (opts?.realDetector) {
		(plugin as { taskModificationDetector: TaskModificationDetector }).taskModificationDetector =
			new TaskModificationDetector(app as never, plugin as never);
	} else {
		(plugin as { taskModificationDetector: { checkFileForModifications: ReturnType<typeof vi.fn>; checkFileForNewTasks: ReturnType<typeof vi.fn> } }).taskModificationDetector = {
			checkFileForModifications: vi.fn(async () => undefined),
			checkFileForNewTasks: vi.fn(async () => undefined),
		};
	}
	const service = new TickTickService(plugin as never);
	(plugin as { service: TickTickService }).service = service;
	world.service = service;
	return world;
}

export function vaultWriteCount(world: World): { count: () => number } {
	let n = 0;
	const vault = (world.service.plugin as { app: { vault: { process: (...a: unknown[]) => Promise<unknown>; modify: (...a: unknown[]) => Promise<unknown> } } }).app.vault;
	const process = vault.process.bind(vault);
	const modify = vault.modify.bind(vault);
	vault.process = async (...args: unknown[]) => { n++; return process(...args); };
	vault.modify = async (...args: unknown[]) => { n++; return modify(...args); };
	return { count: () => n };
}

export async function setupSyncInnerSuite(): Promise<void> {
	updateSettings({
		...DEFAULT_SETTINGS,
		vaultName: 'vitest-sync-inner',
		token: 'test-token',
		checkPoint: 10,
		syncedLists: ['proj-1'],
		syncScopeFolders: ['notes/'],
		syncNotes: true,
		abyssTasksFormat: true,
		syncAbyssCommentsViaApi: true,
		syncNoteContextTags: false,
		defaultProjectId: 'proj-1',
		inboxID: 'proj-1',
		onTickTickDeletion: 'cancel',
		autoCleanupDatabase: true,
		fileLinksInTickTick: 'noLink',
		stopInjectingTickTickTag: true,
		tagMappings: [],
		tagListMappings: [],
		devices: [],
	}, { persist: false });
	await initDB();
}

export function restoreSyncInnerSuite(): void {
	updateSettings(savedSettings, { persist: false });
}

export async function resetSyncInnerDb(): Promise<void> {
	await db.tasks.clear();
	await db.taskCommentMaps.clear();
	await db.files.clear();
	await db.projects.clear();
	await db.journal.clear();
	await db.projects.put({
		id: 'proj-1',
		project: { id: 'proj-1', name: 'TTS-Inbox', modifiedTime: '2020-01-01T00:00:00.000+0000' } as never,
	});
	await db.meta.update('sync', { lastFullSync: 1000, lastDeltaSync: 1000 });
	updateSettings({ checkPoint: 10 }, { persist: false });
}
