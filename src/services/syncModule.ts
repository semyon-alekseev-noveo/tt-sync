import { idsPresentInVault } from '@/utils/vaultIdScan';
import { stripFileLinks } from '@/projectScheme';
import { detachInContent, enrichDeletionItems, descendantsOf } from '@/detach';
import { markerName } from '@/taskParser';
import type { PluginContext } from '@/pluginContext';
import {
	App,
	MarkdownView,
	TFile,
	TFolder
} from 'obsidian';
import type { ITask } from '@/api/types/Task';
import type { IProjectGroup } from '@/api/types/ProjectGroup';
import ObjectID from 'bson-objectid';
import { TaskDeletionModal, type DeletionItem } from '@/modals/TaskDeletionModal';
import { obsidianSettingsPort, type SettingsPort } from '@/ports/settings';
import { obsidianNotifier, type NotifierPort } from '@/ports/notifier';
import { NewFileMap, type ITaskItemRecord } from '@/services/NewFileMap';
import log from '@/utils/logger';
import { defaultStorePorts, type StorePorts } from '@/repositories/defaults';
import { isPathInPushScope, normalizeSyncTag, resolveSyncedListIds, taskMatchesSyncLimit, type TaskSyncLimitOptions } from '@/syncScope';
import { timePhase } from '@/sync/perf';
import { commitVaultText, readNoteForWrite } from '@/sync/vault-io';
import { isOpenTaskEligibleForVaultImport } from '@/sync/vaultImportEligibility';

export class SyncMan {
	private readonly app: App;
	private readonly plugin: PluginContext;


	constructor(
		app: App,
		plugin: PluginContext,
		private readonly stores: StorePorts = defaultStorePorts,
		private readonly settings: SettingsPort = obsidianSettingsPort,
		private readonly notifier: NotifierPort = obsidianNotifier,
	) {
		this.app = app;
		this.plugin = plugin;
	}

