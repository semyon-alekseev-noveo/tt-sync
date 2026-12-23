import type { ITask } from '@/api/types/Task';
import type { ITaskComment } from '@/api/types/TaskComment';
import type { IProject } from '@/api/types/Project';
import type { HarnessClock } from './clock';
import { toTickTickTime } from './clock';

export class FakeTickTickError extends Error {
	status: number;
	statusCode: number;
	operation?: string;

	constructor(status: number, message?: string, operation?: string) {
		super(message ?? `TickTick API error ${status}`);
		this.name = 'FakeTickTickError';
		this.status = status;
		this.statusCode = status;
		this.operation = operation;
	}
}

export interface FakeCall {
	method: string;
	args: unknown[];
	/** 1-based call index for this method (retries and failures count). */
	callNumber: number;
	at: number;
}

export interface FakeMutation {
	method: string;
	taskId?: string;
	at: number;
	details?: unknown;
}

export interface FakeFaultRule {
	method: string;
	remaining: number;
	error: Error;
	when?: (call: FakeCall) => boolean;
}

export interface FakeFaultOptions {
	status?: number;
	message?: string;
	error?: Error;
	times?: number;
	when?: (call: FakeCall) => boolean;
}

export interface FakeTaskSeed extends Partial<ITask> {
	title?: string;
}

function clone<T>(value: T): T {
	return structuredClone(value);
}

function normalizeProjectTime(input: unknown): string {
	if (typeof input === 'string' && input) return input;
	return toTickTickTime(Date.UTC(2026, 0, 1));
}

export function makeFakeProject(input: { id: string; name: string } & Partial<IProject>): IProject {
	return {
		id: input.id,
		name: input.name,
		isOwner: true,
		color: '',
		inAll: true,
		sortOrder: 0,
		sortType: '',
		userCount: 1,
		etag: input.etag ?? 'etag-project',
		modifiedTime: normalizeProjectTime(input.modifiedTime),
		closed: 0,
		muted: false,
		transferred: 0,
		groupId: '',
		viewMode: 'list',
		notificationOptions: null,
		teamId: '',
		permission: null,
		kind: 'TASK',
		timeline: null,
		...input,
	};
}

/**
 * Stateful in-memory TickTick provider + `TickTickRestAPI`-shaped facade.
 *
 * - Delta cursor: every mutation advances a logical server clock; `getUpdatedTasks(since)`
 *   returns rows/deletes newer than `since` and advances `checkpoint` to the server clock.
 *   `since === 0` behaves as the active-task snapshot (completed/abandoned excluded, no deletes).
 * - No network. Deterministic ids/timestamps from the shared HarnessClock.
 * - Failure/latency hooks: `failNext`, `failOnCall`, and `hook` (e.g. external edit mid-sync).
 * - Ledgers: `calls` records every method call (including failed ones); `mutations` only
 *   successful server-side writes.
 */
export class FakeTickTickServer {
	readonly tasks = new Map<string, ITask>();
	readonly comments = new Map<string, ITaskComment[]>();
	readonly projects = new Map<string, IProject>();
	readonly calls: FakeCall[] = [];
	readonly mutations: FakeMutation[] = [];

	/** Mirrors `TickTickRestAPI.checkpoint`: advanced only after a readable delta (or set manually). */
	checkpoint = 0;
	/** Set by SyncWorld so callers that read `tickTickRestAPI.plugin.saveSettings()` work. */
	plugin: unknown;

	private modifiedMs = new Map<string, number>();
	private deletionEvents: Array<{ id: string; at: number }> = [];
	private etagSeq = 0;
	private taskIdSeq = 0;
	private commentIdSeq = 0;
	private callCounts = new Map<string, number>();
	private faults: FakeFaultRule[] = [];
	private hooks: Array<{ method: string; fn: (call: FakeCall) => void | Promise<void> }> = [];

	constructor(private readonly clock: HarnessClock) {}

	// --- Test-side state helpers -------------------------------------------

	seedProject(input: { id: string; name: string } & Partial<IProject>): IProject {
		const project = makeFakeProject(input);
		this.projects.set(project.id, project);
		return clone(project);
	}

