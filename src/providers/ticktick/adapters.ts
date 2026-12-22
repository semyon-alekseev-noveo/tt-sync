/**
 * ARCH-7 (#373) — TickTick capability adapters.
 *
 * Each adapter maps the raw web-session `Tick` methods to one capability
 * interface from `@/providers/ports`. The facade (`TickTickRestAPI`) keeps
 * Obsidian-specific notifications, date holders and settings persistence.
 */
import type { Tick } from '@/api';
import type { IBatch } from '@/api/types/Batch';
import type { ITask } from '@/api/types/Task';
import type { ITaskComment } from '@/api/types/TaskComment';
import type { ITag } from '@/api/types/Tag';
import type { IProject, ISections } from '@/api/types/Project';
import type { IProjectGroup } from '@/api/types/ProjectGroup';
import type {
	CommentProvider,
	ProjectProvider,
	ProviderError,
	SessionProvider,
	TaskDelta,
	TaskProvider,
	TickTickClient,
} from '@/providers/ports';

/** Raw client shape accepted from `Tick` or a test mock. */
export type RawTick = Partial<Tick> & {
	checkpoint?: number;
	lastError?: unknown;
	inboxProperties?: { id: string; sortOrder: number };
	inboxId?: string;
	cookies?: string[];
	cookieHeader?: string;
	apiUrl?: string;
	token?: string;
};

export class TickTickSessionAdapter implements SessionProvider {
	constructor(private readonly raw: RawTick) {}

	get token(): string { return this.raw.token ?? ''; }
	get inboxId(): string { return this.raw.inboxId ?? this.raw.inboxProperties?.id ?? ''; }
	get inboxProperties(): { id: string; sortOrder: number } {
		return this.raw.inboxProperties ?? { id: this.inboxId, sortOrder: 0 };
	}
	set inboxProperties(value: { id: string; sortOrder: number }) {
		this.raw.inboxProperties = value;
	}
	get cookies(): string[] { return this.raw.cookies ?? []; }
	get cookieHeader(): string { return this.raw.cookieHeader ?? ''; }
	get apiUrl(): string | undefined { return this.raw.apiUrl; }
	get lastError(): ProviderError | undefined { return this.raw.lastError as ProviderError | undefined; }
	get checkpoint(): number { return this.raw.checkpoint ?? 0; }
	set checkpoint(value: number) { this.raw.checkpoint = value; }

	async login(): Promise<{ inboxId: string; token: string } | null> {
		return (await this.raw.login?.()) ?? null;
	}
	async getUserStatus(): Promise<{ token: string; inboxId: string; userID: string } | null> {
		return (await this.raw.getUserStatus?.()) ?? null;
	}
	async getUserSettings(): Promise<Record<string, unknown>[] | null> {
		return (await this.raw.getUserSettings?.()) ?? null;
	}
	async getInboxProperties(): Promise<boolean> {
		return (await this.raw.getInboxProperties?.()) ?? false;
	}
}

export class TickTickTaskAdapter implements TaskProvider {
	constructor(
		private readonly raw: RawTick,
		private readonly hooks: { loadTaskById?: (id: string) => Promise<ITask | null | undefined> } = {},
	) {}

	get lastError(): ProviderError | undefined { return this.raw.lastError as ProviderError | undefined; }
	get checkpoint(): number { return this.raw.checkpoint ?? 0; }
	set checkpoint(value: number) { this.raw.checkpoint = value; }

