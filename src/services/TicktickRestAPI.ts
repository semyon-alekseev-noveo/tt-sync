/**
 * ARCH-7 (#373) — thin TickTick facade over capability adapters.
 *
 * Public methods and wire behavior are unchanged. Obsidian-specific concerns
 * (notices, date holders, settings persistence, repository updates) stay here;
 * raw web-session calls live in `src/providers/ticktick/adapters.ts`.
 */
import type { ITask } from '@/api/types/Task';
import type { ITag } from '@/api/types/Tag';
import type { IBatch } from '@/api/types/Batch';
import type { IProject } from '@/api/types/Project';
import type { ITaskComment } from '@/api/types/TaskComment';
import { TickTickPullError } from '@/api/errors';
import { type App } from 'obsidian';
import type { PluginContext } from '@/pluginContext';
import { obsidianSettingsPort, type SettingsPort } from '@/ports/settings';
import { obsidianNotifier, type NotifierPort } from '@/ports/notifier';
import { getTick } from '@/api/tick_singleton_factory';
import {
	createTickTickProviders,
	type RawTick,
	type TickTickProviders,
} from '@/providers/ticktick';
import log from '@/utils/logger';

export class TickTickRestAPI {
	get checkpoint(): number {
		return this._checkpoint;
	}

	set checkpoint(value: number) {
		this._checkpoint = value;
		if (this.providers) this.providers.tasks.checkpoint = value;
	}

	app: App;
	plugin: PluginContext;
	private _api: RawTick | null = null;
	token: string;
	baseURL: string;
	private _checkpoint: number;
	private providers!: TickTickProviders;

	get api(): RawTick | null {
		return this._api;
	}

	set api(value: RawTick | null) {
		this._api = value;
		if (value) this.providers = this.buildProviders(value);
	}

	private buildProviders(api: RawTick): TickTickProviders {
		return createTickTickProviders(api, {
			loadTaskById: async (id) => (await this.plugin?.taskRepository?.loadTaskById?.(id)) ?? null,
		});
	}

	constructor(
		app: App,
		plugin: PluginContext,
		api: RawTick | null,
		private readonly settings: SettingsPort = obsidianSettingsPort,
		private readonly notifier: NotifierPort = obsidianNotifier,
	) {
		this.app = app;
		this.plugin = plugin;
		this.token = this.settings.snapshot().token ?? '';
		this.baseURL = this.settings.snapshot().baseURL;
		this._checkpoint = this.settings.snapshot().checkPoint;

		if (!this.token || this.token === '') {
			this.notifier.info('Please login from settings.', 5000);
			this._api = null;
			log.error('No Token');
			throw new Error('API Not Initialized.');
		}
		if (this.settings.snapshot().debugMode) {
			log.debug(JSON.stringify({
				baseUrl: this.baseURL,
				token: '[' + this.token.substring(0, 10) + '...]' + ' len: ' + this.token.length
			}));
		}
		if (!api) {
			this._api = getTick({
				baseUrl: this.settings.snapshot().baseURL,
				token: this.token,
				checkPoint: this.settings.snapshot().checkPoint
			});
			this._api.inboxProperties = { id: this.settings.snapshot().inboxID, sortOrder: 0 };
		} else {
			this._api = api;
		}
		this.providers = this.buildProviders(this._api);
	}

	async initializeAPI() {
		if (this._api === null || this._api === undefined) {
			throw new Error('API Not Initialized. Please restart Obsidian.');
		}

		let apiInitialized = !!this.settings.snapshot().token;
		if (!apiInitialized) {
			try {
				const userSettings = await this.providers.session.getUserSettings();
				if (userSettings) {
					apiInitialized = true;

					await this.providers.session.getInboxProperties();
					let bSaveSettings = false;
					if (this.settings.snapshot().inboxID != this.providers.session.inboxId) {
						//they've logged in with a different user id!
						bSaveSettings = true;
					}

					if (!this.settings.snapshot().defaultProjectId) {
						this.settings.patch({
							defaultProjectId: this.providers.session.inboxId,
							defaultProjectName: 'Inbox'
						});
					}
					if (bSaveSettings) {
						await this.plugin.saveSettings();
					}
				} else {
					log.error(this.providers.session.lastError);
				}

				if (apiInitialized) {
					if (this.settings.snapshot().debugMode) {
						log.debug(`Logged In: ${apiInitialized}`);
					}
				} else {
					this.notifier.info('Login failed, please login through settings.');
					log.error('Login failed! ');
				}
			} catch (error) {
				log.error('Login failed! ', error);
				this.notifier.info(`Login failed: ${error instanceof Error ? error.message : String(error)}\nPlease login again`);
			} finally {
				await this.plugin.saveSettings();
			}
		}
	}