	seedTask(input: FakeTaskSeed): ITask {
		const id = input.id ?? this.nextTaskId();
		const at = input.modifiedTime ? new Date(input.modifiedTime).getTime() : this.clock.tick();
		const ms = Number.isFinite(at) ? at : this.clock.now();
		const task: ITask = {
			id,
			projectId: input.projectId ?? 'proj-1',
			childIds: input.childIds ?? [],
			parentId: input.parentId ?? '',
			sortOrder: input.sortOrder ?? 0,
			title: input.title ?? 'task',
			desc: input.desc ?? '',
			content: input.content ?? '',
			startDate: input.startDate ?? '',
			dueDate: input.dueDate ?? '',
			timeZone: input.timeZone,
			isFloating: input.isFloating,
			isAllDay: input.isAllDay ?? false,
			reminder: input.reminder ?? '',
			reminders: input.reminders ?? [],
			repeatFirstDate: input.repeatFirstDate,
			repeatFlag: input.repeatFlag ?? '',
			exDate: input.exDate,
			completedTime: input.completedTime,
			completedUserId: input.completedUserId,
			repeatTaskId: input.repeatTaskId,
			priority: input.priority ?? 0,
			status: input.status ?? 0,
			items: input.items ?? [],
			progress: input.progress ?? 0,
			modifiedTime: input.modifiedTime ?? toTickTickTime(ms),
			etag: input.etag ?? this.nextEtag(),
			commentCount: input.commentCount ?? (this.comments.get(id)?.length ?? 0),
			deleted: input.deleted ?? 0,
			createdTime: input.createdTime ?? toTickTickTime(ms),
			creator: input.creator,
			repeatFrom: input.repeatFrom,
			focusSummaries: input.focusSummaries,
			columnId: input.columnId,
			kind: input.kind,
			assignee: input.assignee,
			isDirty: input.isDirty,
			local: input.local,
			remindTime: input.remindTime,
			tags: input.tags ?? [],
			dateHolder: input.dateHolder ?? ({} as never),
			lineHash: input.lineHash ?? '',
			clearReminders: input.clearReminders,
		};
		this.tasks.set(id, task);
		this.modifiedMs.set(id, ms);
		return clone(task);
	}

	/** Apply a remote (TickTick app-side) edit without touching the API ledger. */
	remoteUpdateTask(id: string, patch: Partial<ITask>): ITask {
		const task = this.tasks.get(id);
		if (!task) throw new Error(`FakeTickTick: task not found: ${id}`);
		Object.assign(task, clone(patch));
		this.touch(task);
		return clone(task);
	}

	/**
	 * Tag-only REST/API edit that does not bump `modifiedTime` (BUG-TAG-API-ONLY-REVERT #357):
	 * tags and etag change, the logical delta clock and modifiedTime stay put.
	 */
	remoteTagOnlyEdit(id: string, tags: string[]): ITask {
		const task = this.tasks.get(id);
		if (!task) throw new Error(`FakeTickTick: task not found: ${id}`);
		task.tags = clone(tags);
		task.etag = this.nextEtag();
		return clone(task);
	}

	/** Mark a task completed remotely (TT app-side). */
	remoteCompleteTask(id: string, completedTime?: string): ITask {
		const task = this.tasks.get(id);
		if (!task) throw new Error(`FakeTickTick: task not found: ${id}`);
		const at = this.clock.tick();
		task.status = 2;
		task.completedTime = completedTime ?? toTickTickTime(at);
		task.modifiedTime = toTickTickTime(at);
		task.etag = this.nextEtag();
		this.modifiedMs.set(id, at);
		return clone(task);
	}

	/** Mark a task open remotely (reopen in TT app). */
	remoteReopenTask(id: string): ITask {
		const task = this.tasks.get(id);
		if (!task) throw new Error(`FakeTickTick: task not found: ${id}`);
		task.status = 0;
		task.completedTime = undefined;
		this.touch(task);
		return clone(task);
	}

	/** Delete a task remotely (TT app-side) and record a delta deletion event. */
	remoteDeleteTask(id: string): void {
		const task = this.tasks.get(id);
		if (task && !task.deleted) task.deleted = 1;
		const at = this.clock.tick();
		this.deletionEvents.push({ id, at });
	}

	remoteDeleteComment(taskId: string, commentId: string): void {
		const list = this.comments.get(taskId) ?? [];
		const idx = list.findIndex(item => item.id === commentId);
		if (idx >= 0) list.splice(idx, 1);
		this.comments.set(taskId, list);
		const task = this.tasks.get(taskId);
		if (task) {
			task.commentCount = list.length;
			this.touch(task);
		}
	}