	async getUpdatedTasks(since: number): Promise<TaskDelta> {
		if (!this.raw.getUpdatedTasks) throw new Error('TaskProvider: getUpdatedTasks is unavailable');
		return this.raw.getUpdatedTasks(since);
	}
	async getAllResources(): Promise<IBatch | null> {
		return (await this.raw.getAllResources?.()) ?? null;
	}
	/** BUG-CHECK-CACHE-CHECKPOINT: full dump must use checkpoint 0 and not move sync cursor. */
	async getAllTasks(): Promise<unknown> {
		return this.raw.getTaskDetails?.(0, false);
	}
	async getTasks(): Promise<ITask[]> {
		return (await this.raw.getTasks?.()) ?? [];
	}
	async createTask(task: ITask): Promise<ITask | null> {
		const response = await this.raw.addTask?.(task);
		if (!response || Array.isArray(response)) return null;
		return response as ITask;
	}
	async updateTask(task: ITask): Promise<ITask | null> {
		const response = await this.raw.updateTask?.(task);
		return (response ?? null) as ITask | null;
	}
	async deleteTask(taskId: string, projectId: string): Promise<unknown> {
		return this.raw.deleteTask?.(taskId, projectId);
	}
	async getTaskById(taskId: string, projectId?: string): Promise<ITask | null> {
		return (await this.raw.getTask?.(taskId, projectId)) ?? null;
	}
	async getTaskDueById(taskId: string): Promise<string | null> {
		const task = await this.raw.getTask?.(taskId, null);
		return task?.dueDate ?? null;
	}
	async getAllCompletedItems(): Promise<ITask[]> {
		return (await this.raw.getAllCompletedItems?.()) ?? [];
	}
	async modifyTaskStatus(taskId: string, projectId: string, status: number): Promise<boolean> {
		const task = await this.raw.getTask?.(taskId, projectId);
		if (!task) return false;
		task.status = status;
		const result = await this.raw.updateTask?.(task);
		return Boolean(result);
	}
	async setSortOrders(items: { id: string; projectId: string; sortOrder: number }[]): Promise<unknown> {
		return this.raw.setSortOrders?.(items);
	}
	async batchUpdate(payload: { add?: unknown[]; update?: unknown[]; delete?: unknown[] }): Promise<unknown> {
		return this.raw.batchUpdate?.(payload);
	}
	async exportData(): Promise<string> {
		const result = await this.raw.exportData?.();
		return typeof result === 'string' ? result : '';
	}
	async moveTaskProject(task: ITask, fromProject: string, toProject: string): Promise<boolean> {
		const result = await this.raw.projectMove?.(task.id, fromProject, toProject);
		if (!result) return false;
		task.projectId = toProject;
		await this.raw.updateTask?.(task);
		return true;
	}
	async moveTaskParent(taskId: string, oldParentId: string, newParentId: string, projectId: string): Promise<void> {
		if (oldParentId) {
			const task = await this.hooks.loadTaskById?.(oldParentId);
			if (task?.childIds && task.childIds.length > 0) {
				task.childIds = task.childIds.filter(id => id !== taskId);
			}
			if (task) await this.raw.updateTask?.(task);
		}
		await this.raw.parentMove?.(taskId, newParentId, projectId);
	}
}

export class TickTickProjectAdapter implements ProjectProvider {
	constructor(private readonly raw: RawTick) {}

	get lastError(): ProviderError | undefined { return this.raw.lastError as ProviderError | undefined; }

	async getProjects(): Promise<IProject[]> {
		return (await this.raw.getProjects?.()) ?? [];
	}
	async getProjectGroups(): Promise<IProjectGroup[]> {
		return (await this.raw.getProjectGroups?.()) ?? [];
	}
	async getProjectSections(projectId: string): Promise<ISections[]> {
		return (await this.raw.getProjectSections?.(projectId)) ?? [];
	}
	async updateProject(project: IProject): Promise<unknown> {
		return this.raw.updateProject?.(project);
	}
	async getTags(): Promise<ITag[]> {
		return (await this.raw.getTags?.()) ?? [];
	}
	async createTags(tags: { label: string; name: string; parent: string | null }[]): Promise<boolean> {
		const result = await this.raw.createTags?.(tags);
		return result !== null && result !== undefined;
	}
}

export class TickTickCommentAdapter implements CommentProvider {
	constructor(private readonly raw: RawTick) {}

