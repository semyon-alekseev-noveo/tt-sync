/**
 * ARCH-7 (#373) — capability ports for a task provider.
 *
 * Services and sync code depend on these narrow interfaces (or the
 * `TickTickRestAPI` facade), never on the monolithic `Tick` web client.
 */
import type { IBatch } from '@/api/types/Batch';
import type { ITask } from '@/api/types/Task';
import type { ITaskComment } from '@/api/types/TaskComment';
import type { ITag } from '@/api/types/Tag';
import type { IProject, ISections } from '@/api/types/Project';
import type { IProjectGroup } from '@/api/types/ProjectGroup';

export interface ProviderError {
	operation?: string;
	statusCode?: number;
	errorMessage?: unknown;
}

export interface TaskDelta {
	update: ITask[];
	delete: string[];
}

export interface SessionProvider {
	readonly token: string;
	readonly inboxId: string;
	inboxProperties: { id: string; sortOrder: number };
	readonly cookies: string[];
	readonly cookieHeader: string;
	readonly apiUrl?: string;
	readonly lastError?: ProviderError;
	checkpoint: number;
	login(): Promise<{ inboxId: string; token: string } | null>;
	getUserStatus(): Promise<{ token: string; inboxId: string; userID: string } | null>;
	getUserSettings(): Promise<Record<string, unknown>[] | null>;
	getInboxProperties(): Promise<boolean>;
}

export interface TaskProvider {
	readonly lastError?: ProviderError;
	checkpoint: number;
	getUpdatedTasks(since: number): Promise<TaskDelta>;
	getAllResources(): Promise<IBatch | null>;
	/** Full dump (batch/check/0); TickTick's `getTaskDetails` returns `syncTaskBean`. */
	getAllTasks(): Promise<unknown>;
	getTasks(): Promise<ITask[]>;
	createTask(task: ITask): Promise<ITask | null>;
	updateTask(task: ITask): Promise<ITask | null>;
	deleteTask(taskId: string, projectId: string): Promise<unknown>;
	getTaskById(taskId: string, projectId?: string): Promise<ITask | null>;
	getTaskDueById(taskId: string): Promise<string | null>;
	getAllCompletedItems(): Promise<ITask[]>;
	modifyTaskStatus(taskId: string, projectId: string, status: number): Promise<boolean>;
	setSortOrders(items: { id: string; projectId: string; sortOrder: number }[]): Promise<unknown>;
	batchUpdate(payload: { add?: unknown[]; update?: unknown[]; delete?: unknown[] }): Promise<unknown>;
	exportData(): Promise<string>;
	moveTaskProject(task: ITask, fromProject: string, toProject: string): Promise<boolean>;
	moveTaskParent(taskId: string, oldParentId: string, newParentId: string, projectId: string): Promise<void>;
}

export interface ProjectProvider {
	readonly lastError?: ProviderError;
	getProjects(): Promise<IProject[]>;
	getProjectGroups(): Promise<IProjectGroup[]>;
	getProjectSections(projectId: string): Promise<ISections[]>;
	updateProject(project: IProject): Promise<unknown>;
	getTags(): Promise<ITag[]>;
	createTags(tags: { label: string; name: string; parent: string | null }[]): Promise<boolean>;
}

export interface CommentProvider {
	getTaskComments(projectId: string, taskId: string): Promise<ITaskComment[] | null>;
	addTaskComment(projectId: string, taskId: string, title: string): Promise<ITaskComment | null>;
	updateTaskComment(projectId: string, taskId: string, commentId: string, title: string): Promise<ITaskComment | null>;
	deleteTaskComment(projectId: string, taskId: string, commentId: string): Promise<boolean>;
}

/** Composite view kept for UI/login call sites and the thin facade. */
export interface TickTickClient extends SessionProvider, TaskProvider, ProjectProvider, CommentProvider {}

/** Narrow surface used by `TickTickService` (login/projects/tags/sort). */
export interface ServiceApi {
	readonly lastError?: ProviderError;
	checkpoint: number;
	login(): Promise<{ inboxId: string; token: string } | null>;
	getProjects(): Promise<IProject[]>;
	getProjectGroups(): Promise<IProjectGroup[]>;
	getTags(): Promise<ITag[]>;
	setSortOrders(items: { id: string; projectId: string; sortOrder: number }[]): Promise<unknown>;
}