	seedComment(taskId: string, title: string, opts?: { id?: string; createdTime?: string }): ITaskComment {
		const at = this.clock.tick();
		const comment: ITaskComment = {
			id: opts?.id ?? this.nextCommentId(),
			title,
			createdTime: opts?.createdTime ?? toTickTickTime(at),
			modifiedTime: toTickTickTime(at),
		};
		const list = this.comments.get(taskId) ?? [];
		list.push(comment);
		this.comments.set(taskId, list);
		const task = this.tasks.get(taskId);
		if (task) {
			task.commentCount = list.length;
			this.touch(task);
		}
		return clone(comment);
	}

	activeTasks(): ITask[] {
		return [...this.tasks.values()]
			.filter(task => !task.deleted && task.status !== 2 && task.status !== -1)
			.map(clone);
	}

	task(id: string): ITask | undefined {
		const stored = this.tasks.get(id);
		return stored ? clone(stored) : undefined;
	}

	commentsFor(taskId: string): ITaskComment[] {
		return clone(this.comments.get(taskId) ?? []);
	}

	isDeleted(id: string): boolean {
		const task = this.tasks.get(id);
		return !task || task.deleted === 1;
	}

	mutationCount(): number {
		return this.mutations.length;
	}

	writeCalls(): FakeCall[] {
		return this.calls.filter(call => WRITE_METHODS.has(call.method));
	}

	callsFor(method: string): FakeCall[] {
		return this.calls.filter(call => call.method === method);
	}

	clearLedgers(): void {
		this.calls.length = 0;
		this.mutations.length = 0;
	}

	resetFaults(): void {
		this.faults.length = 0;
	}

	// --- Fault injection / hooks -------------------------------------------

	failNext(method: string, opts: FakeFaultOptions = {}): void {
		const error = opts.error ?? new FakeTickTickError(opts.status ?? 500, opts.message, method);
		this.faults.push({
			method,
			remaining: opts.times ?? 1,
			error,
			when: opts.when,
		});
	}

	failOnCall(method: string, callNumber: number, opts: FakeFaultOptions = {}): void {
		this.failNext(method, {
			...opts,
			times: 1,
			when: (call) => call.callNumber === callNumber,
		});
	}

	/** Fail the n-th call to `method` from now (1 = the next call). */
	failOnNextCall(method: string, n: number, opts: FakeFaultOptions = {}): void {
		const base = this.callCounts.get(method) ?? 0;
		this.failNext(method, {
			...opts,
			times: 1,
			when: (call) => call.callNumber === base + n,
		});
	}

	/** Run `fn` before a matching call executes. Returns an unsubscribe function. */
	hook(method: string, fn: (call: FakeCall) => void | Promise<void>): () => void {
		const entry = { method, fn };
		this.hooks.push(entry);
		return () => {
			const idx = this.hooks.indexOf(entry);
			if (idx >= 0) this.hooks.splice(idx, 1);
		};
	}

	// --- Fake TickTickRestAPI facade ---------------------------------------

	async getUpdatedTasks(since: number): Promise<{ update: ITask[]; delete: string[] }> {
		await this.enter('getUpdatedTasks', [since]);
		const snapshot = since <= 0;
		const updates = [...this.tasks.values()]
			.filter(task => {
				if (task.deleted) return false;
				if (snapshot) return task.status !== 2 && task.status !== -1;
				return (this.modifiedMs.get(task.id) ?? 0) > since;
			})
			.map(clone);
		const deletes = snapshot
			? []
			: this.deletionEvents.filter(event => event.at > since).map(event => event.id);
		this.checkpoint = this.clock.now();
		return { update: updates, delete: deletes };
	}

	async getTaskById(taskId: string, _projectId?: string): Promise<ITask | null> {
		await this.enter('getTaskById', [taskId, _projectId]);
		const task = this.tasks.get(taskId);
		if (!task || task.deleted) return null;
		return clone(task);
	}

	async updateTask(taskToUpdate: ITask): Promise<ITask> {
		await this.enter('updateTask', [taskToUpdate]);
		const incoming = clone(taskToUpdate);
		const existing = this.tasks.get(incoming.id);
		const next: ITask = {
			...existing,
			...incoming,
			id: incoming.id,
			projectId: incoming.projectId || existing?.projectId || 'proj-1',
			deleted: 0,
			commentCount: existing?.commentCount ?? this.comments.get(incoming.id)?.length ?? incoming.commentCount ?? 0,
		} as ITask;
		this.tasks.set(next.id, next);
		this.touch(next);
		this.mutations.push({ method: 'updateTask', taskId: next.id, at: this.clock.now(), details: { title: next.title, status: next.status } });
		return {
			...clone(next),
			dateHolder: taskToUpdate.dateHolder,
			lineHash: taskToUpdate.lineHash,
		};
	}