	async getTaskComments(projectId: string, taskId: string): Promise<ITaskComment[] | null> {
		return (await this.raw.getTaskComments?.(projectId, taskId)) ?? null;
	}
	async addTaskComment(projectId: string, taskId: string, title: string): Promise<ITaskComment | null> {
		return (await this.raw.addTaskComment?.(projectId, taskId, title)) ?? null;
	}
	async updateTaskComment(projectId: string, taskId: string, commentId: string, title: string): Promise<ITaskComment | null> {
		return (await this.raw.updateTaskComment?.(projectId, taskId, commentId, title)) ?? null;
	}
	async deleteTaskComment(projectId: string, taskId: string, commentId: string): Promise<boolean> {
		return (await this.raw.deleteTaskComment?.(projectId, taskId, commentId)) ?? false;
	}
}

export interface TickTickProviders {
	session: TickTickSessionAdapter;
	tasks: TickTickTaskAdapter;
	projects: TickTickProjectAdapter;
	comments: TickTickCommentAdapter;
	client: TickTickClient;
}

export function createTickTickProviders(
	raw: RawTick,
	hooks: { loadTaskById?: (id: string) => Promise<ITask | null | undefined> } = {},
): TickTickProviders {
	const session = new TickTickSessionAdapter(raw);
	const tasks = new TickTickTaskAdapter(raw, hooks);
	const projects = new TickTickProjectAdapter(raw);
	const comments = new TickTickCommentAdapter(raw);
	const client: TickTickClient = {
		get token() { return session.token; },
		get inboxId() { return session.inboxId; },
		get inboxProperties() { return session.inboxProperties; },
		set inboxProperties(value) { session.inboxProperties = value; },
		get cookies() { return session.cookies; },
		get cookieHeader() { return session.cookieHeader; },
		get apiUrl() { return session.apiUrl; },
		get lastError() { return tasks.lastError; },
		get checkpoint() { return tasks.checkpoint; },
		set checkpoint(value) { tasks.checkpoint = value; },
		login: () => session.login(),
		getUserStatus: () => session.getUserStatus(),
		getUserSettings: () => session.getUserSettings(),
		getInboxProperties: () => session.getInboxProperties(),
		getUpdatedTasks: (since) => tasks.getUpdatedTasks(since),
		getAllResources: () => tasks.getAllResources(),
		getAllTasks: () => tasks.getAllTasks(),
		getTasks: () => tasks.getTasks(),
		createTask: (task) => tasks.createTask(task),
		updateTask: (task) => tasks.updateTask(task),
		deleteTask: (taskId, projectId) => tasks.deleteTask(taskId, projectId),
		getTaskById: (taskId, projectId) => tasks.getTaskById(taskId, projectId),
		getTaskDueById: (taskId) => tasks.getTaskDueById(taskId),
		getAllCompletedItems: () => tasks.getAllCompletedItems(),
		modifyTaskStatus: (taskId, projectId, status) => tasks.modifyTaskStatus(taskId, projectId, status),
		setSortOrders: (items) => tasks.setSortOrders(items),
		batchUpdate: (payload) => tasks.batchUpdate(payload),
		exportData: () => tasks.exportData(),
		moveTaskProject: (task, fromProject, toProject) => tasks.moveTaskProject(task, fromProject, toProject),
		moveTaskParent: (taskId, oldParentId, newParentId, projectId) => tasks.moveTaskParent(taskId, oldParentId, newParentId, projectId),
		getProjects: () => projects.getProjects(),
		getProjectGroups: () => projects.getProjectGroups(),
		getProjectSections: (projectId) => projects.getProjectSections(projectId),
		updateProject: (project) => projects.updateProject(project),
		getTags: () => projects.getTags(),
		createTags: (tags) => projects.createTags(tags),
		getTaskComments: (projectId, taskId) => comments.getTaskComments(projectId, taskId),
		addTaskComment: (projectId, taskId, title) => comments.addTaskComment(projectId, taskId, title),
		updateTaskComment: (projectId, taskId, commentId, title) => comments.updateTaskComment(projectId, taskId, commentId, title),
		deleteTaskComment: (projectId, taskId, commentId) => comments.deleteTaskComment(projectId, taskId, commentId),
	};
	return { session, tasks, projects, comments, client };
}
