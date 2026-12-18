import { TFile, TFolder, type App, type Editor } from 'obsidian';
import type { HarnessClock } from './clock';

export class MemFile extends TFile {
	path: string;
	name: string;
	basename: string;
	extension: string;
	stat: { mtime: number; ctime: number; size: number };

	constructor(path: string, mtime: number) {
		super();
		this.path = path;
		this.name = path.split('/').pop() ?? path;
		this.basename = this.name.replace(/\.[^.]+$/, '');
		this.extension = this.name.includes('.') ? this.name.split('.').pop() ?? '' : '';
		this.stat = { mtime, ctime: mtime, size: 1 };
	}
}

export class MemFolder extends TFolder {
	path: string;
	name: string;

	constructor(path: string) {
		super();
		this.path = path;
		this.name = path.split('/').pop() ?? path;
	}
}

export interface VaultWriteRecord {
	path: string;
	kind: 'modify' | 'process' | 'create' | 'delete';
	before: string;
	after: string;
	mtime: number;
}

/** A user edit that happened outside the plugin (test setup / during sync). */
export interface VaultUserEditRecord {
	path: string;
	before: string;
	after: string;
	mtime: number;
}

export interface VaultFileSeedOptions {
	/** Default project id stored in the files table (set by SyncWorld). */
	projectId?: string;
	mtime?: number;
}

/**
 * In-memory Obsidian vault: markdown files with stats, metadata cache,
 * workspace, adapter and write/edit ledgers. Plugin writes go through
 * `modify`/`process`/`create` and are recorded in `writes`; test-side user
 * edits use `writeUser`/`editUser` and are recorded in `userEdits`.
 */
export class FakeVault {
	readonly files = new Map<string, { file: MemFile; text: string }>();
	readonly folders = new Set<string>();
	readonly writes: VaultWriteRecord[] = [];
	readonly userEdits: VaultUserEditRecord[] = [];
	/** path -> raw adapter data (e.g. `.obsidian/plugins/.../data.json`). */
	readonly adapterFiles = new Map<string, string>();
	private writeFaults: Array<{ kind: 'process' | 'modify' | 'create' | '*'; remaining: number; error: Error; when?: (path: string) => boolean }> = [];
	activeFile: MemFile | null = null;
	activeEditor: unknown = null;
	editors = new Map<string, Editor>();

	constructor(private readonly clock: HarnessClock) {}

	getName(): string {
		return 'HarnessVault';
	}

	/** Seed or replace a note without recording a plugin write. */
	seedFile(path: string, text: string, opts?: { mtime?: number }): MemFile {
		const existing = this.files.get(path);
		const mtime = opts?.mtime ?? existing?.file.stat.mtime ?? this.clock.now();
		if (existing) {
			existing.text = text;
			existing.file.stat.mtime = mtime;
			existing.file.stat.size = text.length;
			return existing.file;
		}
		const file = new MemFile(path, mtime);
		file.stat.size = text.length;
		this.files.set(path, { file, text });
		return file;
	}

	/** External (user) edit: bumps the clock, updates mtime and records the edit. */
	writeUser(path: string, text: string): MemFile {
		const before = this.files.get(path)?.text ?? '';
		const mtime = this.clock.tick();
		const file = this.seedFile(path, text, { mtime });
		this.userEdits.push({ path, before, after: text, mtime });
		return file;
	}

	removeUser(path: string): void {
		const before = this.files.get(path)?.text;
		if (before === undefined) return;
		this.files.delete(path);
		this.userEdits.push({ path, before, after: '', mtime: this.clock.tick() });
	}

	text(path: string): string | undefined {
		return this.files.get(path)?.text;
	}

	filesContaining(needle: string): string[] {
		return [...this.files.entries()]
			.filter(([, row]) => row.text.includes(needle))
			.map(([path]) => path);
	}

	allText(): string {
		return [...this.files.values()].map(row => row.text).join('\n');
	}

	pluginWritesSince(index = 0): VaultWriteRecord[] {
		return this.writes.slice(index);
	}

	// --- Obsidian vault API -------------------------------------------------

	private getFileLike(path: string): MemFile | MemFolder | undefined {
		const normalized = path.replace(/^\/+/, '');
		const file = this.files.get(normalized);
		if (file) return file.file;
		if (this.folders.has(normalized)) return new MemFolder(normalized);
		// Folder lookup by prefix keeps FileOperation.getOrCreateDefaultFile happy.
		for (const folder of this.folders) {
			if (folder === normalized) return new MemFolder(folder);
		}
		return undefined;
	}

	getAbstractFileByPath(path: string): MemFile | MemFolder | undefined {
		return this.getFileLike(path);
	}

	getMarkdownFiles(): MemFile[] {
		return [...this.files.values()].map(row => row.file);
	}

	getFiles(): MemFile[] {
		return this.getMarkdownFiles();
	}

	failNextWrite(opts?: { kind?: 'process' | 'modify' | 'create'; times?: number; error?: Error; when?: (path: string) => boolean }): void {
		this.writeFaults.push({
			kind: opts?.kind ?? '*',
			remaining: opts?.times ?? 1,
			error: opts?.error ?? new Error('simulated vault write failure'),
			when: opts?.when,
		});
	}

	clearWriteFaults(): void {
		this.writeFaults.length = 0;
	}

	private takeWriteFault(kind: 'process' | 'modify' | 'create', path: string): void {
		const idx = this.writeFaults.findIndex(rule =>
			(rule.kind === '*' || rule.kind === kind) && rule.remaining > 0 && (!rule.when || rule.when(path)),
		);
		if (idx < 0) return;
		const rule = this.writeFaults[idx]!;
		rule.remaining -= 1;
		if (rule.remaining <= 0) this.writeFaults.splice(idx, 1);
		throw rule.error;
	}