	async createTask(taskToAdd: ITask): Promise<ITask> {
		await this.enter('createTask', [taskToAdd]);
		const id = taskToAdd.id || this.nextTaskId();
		const incoming = clone(taskToAdd);
		const next: ITask = {
			id,
			projectId: incoming.projectId || 'proj-1',
			childIds: incoming.childIds ?? [],
			parentId: incoming.parentId ?? '',
			sortOrder: incoming.sortOrder ?? 0,
			title: incoming.title ?? '',
			desc: incoming.desc ?? '',
			content: incoming.content ?? '',
			startDate: incoming.startDate ?? '',
			dueDate: incoming.dueDate ?? '',
			isAllDay: incoming.isAllDay ?? false,
			reminder: incoming.reminder ?? '',
			reminders: incoming.reminders ?? [],
			repeatFlag: incoming.repeatFlag ?? '',
			priority: incoming.priority ?? 0,
			status: incoming.status ?? 0,
			items: incoming.items ?? [],
			progress: incoming.progress ?? 0,
			commentCount: 0,
			deleted: 0,
			tags: incoming.tags ?? [],
			modifiedTime: '',
			etag: '',
			createdTime: toTickTickTime(this.clock.now()),
			dateHolder: incoming.dateHolder,
			lineHash: incoming.lineHash,
		} as ITask;
		this.tasks.set(id, next);
		this.modifiedMs.set(id, this.clock.now());
		this.touch(next);
		this.mutations.push({ method: 'createTask', taskId: id, at: this.clock.now(), details: { title: next.title } });
		return clone(next);
	}

	async deleteTask(taskId: string, _projectId?: string): Promise<boolean> {
		await this.enter('deleteTask', [taskId, _projectId]);
		const task = this.tasks.get(taskId);
		const at = this.clock.tick();
		if (task && !task.deleted) {
			task.deleted = 1;
			this.deletionEvents.push({ id: taskId, at });
		}
		this.mutations.push({ method: 'deleteTask', taskId, at });
		return true;
	}

	async moveTaskProject(task: ITask, _fromProject: string, toProject: string): Promise<boolean> {
		await this.enter('moveTaskProject', [task, _fromProject, toProject]);
		const existing = this.tasks.get(task.id) ?? this.seedTask({ ...task, id: task.id });
		existing.projectId = toProject;
		this.touch(existing);
		this.mutations.push({ method: 'moveTaskProject', taskId: task.id, at: this.clock.now(), details: { toProject } });
		return true;
	}

	async moveTaskParent(taskId: string, oldParentId: string, newParentId: string, projectId: string): Promise<void> {
		await this.enter('moveTaskParent', [taskId, oldParentId, newParentId, projectId]);
		const task = this.tasks.get(taskId);
		if (task) {
			task.parentId = newParentId ?? '';
			this.touch(task);
		}
		this.mutations.push({ method: 'moveTaskParent', taskId, at: this.clock.now(), details: { oldParentId, newParentId, projectId } });
	}

	async CloseTask(taskId: string, _projectId?: string): Promise<boolean> {
		await this.enter('CloseTask', [taskId, _projectId]);
		const task = this.tasks.get(taskId);
		if (task) {
			task.status = 2;
			task.completedTime = toTickTickTime(this.clock.now());
			this.touch(task);
		}
		this.mutations.push({ method: 'CloseTask', taskId, at: this.clock.now() });
		return true;
	}

	async OpenTask(taskId: string, _projectId?: string): Promise<boolean> {
		await this.enter('OpenTask', [taskId, _projectId]);
		const task = this.tasks.get(taskId);
		if (task) {
			task.status = 0;
			task.completedTime = undefined;
			this.touch(task);
		}
		this.mutations.push({ method: 'OpenTask', taskId, at: this.clock.now() });
		return true;
	}

	async getTaskComments(projectId: string, taskId: string): Promise<ITaskComment[] | null> {
		try {
			await this.enter('getTaskComments', [projectId, taskId]);
		} catch {
			// TicktickRestAPI.getTaskComments fail-open: unknown remote → null (no delete decisions).
			return null;
		}
		return clone(this.comments.get(taskId) ?? []);
	}

	async addTaskComment(projectId: string, taskId: string, title: string): Promise<ITaskComment | null> {
		try {
			await this.enter('addTaskComment', [projectId, taskId, title]);
		} catch {
			return null;
		}
		return this.seedComment(taskId, title);
	}