	async syncTickTickToObsidian(): Promise<boolean> {
		//Tasks in Obsidian, not in TickTick: upload
		//Tasks in TickTick, not in Obsidian: Download
		//Tasks in both: check for updates.
		try {
			const res = await this.plugin.saveProjectsToCache();
			if (!res) {
				log.error('probable network connection error.');
				return false;
			}

			let bModifiedFileSystem = false;
			const allResources = await this.plugin.tickTickRestAPI?.getAllResources();
			if (!allResources) {
				log.error('probable network connection error.');
				return false;
			}

			if (allResources.projectGroups) {
				await this.stores.projects.replaceProjectGroups(
					(allResources.projectGroups as Array<{ id: string; group: IProjectGroup }>).map(
						g => g.group
					)
				);
			}

			const allTaskDetails = allResources['syncTaskBean'] as { update: ITask[]; delete: Array<{ taskId: string }> };

			let tasksFromTickTic = allTaskDetails.update;
			// Project scheme: sync project notes <-> parent tasks, then hide parents from line sync.
			if (this.plugin.projectScheme?.enabled()) {
				await this.plugin.projectScheme.run(tasksFromTickTic);
				tasksFromTickTic = tasksFromTickTic.filter(t => !this.plugin.projectScheme.isParentTask(t));
			}
			let deletedTasks = allTaskDetails.delete;
			// this.dumpArray("tick Tick ", tasksFromTickTic)
			// this.dumpArray("deleted  ", deletedTasks)

			//TODO: Filtering deleted tasks would take an act of congress. Just warn the user in Readme.

			let syncTag: string = this.settings.snapshot().SyncTag;
			if (syncTag) {
				//TODO: In the fullness of time we need to look at Tag Labels not Tag Names.
				//because TickTick only stores lowercase tags.;
				syncTag = syncTag.toLowerCase();
				if (syncTag.includes('/')) {
					syncTag = syncTag.replace(/\//g, '-');
				}
			}
			//Both Tag and Project limiting present
			if (syncTag && this.settings.snapshot().SyncProject) {

				//Check for AND/OR presences to determine processing.
				const AndOrIndicator = this.settings.snapshot().tagAndOr;

				// AND selected. They want only tasks with the tag in the project.
				if (AndOrIndicator == 1) {
					let tasksWithTag;
					tasksWithTag = tasksFromTickTic.filter(task => {
						tasksWithTag = task.tags?.includes(syncTag); //because TickTick only stores lowercase tags.
						return tasksWithTag;
					});
					if (tasksWithTag) {
						tasksFromTickTic = tasksWithTag.filter(task => {
							return task.projectId === this.settings.snapshot().SyncProject;
						});
					}
				} else {
					//OR they want tasks with either the tag or the project
					let tasksWithTag = tasksFromTickTic.filter(task => {
						return task.tags?.includes(syncTag);
					});
					let tasksInProject = tasksFromTickTic.filter(task => {
						return task.projectId === this.settings.snapshot().SyncProject;
					});

					tasksFromTickTic = [...tasksWithTag, ...tasksInProject].reduce((acc, current) => {
						const existing = acc.find(item => item.id === current.id);
						if (existing) {
							Object.assign(existing, current);
						} else {
							acc.push(current);
						}
						return acc;
					}, [] as ITask[]);
				}
			} else {
				//Either tag or project is present
				//Will process whichever one is present.
				if (syncTag || this.settings.snapshot().SyncProject) {
					tasksFromTickTic = tasksFromTickTic.filter(task => {
						const hasTag = task.tags?.includes(syncTag);
						const hasProjectId = task.projectId === this.settings.snapshot().SyncProject;
						return hasTag || hasProjectId;
					});
				}
			}

			// GTD scope: only allow-listed lists are pulled; empty syncedLists = nothing.
			const syncedEntries = this.settings.snapshot().syncedLists ?? [];
			if (!syncedEntries.length) log.warn('syncedLists is empty: nothing is pulled from TickTick.');
			const allowedListIds = resolveSyncedListIds(syncedEntries, await this.stores.projects.getAllProjects());
			tasksFromTickTic = tasksFromTickTic.filter(task => allowedListIds.has(task.projectId));

			// this.dumpArray('== remote:', tasksFromTickTic);
			let tasksInCache = await this.plugin.taskRepository?.loadAllTasks();
			// this.dumpArray("cache", tasksInCache)

			if (this.settings.snapshot().debugMode) {
				if (tasksFromTickTic) {
					log.debug('We have: ', tasksFromTickTic.length, ' recent tasks on ' + this.plugin.tickTickRestAPI?.api?.apiUrl);
					const closedTasks = tasksFromTickTic.filter(task => task.status != 0);
					const openTasks = tasksFromTickTic.filter(task => task.status === 0);
					log.debug('openTasks', openTasks.length, 'closedTasks', closedTasks.length);
				} else {
					log.debug('No tasks found.');
				}
				if (tasksInCache) {
					log.debug('There are: ', tasksInCache.length, ' tasks in Cache.');
				} else {
					log.debug('There are no tasks in cache.');
				}

			}


			// this.dumpArray('== local:', tasksInCache);

			if (tasksInCache) {
				tasksInCache = tasksInCache.sort((a, b) => (a.id > b.id) ? 1 : ((b.id > a.id) ? -1 : 0));
				// log.debug("local tasks: ", tasksInCache.length);
			} else {
				tasksInCache = [];
			}
			if (tasksFromTickTic) {
				tasksFromTickTic = tasksFromTickTic.sort((a, b) => (a.id > b.id) ? 1 : ((b.id > a.id) ? -1 : 0));
				// log.debug("local tasks: ", tasksInCache.length);
			} else {
				tasksFromTickTic = [];
			}

			// Check for new tasks in TickTick
			//TODO: Pretty sure this is a corner case, but if we have tasks in cache, but nothing in fileMetadata, then
			//      the files got deleted at some point. We want to force creation of the files....
			//      VERIFY: This doesn't bite us in the ass.

			let newTickTickTasks = [];
 		const filesMetadata = await this.plugin.fileMetadataService.getAllFileMetadata();
 		if (Object.keys(filesMetadata).length === 0) {
				newTickTickTasks = tasksFromTickTic;
			} else {
				newTickTickTasks = tasksFromTickTic.filter(task => !tasksInCache.some(t => t.id === task.id));
			}
			// BUG-SYNC-SKIP-COMPLETED-IMPORT: do not invent vault lines for done/abandoned/
			// completed recurrence instances / Notebook — open series masters still import.
			newTickTickTasks = newTickTickTasks.filter(task => isOpenTaskEligibleForVaultImport(task));

			// this.dumpArray('== Add to Obsidian:', newTickTickTasks);
			//download remote only tasks to Obsidian
			if (newTickTickTasks.length > 0) {
				//New Tasks, create their dateStruct
				newTickTickTasks.forEach((newTickTickTask: ITask) => {
					this.plugin.dateMan?.addDateHolderToTask(newTickTickTask, undefined);
				});
				// Group by file
				const tasksByFile = new Map<string, ITask[]>();
				// AF-PROJ-SUBTASK-ROUTE: a TT-born subtask has no project tag (tags do not
				// inherit in TickTick); resolve its project through the parent chain.
				const taskById = new Map<string, ITask>();
				for (const t of tasksInCache) if (t?.id) taskById.set(t.id, t);
				for (const t of tasksFromTickTic) if (t?.id) taskById.set(t.id, t);
				// a task created from a note moments ago (or by a parallel sync) is already in the vault: don't write it twice
				const alreadyInVault = await idsPresentInVault(this.app, newTickTickTasks.map(t => t.id));
				for (const task of newTickTickTasks) {
					if (alreadyInVault.has(task.id)) continue;
					let taskFile = this.plugin.projectScheme?.noteForTask?.(task, taskById)
						?? this.plugin.projectScheme?.noteForParent?.(task.parentId)
						?? await this.plugin.fileMetadataService.getFilepathForProjectId(task.projectId);
					if (!taskFile) {
						taskFile = await this.plugin.fileMetadataService.getFilepathForProjectId(this.settings.snapshot().defaultProjectId);
					}
					if (taskFile) {
						if (!tasksByFile.has(taskFile)) tasksByFile.set(taskFile, []);
						tasksByFile.get(taskFile)!.push(task);
					}
				}
				for (const [taskFile, tasks] of tasksByFile) {
					await this.plugin.fileOperation?.synchronizeToVault(taskFile, tasks, false);
				}
				bModifiedFileSystem = true;
			}


			// Check for deleted tasks in TickTick
			const deletedTickTickTasks = tasksInCache.filter(task => !tasksFromTickTic.some(t => t.id === task.id));
			// this.dumpArray('deletedTickTickTasks Deleted tasks in TickTick:', deletedTickTickTasks);

			const reallyDeletedTickTickTasks = deletedTickTickTasks.filter(task => deletedTasks.some(t => t.taskId === task.id));
			// this.dumpArray('== reallyDeletedTickTickTasks deleted from TickTick:', reallyDeletedTickTickTasks);


			if (reallyDeletedTickTickTasks.length > 0) {
				const taskTitlesForConfirmation = reallyDeletedTickTickTasks.map((task: ITask) => task.id);

				if (this.settings.snapshot().onTickTickDeletion === 'cancel') {
					// No modal: mark cancelled + detach so it is never re-created in TickTick.
					// Subtasks of a deleted parent go with it (as TickTick's UI does); otherwise they
					// would stay orphaned in TickTick and come back as new tasks.
					const kids = descendantsOf(reallyDeletedTickTickTasks.filter(t => !this.plugin.projectScheme?.isParentId(t.id)).map(t => t.id), tasksInCache)
						.filter(k => !reallyDeletedTickTickTasks.some(t => t.id === k.id) && !this.plugin.projectScheme?.isParentId(k.id));
					for (const k of kids) {
						try { await this.plugin.tickTickRestAPI?.deleteTask(k.id, k.projectId); } catch (e) { log.warn('child delete failed', k.id, e); }
					}
					const toDetach = [...reallyDeletedTickTickTasks, ...kids];
					for (const task of toDetach) {
						try {
							const fp = await this.plugin.fileMetadataService?.getFilepathForTask(task.id);
							await this.plugin.fileMetadataService?.clearTaskFile(task.id);
							await this.plugin.taskRepository.deleteTask(task.id);
							const f = fp ? this.app.vault.getAbstractFileByPath(fp) : null;
							if (f instanceof TFile) {
								const snapshot = await readNoteForWrite(this.app, f);
								const next = detachInContent(snapshot, task.id, markerName());
								if (next && next !== snapshot) await commitVaultText(this.app, f, snapshot, next);
							}
							bModifiedFileSystem = true;
						} catch (error) {
							log.error('Detach after TickTick deletion failed.', error);
						}
					}
				}
				const bConfirm = this.settings.snapshot().onTickTickDeletion === 'cancel' ? false
					: await this.confirmDeletion(taskTitlesForConfirmation, 'tasks deleted from TickTick');

				if (bConfirm) {
					//Need to have deletes in parentage order else everything goes Tango Uniform
					reallyDeletedTickTickTasks.sort((left, right) => {
						if (!left.parentId && right.parentId) {
							return -1;
						} else if (left.parentId && !right.parentId) {
							return 1;
						} else {
							return 0;
						}
					});
					for (const task of reallyDeletedTickTickTasks) {
						try {
							await this.plugin.fileOperation?.deleteTaskFromFile(task);
						} catch (error) {
							//Assume that the file is goine, but we're trying to clear cache anyway.
							log.debug('Task deletion failed.', error);
						}
						try {
							await this.plugin.taskRepository.deleteTask(task.id);
							bModifiedFileSystem = true;
						} catch (error) {
							log.debug('Task deletion failed.', error);
							bModifiedFileSystem = true;
						}

					}

				}
			}


			// BUG-TT-CREATE-PATH-BYPASS: never recreate via createTask here.
			// Unmarked / new vault lines must go through addNewTask → resolveSameTitleCreate
			// (#279/#280). This legacy SyncMan path is also unreachable (caller commented
			// out in services/index.ts); keeping the loop would be a silent create bypass.
			const newObsidianTasks = tasksInCache.filter(task => !tasksFromTickTic.some(t => t.id === task.id));
			const reallyNewObsidianTasks = newObsidianTasks.filter(task => reallyDeletedTickTickTasks.some(t => (t as unknown as { taskId: string }).taskId === task.id));
			if (reallyNewObsidianTasks.length > 0) {
				log.warn(
					`SyncMan: skipping ${reallyNewObsidianTasks.length} cache-only recreate(s); use TaskModificationDetector.addNewTask (same-title guard).`,
				);
			}


			// Check for updated tasks in TickTick
			const tasksUpdatedInTickTick = tasksFromTickTic.filter(task => {
				const modifiedTask = tasksInCache.find(t => t.id === task.id);
				return modifiedTask && (new Date(modifiedTask.modifiedTime) < new Date(task.modifiedTime));
			});
			// this.dumpArray('Tasks Updated in TickTick:', tasksUpdatedInTickTick);


			// Check for updated tasks in Obsidian
			const tasksUpdatedInObsidian = tasksInCache.filter(task => {
				const modifiedTask = tasksFromTickTic.find(t => t.id === task.id);
				return modifiedTask && (new Date(modifiedTask.modifiedTime) > new Date(task.modifiedTime));
			});
			// this.dumpArray('Tasks updated in Obsidian:', tasksUpdatedInObsidian);

			//   // Check for updated tasks in Obsidian
			//   const updatedObsidianTasks = tasksInCache.filter(task => {
			//     const tickTickTask = tasksFromTickTic.find(t => t.id === task.id);
			//     return tickTickTask && ((tickTickTask.title !== task.title) || (tickTickTask.modifiedTime !== task.modifiedTime));
			// });
			// //this.dumpArray('updatedObsidianTasks:', updatedObsidianTasks);

			//If they are updated in ticktick more recently, update from ticktick to obsidian

			const recentUpdates = tasksUpdatedInTickTick.filter(tickTask => {
				const obsTask = tasksUpdatedInObsidian.find(obsTask => obsTask.id === tickTask.id);
				if (obsTask && (obsTask.modifiedTime === undefined)) {
					//No mod time on obs side: ticktick got modified.
					return true;
				} else {
					return obsTask && new Date(tickTask.modifiedTime) > new Date(obsTask.modifiedTime);
				}
			});


			if (recentUpdates.length > 0) {
				// Group by file
				const tasksByFile = new Map<string, ITask[]>();
				const presentAt = await idsPresentInVault(this.app, recentUpdates.map(t => t.id));
				for (const task of recentUpdates) {
					// prefer where the line really is; the DB path can be stale (would write a duplicate line)
					const taskFile = presentAt.get(task.id) ?? await this.plugin.fileMetadataService.getFilepathForTask(task.id);
					if (taskFile) {
						if (!tasksByFile.has(taskFile)) tasksByFile.set(taskFile, []);
						tasksByFile.get(taskFile)!.push(task);
					}
				}
				for (const [taskFile, tasks] of tasksByFile) {
					await this.plugin.fileOperation?.synchronizeToVault(taskFile, tasks, true);
				}
				bModifiedFileSystem = true;


				await this.plugin.saveSettings();
				//If we just farckled the file system, stop Syncing to avoid race conditions.
				if (this.settings.snapshot().debugMode) {
					log.debug(bModifiedFileSystem ? 'File System Modified.' : 'No synchronization changes.');
				}
			}
			return bModifiedFileSystem;

		} catch (err) {
			log.error('An error occurred while synchronizing:', err);
		}
		return false;
	}


	async backupTickTickAllResources() {
		return timePhase('backup', () => this.backupTickTickAllResourcesInner());
	}

	private async backupTickTickAllResourcesInner() {
		try {
			// log.debug("backing up.")
			// if (this.plugin.tickTickSyncAPI) {
			// log.debug("It's defined", this.plugin.tickTickSyncAPI)
			// }
			let bkupFolder = this.settings.snapshot().bkupFolder;
			if (bkupFolder[bkupFolder.length - 1] != '/') {
				bkupFolder += '/';
			}
			const now: Date = new Date();
			const month = now.getMonth() + 1;
		const timeString: string = `${now.getFullYear()}${month}${now.getDate()}${now.getHours()}${now.getMinutes()}${now.getSeconds()}`;

			const name = bkupFolder + 'ticktick-backup-' + timeString + '.csv';
			log.debug('Creating Backup: ', name);

			const bkupData = await this.plugin.tickTickRestAPI?.exportData();


			if (bkupData) {
				await this.app.vault.create(name, bkupData);
				//log.debug(`ticktick backup successful`)
				this.notifier.info(`TickTick backup data is saved in the path ${name}`);
			}
		} catch (error) {
			log.error('An error occurred while creating TickTick backup', error);
			this.notifier.info('An error occurred while creating TickTick backup' + (error instanceof Error ? error.message : String(error)), 5000);
		}

	}

	///End of Test


	//Update TT after reconstructing the task
	async forceUpdates(file_path: string) {
		let file;
		if (file_path) {
			file = this.app.vault.getAbstractFileByPath(file_path);
			if ((file) && (file instanceof TFolder)) {
				//leave folders alone.
				return false;
			}
			if (!file) {
				log.error(`File: ${file_path} not found. Removing from Meta Data`);
				await this.plugin.fileMetadataService?.deleteFileMetadata(file_path);
				return false;
			}
		} else {
			throw new Error('No file path provided');
		}
		if (!(file instanceof TFile)) {
			return false;
		}
		if (!isPathInPushScope(file_path)) {
			return false;
		}
		const lists = await this.stores.projects.getAllProjects();
		const pushLimit: TaskSyncLimitOptions = {
			syncTag: normalizeSyncTag(this.settings.snapshot().SyncTag),
			syncProject: this.settings.snapshot().SyncProject?.trim() || undefined,
			andOr: this.settings.snapshot().tagAndOr,
			allowedListIds: resolveSyncedListIds(this.settings.snapshot().syncedLists ?? [], lists),
		};
		const snapshot = await readNoteForWrite(this.app, file);
		const fileMap = new NewFileMap(this.app, this.plugin, file);
		await fileMap.init(snapshot);

		const lines = fileMap.getFileLines().split('\n');
		const removeAt: number[] = [];
		for (let line = 0; line < lines.length; line++) {
			const lineText = lines[line];
			if (!this.plugin.taskParser?.isLineTrackedForSync(lineText, fileMap.getFilePath())) {
				continue;
			}
			const taskId = this.plugin.taskParser.getTickTickId(lineText);
			if (!taskId) continue;
			const path = fileMap.getFilePath();
			if (this.plugin.projectScheme?.lineDuplicatesProjectParent?.(path, taskId)) {
				removeAt.push(line);
				continue;
			}
			const savedTask = await this.plugin.taskRepository.loadTaskById(taskId);
			if (!savedTask) continue;
			if (this.plugin.projectScheme?.isParentTask?.(savedTask)) {
				removeAt.push(line);
				continue;
			}
			if (pushLimit.allowedListIds?.size && !taskMatchesSyncLimit(savedTask, pushLimit)) {
				continue;
			}
			const taskRecord = fileMap.getTaskRecord(taskId);
			const lineTask = await this.plugin.taskParser?.convertLineToTask(lineText, 0, path, fileMap, taskRecord);
			if (!lineTask || lineTask.deleted) {
				removeAt.push(line);
				continue;
			}
			const merged = { ...savedTask, ...lineTask };
			Object.assign(lineTask, merged);
			this.plugin.taskParser?.preserveReminders(lineTask, savedTask);
			if (this.settings.snapshot().stopInjectingTickTickTag && this.settings.snapshot().stripTickTickTagOnReset) {
				this.plugin.taskParser?.stripTickTickTag(lineTask);
			} else {
				this.plugin.taskParser?.preserveTickTickTag(lineTask, savedTask);
			}
			const updatedTask = <ITask>await this.plugin.tickTickRestAPI?.updateTask(lineTask);
			const updatedLineText = await this.plugin.taskParser.convertTaskToLine(updatedTask, this.plugin.taskParser.getNumTabs(lineText));
			fileMap.updateTask(updatedTask, updatedLineText);
			await this.plugin.taskRepository.upsertTask(updatedTask, undefined, Date.now());
			await this.plugin.taskRepository.markVaultInSync?.(updatedTask.id);
		}
		for (const idx of removeAt.sort((a, b) => b - a)) {
			fileMap.removeLineAt(idx);
		}
		if (file instanceof TFile) {
			await commitVaultText(this.app, file, snapshot, fileMap.getFileLines());
		}
	}

	private async confirmDeletion(taskIds: string[], reason: string) {
		const items = await this.plugin.fileMetadataService?.getDeletionItems(taskIds) ?? [];
		await enrichDeletionItems(this.app, items as DeletionItem[]);


		const myModal = new TaskDeletionModal(this.app, items, reason, (result) => {
		});
		const bConfirmation = await myModal.showModal();

		return bConfirmation.confirmed;
	}

	async handleTaskItem(lineText: string, fileMap: NewFileMap, lineNumber: number | undefined) {
		if (lineText.contains("Copy Tasks from")) {
			log.debug("Copy Tasks from found.");
		}
		let modified = false;
		let added = false;
		//it's a task. Is it a task item?
		//is it a task at all?
		if (!this.plugin.taskParser?.isMarkdownTask(lineText)) {
			//Nah Brah. Bail.
			return false;
		}
		let currentObject: ITaskItemRecord | undefined = undefined;
		const lineItemId = this.plugin.taskParser.getLineItemId(lineText);
		if (lineItemId) {
			currentObject = fileMap.getTaskItemRecord(lineItemId);
		} else {
			if (lineNumber) {
				currentObject = fileMap.getTaskItemRecordByLine(lineNumber);
			}
		}
		if (!currentObject) {
			//a text line of no interest.
			log.warn('Item not found in file map: ', lineText);
			return false;
		}

		if ((!currentObject.parentId || currentObject.parentId === '' || currentObject.parentId.length < 1)) {
			return false;
		}

		// Verify this is a genuine task item, not note-level content.
		if (lineNumber !== undefined) {
			const fileLines = fileMap.getFileLines().split('\n');
			for (let i = lineNumber - 1; i >= 0; i--) {
				const ancestorLine = fileLines[i];
				if (this.plugin.taskParser.isMarkdownTask(ancestorLine) && this.plugin.taskParser.hasTickTickId(ancestorLine)) {
					const ancestorTabs = this.plugin.taskParser.getNumTabs(ancestorLine);
					if (!this.plugin.taskParser.isTaskItem(lineText, ancestorTabs)) {
						return false;
					}
					break;
				}
			}
		}

		const parentID = currentObject.parentId;
		const itemId = currentObject.ID;

		const newItem = this.plugin.taskParser?.taskFromLine(lineText);

		const parentTask = await this.plugin.taskRepository.loadTaskById(parentID);
		if (parentTask && parentTask.items) { //we have some items.
			if (itemId) {
				const oldItem = parentTask.items.find((item) => item.id == itemId);
				if (oldItem) {
					if (oldItem.title.trim() != newItem!.description.trim() ||
						oldItem.status != (newItem?.status ? 2 : 0)) {
						oldItem.title = newItem!.description.trim();
						oldItem.status = newItem!.status ? 2 : 0;
						modified = true;
					}
				} else {
					//TODO: Assume that there's a timing issue, and assume that this item really needs to live
					log.warn('', newItem, 'not found in parent items. Forcibly adding...');
					parentTask.items.push({
						id: itemId,
						title: newItem!.description,
						status: newItem!.status ? 2 : 0
					});
					modified = true;
				}
			} else {
				const Oid = ObjectID();
				const OidHexString = Oid.toHexString();
				parentTask.items.push({
					id: OidHexString,
					title: newItem!.description,
					status: newItem!.status ? 2 : 0
				});
				const updatedItemContent = `${lineText} %%${OidHexString}%%`;
				//Update the line in the file.
				try {
					const markDownView = this.app.workspace.getActiveViewOfType(MarkdownView);
					const editor = markDownView?.app.workspace.activeEditor?.editor;
					editor?.setLine(lineNumber!, updatedItemContent);
				} catch (error) {
					log.error(`Error updating item: ${String(error)}`);
				}
				added = true;
			}

		} else {
			if (this.settings.snapshot().debugMode) {
				// log.debug(`parent didn't have items.`);
			}
		}

		if (modified || added) {
			//do the update mambo. cache and api.
			if (parentTask) {
				const filepath = fileMap.getFilePath();
				modified = await this.updateTask(parentTask, filepath);
			}
		}

		return modified;
	}

	private async updateTask(parentTask: ITask, filepath: string) {
		parentTask.modifiedTime = this.plugin.dateMan?.formatDateToISO(new Date()) ?? '';
		await this.plugin.taskRepository.upsertTask(parentTask, filepath, Date.now());
		if (this.settings.snapshot().fileLinksInTickTick !== 'noLink') {
			let taskURL = this.plugin.taskParser?.getObsidianUrlFromFilepath(filepath);
			//If this.settings.snapshot().fileLinksInTickTick === "noteLink") it's already been handled in
			//   convertLineToTask
			if (this.settings.snapshot().fileLinksInTickTick === 'taskLink') {
				if (taskURL) {
					parentTask.title = stripFileLinks(parentTask.title) + ' ' + taskURL;
				}
			}
		}
		const result = await this.plugin.tickTickRestAPI?.updateTask(parentTask);
		const updateFailed = !result;
		this.notifier.info(`Task ${parentTask.title} modified.`);
		return !updateFailed;
	}


}