	async read(file: { path: string }): Promise<string> {
		return this.files.get(file.path)?.text ?? '';
	}

	async cachedRead(file: { path: string }): Promise<string> {
		return this.read(file);
	}

	async modify(file: { path: string }, text: string): Promise<void> {
		this.takeWriteFault('modify', file.path);
		const row = this.files.get(file.path);
		if (!row) return;
		const before = row.text;
		const mtime = this.clock.tick();
		row.text = text;
		row.file.stat.mtime = mtime;
		row.file.stat.size = text.length;
		this.writes.push({ path: file.path, kind: 'modify', before, after: text, mtime });
	}

	async process(file: { path: string }, fn: (data: string) => string): Promise<string> {
		this.takeWriteFault('process', file.path);
		const row = this.files.get(file.path);
		if (!row) return '';
		const before = row.text;
		const next = fn(before);
		if (next !== before) {
			const mtime = this.clock.tick();
			row.text = next;
			row.file.stat.mtime = mtime;
			row.file.stat.size = next.length;
			this.writes.push({ path: file.path, kind: 'process', before, after: next, mtime });
		}
		return next;
	}

	async create(path: string, data: string): Promise<MemFile> {
		const normalized = path.replace(/^\/+/, '');
		this.takeWriteFault('create', normalized);
		if (this.files.has(normalized)) throw new Error('File already exists: ' + path);
		const mtime = this.clock.tick();
		const file = this.seedFile(normalized, data, { mtime });
		this.writes.push({ path: normalized, kind: 'create', before: '', after: data, mtime });
		return file;
	}

	async createFolder(path: string): Promise<void> {
		const normalized = path.replace(/^\/+/, '').replace(/\/+$/, '');
		if (!normalized) return;
		const parts = normalized.split('/');
		for (let i = 1; i <= parts.length; i++) {
			this.folders.add(parts.slice(0, i).join('/'));
		}
	}

	async delete(file: { path: string }): Promise<void> {
		const row = this.files.get(file.path);
		if (!row) return;
		this.files.delete(file.path);
		this.writes.push({ path: file.path, kind: 'delete', before: row.text, after: '', mtime: this.clock.tick() });
	}

	adapter = {
		exists: async (path: string): Promise<boolean> => {
			const normalized = path.replace(/^\/+/, '');
			return this.files.has(normalized) || this.folders.has(normalized) || this.adapterFiles.has(normalized);
		},
		mkdir: async (path: string): Promise<void> => {
			await this.createFolder(path);
		},
		append: async (path: string, data: string): Promise<void> => {
			const normalized = path.replace(/^\/+/, '');
			const prev = this.adapterFiles.get(normalized) ?? '';
			this.adapterFiles.set(normalized, prev + data);
		},
		read: async (path: string): Promise<string> => {
			const normalized = path.replace(/^\/+/, '');
			const stored = this.adapterFiles.get(normalized);
			if (stored !== undefined) return stored;
			const file = this.files.get(normalized);
			if (file) return file.text;
			throw new Error(`ENOENT: ${path}`);
		},
	};

	metadataCache = {
		initialized: true,
		getFileCache: (_file: unknown) => ({ listItems: [], frontmatter: undefined, tags: [] }),
		getFirstLinkpathDest: (_link: string, _source: string) => null,
		getTags: () => ({} as Record<string, number>),
	};

	workspace = {
		layoutReady: true,
		activeEditor: null as unknown,
		getActiveFile: () => this.activeFile,
		getActiveViewOfType: (_type: unknown) => null,
		getLeavesOfType: (_type: string) => [] as unknown[],
		iterateAllLeaves: (cb: (leaf: { view?: unknown }) => void) => {
			for (const [path, editor] of this.editors) {
				const file = this.files.get(path)?.file;
				if (file) cb({ view: { file, editor } });
			}
		},
		getLeaf: (_newPane?: unknown) => ({
			openFile: async (file: { path?: string }) => {
				if (file?.path && this.files.has(file.path)) this.activeFile = this.files.get(file.path)!.file;
			},
		}),
	};
}

/**
 * Wire a FakeVault into the minimal Obsidian `App` shape used by sync code.
 * Methods are bound arrows so destructured calls keep `this`.
 */
export function makeFakeApp(vault: FakeVault): App {
	return {
		vault: {
			getName: () => vault.getName(),
			getMarkdownFiles: () => vault.getMarkdownFiles(),
			getFiles: () => vault.getFiles(),
			getAbstractFileByPath: (path: string) => vault.getAbstractFileByPath(path),
			read: (file: { path: string }) => vault.read(file),
			cachedRead: (file: { path: string }) => vault.cachedRead(file),
			modify: (file: { path: string }, text: string) => vault.modify(file, text),
			process: (file: { path: string }, fn: (data: string) => string) => vault.process(file, fn),
			create: (path: string, data: string) => vault.create(path, data),
			createFolder: (path: string) => vault.createFolder(path),
			delete: (file: { path: string }) => vault.delete(file),
			adapter: vault.adapter,
		},
		metadataCache: vault.metadataCache,
		workspace: vault.workspace,
		fileManager: {
			processFrontMatter: async (
				file: { path: string },
				fn: (frontmatter: Record<string, unknown>) => void,
			) => {
				const text = vault.text(file.path) ?? '';
				const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
				const frontmatter: Record<string, unknown> = {};
				if (match) {
					for (const line of match[1].split('\n')) {
						const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
						if (kv) frontmatter[kv[1]] = kv[2];
					}
				}
				fn(frontmatter);
			},
		},
	} as unknown as App;
}