	async updateTaskComment(projectId: string, taskId: string, commentId: string, title: string): Promise<ITaskComment | null> {
		try {
			await this.enter('updateTaskComment', [projectId, taskId, commentId, title]);
		} catch {
			return null;
		}
		const list = this.comments.get(taskId) ?? [];
		const comment = list.find(item => item.id === commentId);
		if (!comment) return null;
		comment.title = title;
		comment.modifiedTime = toTickTickTime(this.clock.tick());
		const task = this.tasks.get(taskId);
		if (task) this.touch(task);
		this.mutations.push({ method: 'updateTaskComment', taskId, at: this.clock.now(), details: { commentId } });
		return clone(comment);
	}

	async deleteTaskComment(projectId: string, taskId: string, commentId: string): Promise<boolean> {
		try {
			await this.enter('deleteTaskComment', [projectId, taskId, commentId]);
		} catch {
			return false;
		}
		const list = this.comments.get(taskId) ?? [];
		const idx = list.findIndex(item => item.id === commentId);
		if (idx >= 0) list.splice(idx, 1);
		this.comments.set(taskId, list);
		const task = this.tasks.get(taskId);
		if (task) {
			task.commentCount = list.length;
			this.touch(task);
		}
		this.mutations.push({ method: 'deleteTaskComment', taskId, at: this.clock.now(), details: { commentId } });
		return true;
	}

	async getAllTasks(): Promise<ITask[]> {
		await this.enter('getAllTasks', []);
		return this.activeTasks();
	}

	async GetTags(): Promise<unknown[]> {
		await this.enter('GetTags', []);
		return [];
	}

	async CreateTags(tags: { label: string; name: string; parent: string | null }[]): Promise<boolean> {
		await this.enter('CreateTags', [tags]);
		this.mutations.push({ method: 'CreateTags', at: this.clock.now(), details: { tags } });
		return true;
	}

	async GetAllProjects(): Promise<IProject[]> {
		await this.enter('GetAllProjects', []);
		return [...this.projects.values()].map(clone);
	}

	async getAllResources(): Promise<null> {
		await this.enter('getAllResources', []);
		return null;
	}

	async exportData(): Promise<string> {
		await this.enter('exportData', []);
		return '';
	}

	async updateProject(project: IProject): Promise<boolean> {
		await this.enter('updateProject', [project]);
		this.projects.set(project.id, clone(project));
		this.mutations.push({ method: 'updateProject', at: this.clock.now(), details: { id: project.id } });
		return true;
	}

	// --- internals ----------------------------------------------------------

	private async enter(method: string, args: unknown[]): Promise<FakeCall> {
		const callNumber = (this.callCounts.get(method) ?? 0) + 1;
		this.callCounts.set(method, callNumber);
		const call: FakeCall = { method, args, callNumber, at: this.clock.now() };
		this.calls.push(call);
		for (const hook of [...this.hooks]) {
			if (hook.method === '*' || hook.method === method) await hook.fn(call);
		}
		const ruleIndex = this.faults.findIndex(rule =>
			rule.method === method && rule.remaining > 0 && (!rule.when || rule.when(call)),
		);
		if (ruleIndex >= 0) {
			const rule = this.faults[ruleIndex]!;
			rule.remaining -= 1;
			if (rule.remaining <= 0) this.faults.splice(ruleIndex, 1);
			throw rule.error;
		}
		return call;
	}

	private nextTaskId(): string {
		this.taskIdSeq += 1;
		return `face${this.taskIdSeq.toString(16).padStart(20, '0')}`.slice(0, 24);
	}

	private nextCommentId(): string {
		this.commentIdSeq += 1;
		return `c0de${this.commentIdSeq.toString(16).padStart(20, '0')}`.slice(0, 24);
	}

	private nextEtag(): string {
		this.etagSeq += 1;
		return `etag-${this.etagSeq}`;
	}

	private touch(task: ITask): void {
		const at = this.clock.tick();
		task.modifiedTime = toTickTickTime(at);
		task.etag = this.nextEtag();
		this.modifiedMs.set(task.id, at);
	}
}

const WRITE_METHODS = new Set([
	'updateTask',
	'createTask',
	'deleteTask',
	'moveTaskProject',
	'moveTaskParent',
	'CloseTask',
	'OpenTask',
	'addTaskComment',
	'updateTaskComment',
	'deleteTaskComment',
	'updateProject',
]);