	async createTask(taskToAdd: ITask): Promise<ITask | null> {
		await this.initializeAPI();
		try {
			const response = await this.providers.tasks.createTask(taskToAdd);
			const newTask = response as ITask | null;

			// POST /task returns `[]`/`null` on failure. Surface the real error
			// instead of silently pretending the locally parsed task was created.
			if (!newTask) {
				const lastError = this.providers.tasks.lastError as { operation?: string; statusCode?: number; errorMessage?: unknown } | undefined;
				const detail = typeof lastError?.errorMessage === 'string'
					? lastError.errorMessage
					: lastError ? JSON.stringify(lastError) : 'no error details';
				log.error('createTask failed:', lastError);
				this.notifier.info(`Failed to create task in TickTick${lastError?.statusCode ? ` (${lastError.statusCode})` : ''}: ${detail}`, 8000);
				return null;
			}

			const merged = { ...taskToAdd, ...newTask };
			if (!merged.tags?.length && taskToAdd.tags?.length) merged.tags = taskToAdd.tags;
			this.plugin.dateMan?.addDateHolderToTask(merged, undefined);
			return merged;
		} catch (error) {
			throw new Error(`Error adding task: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async deleteTask(deletedTaskId: string, deletedTaskProjectId: string) {
		await this.initializeAPI();
		try {
			return await this.providers.tasks.deleteTask(deletedTaskId, deletedTaskProjectId);
		} catch (error) {
			throw new Error(`Error deleting task: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async updateProject(projectId: IProject) {
		await this.initializeAPI();
		try {
			return await this.providers.projects.updateProject(projectId);
		} catch (error) {
			throw new Error(`Error updating project: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async getProjectSections(projectId: string) {
		await this.initializeAPI();
		try {
			return await this.providers.projects.getProjectSections(projectId);
		} catch (error) {
			throw new Error(`Error getting Sections: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async GetActiveTasks() {
		await this.initializeAPI();
		try {
			const result = await this.providers.tasks.getTasks();
			if (result) {
				result.forEach(t => this.plugin.dateMan?.addDateHolderToTask(t, undefined));
			}
			return result;
		} catch (error) {
			throw new Error(`Error get active tasks: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async updateTask(taskToUpdate: ITask) {
		await this.initializeAPI();

		try {
			const saveDateHolder = taskToUpdate.dateHolder;
			const saveLineHash = taskToUpdate.lineHash;
			const updateResult = await this.providers.tasks.updateTask(taskToUpdate);
			if (!updateResult) {
				log.error('Error', 'Update Failed.', this.providers.tasks.lastError, taskToUpdate);
				const error = 'Error updating task: ' + JSON.stringify(this.providers.tasks.lastError);
				throw new Error(error);
			}
			if (JSON.stringify((updateResult as unknown as { id2error?: Record<string, unknown> }).id2error) === '{}') {
				const serverTask = await this.getTaskById(taskToUpdate.id, taskToUpdate.projectId);
				if (serverTask) {
					serverTask.dateHolder = saveDateHolder;
					serverTask.lineHash = saveLineHash;
					return serverTask;
				}
			}
			// Return original input when update failed so callers don't save a corrupt empty object
			taskToUpdate.dateHolder = saveDateHolder;
			taskToUpdate.lineHash = saveLineHash;
			return taskToUpdate;
		} catch (error) {
			throw new Error(`Error updating task: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async getTaskComments(projectId: string, taskId: string): Promise<ITaskComment[] | null> {
		await this.initializeAPI();
		try {
			if (!this._api) return null;
			return await this.providers.comments.getTaskComments(projectId, taskId);
		} catch (error) {
			log.error('Error getting task comments:', error);
			return null;
		}
	}

	async addTaskComment(projectId: string, taskId: string, title: string): Promise<ITaskComment | null> {
		await this.initializeAPI();
		try {
			return (await this.providers.comments.addTaskComment(projectId, taskId, title)) ?? null;
		} catch (error) {
			log.error('Error adding task comment:', error);
			return null;
		}
	}

	async updateTaskComment(projectId: string, taskId: string, commentId: string, title: string): Promise<ITaskComment | null> {
		await this.initializeAPI();
		try {
			return (await this.providers.comments.updateTaskComment(projectId, taskId, commentId, title)) ?? null;
		} catch (error) {
			log.error('Error updating task comment:', error);
			return null;
		}
	}

	async deleteTaskComment(projectId: string, taskId: string, commentId: string): Promise<boolean> {
		await this.initializeAPI();
		try {
			return (await this.providers.comments.deleteTaskComment(projectId, taskId, commentId)) ?? false;
		} catch (error) {
			log.error('Error deleting task comment:', error);
			return false;
		}
	}

	async modifyTaskStatus(taskId: string, projectId: string, taskStatus: number) {
		await this.initializeAPI();
		try {
			return await this.providers.tasks.modifyTaskStatus(taskId, projectId, taskStatus);
		} catch (error) {
			log.error('Error modifying task:', error);
			return;
		}
	}

	//open a task
	async OpenTask(taskId: string, projectId: string) {
		await this.initializeAPI();
		try {
			void this.modifyTaskStatus(taskId, projectId, 0);
		} catch (error) {
			log.error('Error open a task:', error);
			return;
		}
	}

	// Close a task in TickTick API
	async CloseTask(taskId: string, projectId: string): Promise<boolean> {
		await this.initializeAPI();
		try {
			const result = await this.modifyTaskStatus(taskId, projectId, 2);
			return Boolean(result);
		} catch (error) {
			log.error('Error closing task:', error);
			throw error;
		}
	}

	async getTaskById(taskId: string, projectId?: string): Promise<ITask | null | undefined> {
		await this.initializeAPI();
		if (!taskId) {
			throw new Error('taskId is required');
		}

		try {
			const task = await this.providers.tasks.getTaskById(taskId, projectId);
			if (task) {
				this.plugin.dateMan?.addDateHolderToTask(task, undefined);
			}
			return task;
		} catch (error) {
			const errResponse = (error as { response?: { status?: number } })?.response;
			if (errResponse?.status) {
				const statusCode = errResponse.status;
				throw new Error(`Error retrieving task. Status code: ${statusCode}`);
			} else {
				throw new Error(`Error retrieving task: ${error instanceof Error ? error.message : String(error)}`);
			}
		}
	}

	async getTaskDueById(taskId: string) {
		await this.initializeAPI();
		if (!taskId) {
			throw new Error('taskId is required');
		}
		try {
			return await this.providers.tasks.getTaskDueById(taskId);
		} catch (error) {
			throw new Error(`Error get Task Due By ID: ${error instanceof Error ? error.message : String(error)}`);
		}
	}

	async GetAllProjects(): Promise<IProject[]> {
		await this.initializeAPI();
		try {
			return await this.providers.projects.getProjects();
		} catch (error) {
			log.error('Error get all projects', error);
			return [];
		}
	}

	async GetProjectGroups() {
		await this.initializeAPI();
		try {
			const result = await this.providers.projects.getProjectGroups();

			if ((result?.length == 0) && (this.providers.projects.lastError)) {
				if ((this.providers.projects.lastError as { statusCode?: number } | undefined)?.statusCode != 200) {
					const lastError = this.providers.projects.lastError as { operation?: string; statusCode?: number; errorMessage?: string } | undefined;
					if (lastError) {
						log.error('Error: ', lastError.operation, lastError.statusCode, lastError.errorMessage);
						throw new Error(lastError.errorMessage ?? 'Unknown error');
					}
				}
			}
			return (result);

		} catch (error) {
			log.error('Error get project groups', error);
			this.notifier.info('Unable to get project groups: ' + (error instanceof Error ? error.message : String(error)), 5000);
			return false;
		}
	}

	async GetTags(): Promise<ITag[]> {
		await this.initializeAPI();
		try {
			const result = await this.providers.projects.getTags();
			if (!result) {
				log.warn('GetTags: no tags returned');
				return [];
			}
			return result;
		} catch (error) {
			log.error('Error get tags', error);
			return [];
		}
	}

	async CreateTags(tags: { label: string; name: string; parent: string | null }[]): Promise<boolean> {
		await this.initializeAPI();
		try {
			return await this.providers.projects.createTags(tags);
		} catch (error) {
			log.error('Error creating tags', error);
			return false;
		}
	}

	async getUserResources(): Promise<unknown[]> {
		await this.initializeAPI();
		try {
			const result = await this.providers.session.getUserSettings();
			return (result ?? []);
		} catch (error) {
			log.error('Error get user resources', error);
			return [];
		}
	}

	async getAllCompletedItems(): Promise<unknown[]> {
		await this.initializeAPI();
		try {
			const result = await this.providers.tasks.getAllCompletedItems();
			return (result ?? []);
		} catch (error) {
			log.error('Error get all completed items', error);
			return [];
		}
	}

	async getUpdatedTasks(since: number): Promise<{ update: ITask[], delete: string[] }> {
		await this.initializeAPI();
		if (!this._api) {
			throw new TickTickPullError('getUpdatedTasks: TickTick API is not available');
		}
		const result = await this.providers.tasks.getUpdatedTasks(since);
		this._checkpoint = this.providers.tasks.checkpoint;
		if (result.update) {
			result.update.forEach(t => this.plugin.dateMan?.addDateHolderToTask(t, undefined));
		}
		return result;
	}

	async getAllResources(): Promise<IBatch | null> {
		await this.initializeAPI();
		if (!this._api) {
			log.error('getAllResources No API.');
			return null;
		}
		try {
			const result = await this.providers.tasks.getAllResources();
			if (!result || (this.providers.tasks.lastError && (this.providers.tasks.lastError as { statusCode?: number })?.statusCode != 200)) {
				throw new Error('getAllResources No Results.');
			}

			if (this.settings.get('checkPoint') != result.checkPoint) {
				this.providers.tasks.checkpoint = result.checkPoint;
				this.settings.patch({ checkPoint: this.providers.tasks.checkpoint }, { persist: false });
				await this.plugin.saveSettings();
			}
			return result;

		} catch (error) {
			log.error('Error get all resources', error);
		}
		return null;
	}

	/**
	 * Full TickTick task dump for Check sync cache / orphan scan.
	 * Must use API checkpoint 0 and must NOT advance settings.checkPoint
	 * (BUG-CHECK-CACHE-CHECKPOINT — incremental + persist made every Check look “new”).
	 */
	async getAllTasks(): Promise<unknown[]> {
		await this.initializeAPI();
		const oldRestCp = this._checkpoint;
		try {
			const result = await this.providers.tasks.getAllTasks();
			if (!result || (Array.isArray(result) && result.length === 0 && (this.providers.tasks.lastError as { statusCode?: number } | undefined)?.statusCode != 200)) {
				throw new Error('No Results.');
			}
			return result as unknown[];
		} catch (error) {
			log.error('Error get all Tasks', error);
			return [];
		} finally {
			this._checkpoint = oldRestCp;
			this.providers.tasks.checkpoint = oldRestCp;
		}
	}

	async exportData(): Promise<string> {
		await this.initializeAPI();
		const result = await this.providers.tasks.exportData();
		if (!result) {
			let error = JSON.stringify(this.providers.tasks.lastError);
			error = error.replace(/{/g, '\n').replace(/,/g, '\n');
			throw new Error(`Back up failed ${error}`);
		}
		return result;
	}

	async moveTaskProject(task: ITask, fromProject: string, toProject: string): Promise<boolean> {
		await this.initializeAPI();
		const result = await this.providers.tasks.moveTaskProject(task, fromProject, toProject);
		if (!result) {
			log.error('Project Moved Failed: ', this.providers.tasks.lastError);
			return false;
		}
		return true;
	}

	async moveTaskParent(taskId: string, oldParentId: string, newParentId: string, projectId: string) {
		await this.initializeAPI();
		await this.providers.tasks.moveTaskParent(taskId, oldParentId, newParentId, projectId);
	}
}
