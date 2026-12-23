import { nextOccurrence, rollRecurringLines } from '@/recurrence';
import { fencedLines } from '@/utils/vaultIdScan';
import { mergeTask, conflictNote } from '@/merge3';
import { classifyChildren, extractAbyssCommentThreads, stripLegacyCommentsBlock } from '@/abyssFormat';
import { syncAbyssCommentsToTickTick, useAbyssCommentsApi, type AbyssCommentSyncOptions } from '@/abyssCommentSync';
import { defaultStorePorts } from '@/repositories/defaults';
import { appendContextTags, dedupeTags, stripContextMirrorsFromLine, stripInjectedContextTags } from '@/contextTags';
import { TFile } from 'obsidian';
import type { ITask } from '@/api/types/Task';
import type { LocalTask } from '@/repositories/types';
import type { ITaskItemRecord, ITaskRecord, NewFileMap } from '@/services/NewFileMap';
import { commitVaultText, readNoteForWrite } from '@/sync/vault-io';
import { obsidianNotifier } from '@/ports';
import {
	createNotifierHost,
	executeSyncCommands,
	runNoticeCommands,
} from '@/sync/planners/executor';
import {
	planModificationNotice,
	planParentChangeCommands,
	planProjectGroupMoveErrorNotice,
	planProjectGroupMoveNotice,
	planProjectMoveCommands,
	planRecurringRollNotice,
	planTaskStatusCommands,
} from '@/sync/planners/taskModificationPlanners';
import { rewriteLineExclusiveStage, stripAllStageTags } from '@/listMapping';
import { listMoveSource } from '@/syncScope';
import log from '@/utils/logger';
import ObjectID from 'bson-objectid';
import type { TaskModificationDetector } from '@/sync/vault-push/taskModification/TaskModificationDetector';
import type { TaskModifications } from '@/sync/vault-push/taskModification/types';

/** Apply detected vault→TickTick changes (API update, moves, status, items, comments). */
export class TaskModificationPush {
	/** Surgical one-line rewrite after a push (stage tags / context mirrors). */
	private async writeBackLine(
		this: TaskModificationDetector,
		filepath: string,
		taskId: string,
		transform: (line: string) => string,
		label: string,
	): Promise<void> {
		const liveFile = this.app.vault.getAbstractFileByPath(filepath);
		if (!(liveFile instanceof TFile)) return;
		try {
			const live = await readNoteForWrite(this.app, liveFile);
			const lines = live.split('\n');
			const idx = lines.findIndex(l => l.includes(taskId));
			if (idx < 0) return;
			const nextLine = transform(lines[idx]);
			if (nextLine === lines[idx]) return;
			lines[idx] = nextLine;
			const committed = await commitVaultText(this.app, liveFile, live, lines.join('\n'));
			if (committed.status === 'deferred') log.warn(`${label} write-back deferred`, committed);
		} catch (e) {
			log.warn(`${label} write-back failed`, e);
		}
	}

	/**
	 * Apply detected modifications
	 */
	async applyModifications(
		this: TaskModificationDetector,
		lineTask: ITask,
		savedTask: ITask,
		modifications: TaskModifications,
		filepath: string,
		taskId: string,
		newHash: string,
		taskRecord: ITaskRecord,
		pushSnapshot?: string,
	): Promise<boolean> {
		let modified = false;
		let contextMirrorStripped = false;

		// Preserve timezone
		lineTask.timeZone = savedTask.timeZone;

		// Check for project move
		const moveCheck = await this.checkForTaskMove(taskId, filepath);
		if (moveCheck.moved) {
			await this.handleProjectMove(lineTask, savedTask, moveCheck.oldFilePath, filepath);
			modifications.projectMoved = true;
			modified = true;

			// Immediately persist the new file mapping to DB so subsequent API
			// failures don't leave the local record stale, preventing a sync loop.
			lineTask.lineHash = newHash;
			await this.plugin.taskRepository.upsertTask(lineTask, filepath, Date.now());
		}

		// List move: probe TickTick only when the line and Dexie disagree on list
		// (TP-IDLE-BYID-ZERO). Same projectId → no getTaskById on quiet applyModifications.
		// Residual: local already updated to destination while TT still has the old list
		// (failed prior move) is not covered until another field edit — see #98.
		if (
			!modifications.projectMoved
			&& lineTask.projectId
			&& lineTask.projectId !== savedTask.projectId
		) {
			let remoteProject: string | undefined;
			try {
				const remote = await this.plugin.tickTickRestAPI?.getTaskById(taskId, undefined);
				remoteProject = remote?.projectId;
			} catch (e) { log.warn('list move lookup failed', e); }
			const from = listMoveSource(remoteProject, savedTask.projectId, lineTask.projectId);
			if (from) {
				const moved = await this.plugin.tickTickRestAPI?.moveTaskProject(lineTask, from, lineTask.projectId);
				if (moved) {
					savedTask.projectId = lineTask.projectId;
					modified = true;
				} else {
					log.error(`List move failed for ${taskId}: ${from} -> ${lineTask.projectId}`);
					lineTask.projectId = from;
				}
			}
		}

		// Handle parent change (project-scheme children must land on the projects list, not inbox)
		if (modifications.parentIdModified) {
			if (lineTask.projectId && savedTask.projectId && lineTask.projectId !== savedTask.projectId) {
				await this.plugin.tickTickRestAPI?.moveTaskProject(lineTask, savedTask.projectId, lineTask.projectId);
			}
			await this.handleParentChange(lineTask, savedTask, taskId);
			modified = true;
		}

		// Handle status change (complete/incomplete)
		if (modifications.statusModified) {
			await this.handleStatusChange(lineTask, filepath);
			modified = true;
		}

		// Update task if any content changed
		if (this.hasContentChanges(modifications)) {
			if (await this.skipPushWhenTickTickRenamedVaultLine(lineTask, savedTask, taskId, filepath)) {
				return false;
			}
			// Both sides edited since last sync? merge per field instead of blindly overwriting TickTick.
			let mergedFromRemote = false;
			try {
				const remote = await this.plugin.tickTickRestAPI?.getTaskById(taskId, savedTask.projectId);
				if (remote) {
					const r = mergeTask(savedTask as never, lineTask as never, remote as never);
					mergedFromRemote = r.taken.length + r.conflicts.length > 0;
					if (r.taken.length) log.info(`Merged TickTick-side change(s) ${r.taken.join(', ')} into ${taskId}`);
					if (r.conflicts.length) {
						const note = conflictNote(r.conflicts, new Date());
						lineTask.content = [lineTask.content, note].filter(Boolean).join('\n');
						log.warn(`Edit conflict on ${taskId}: kept Obsidian, saved TickTick version as note`, r.conflicts);
					}
				}
			} catch (e) { log.warn('merge check failed', e); }
			savedTask.modifiedTime = this.plugin.dateMan?.formatDateToISO(new Date());
			const saveDateHolder = lineTask.dateHolder;
			// Preserve reminder fields from saved task when the line task lacks
			// them (and the user didn't explicitly clear/change them with `⏰ off`
			// or a new `⏰` value).
			if (!modifications.remindersModified) {
				this.plugin.taskParser?.preserveReminders(lineTask, savedTask);
			}
			if (!lineTask.repeatFlag && savedTask.repeatFlag) {
				lineTask.repeatFlag = savedTask.repeatFlag;
			}
			// BUG-NOTE-BODY-WIPE: do not POST empty content/desc unless the vault note
			// was intentionally cleared (no child region / Abyss `- >` removed).
			if (!modifications.notesModified) {
				lineTask.content = savedTask.content ?? '';
				lineTask.desc = savedTask.desc ?? '';
			} else if (
				!(lineTask.content ?? '')
				&& !(lineTask.desc ?? '')
				&& ((savedTask.content ?? '') || (savedTask.desc ?? ''))
			) {
				const childLines = taskRecord.taskLines ?? [];
				if (childLines.length > 0 && this.settings.snapshot().abyssTasksFormat) {
					const hasDesc = classifyChildren(childLines).includes('desc');
					if (!hasDesc) {
						// Upstream delimiter / non-`- >` children: parser yields empty body;
						// do not wipe TickTick note on incidental sync.
						lineTask.content = savedTask.content ?? '';
						lineTask.desc = savedTask.desc ?? '';
						modifications.notesModified = false;
					}
				}
			}
			if (useAbyssCommentsApi()) {
				lineTask.content = stripLegacyCommentsBlock(lineTask.content ?? '');
				lineTask.desc = stripLegacyCommentsBlock(lineTask.desc ?? '');
			}
			if (this.settings.snapshot().syncNoteContextTags && this.settings.snapshot().abyssTasksFormat) {
				// AF-PROJ-NO-NOTE-MIRROR: a flat project task has no parentId, so
				// resolve its project note from `project/<slug>` as well.
				const projectNotePath = this.plugin.projectScheme?.noteForContext?.(lineTask);
				const base = (lineTask.tags ?? []).filter(t => {
					const l = t.toLowerCase();
					return !l.startsWith('note-') && !l.startsWith('proj-');
				});
				lineTask.tags = dedupeTags(
					appendContextTags(stripInjectedContextTags(base), { filePath: filepath, projectNotePath }),
				);
				// The parser already drops injected mirrors, so compare the raw line to the
				// payload: a mirror that was not re-added is stale on the vault line.
				const rawMirrors = (taskRecord.task?.match(/#(?:note|proj)[/-][^\s#]+/g) ?? [])
					.map(t => t.slice(1));
				const kept = new Set(lineTask.tags.map(t => t.replace(/^#/, '').trim().toLowerCase()));
				contextMirrorStripped = rawMirrors.some(t => !kept.has(t.toLowerCase()));
			}
			const updatedTask = await this.plugin.tickTickRestAPI?.updateTask(lineTask) as ITask;
			updatedTask.dateHolder = saveDateHolder;
			updatedTask.lineHash = newHash;

			const targetPath: string | undefined = modifications.projectMoved ? filepath : undefined;
			await this.plugin.taskRepository.upsertTask(updatedTask, targetPath, Date.now());
			if (!targetPath) await this.plugin.taskRepository.markVaultInSync?.(updatedTask.id);
			modified = true;
			// show merged TickTick values / conflict note in the note right away
			if (mergedFromRemote) {
				// make the pull step treat TickTick as newer so the line is re-rendered with merged values
				const fresh = { ...updatedTask, modifiedTime: '2000-01-01T00:00:00.000+0000', dateHolder: undefined } as unknown as ITask;
				this.plugin.dateMan?.addDateHolderToTask(fresh, undefined);
				await this.plugin.taskRepository.upsertTask(fresh, targetPath, Date.now());
				const liveFile = this.app.vault.getAbstractFileByPath(filepath);
				let live = pushSnapshot;
				if (liveFile instanceof TFile) {
					try { live = await readNoteForWrite(this.app, liveFile); } catch (error) { log.debug('merge live read failed', error); }
				}
				if (pushSnapshot != null && live !== pushSnapshot) {
					log.info(`Skipping merge write-back of ${filepath}: the note changed after the push started`);
				} else {
					try { await this.plugin.fileOperation?.synchronizeToVault(filepath, [fresh], true); } catch (e) { log.warn('merge write-back failed', e); }
				}
			}

			this.notifyUserOfChanges(taskId, modifications);
		}

		// Update hash even if no API call was made
		if (!modified && newHash !== savedTask.lineHash) {
			lineTask.lineHash = newHash;
			await this.plugin.taskRepository.upsertTask(lineTask, undefined, Date.now());
			await this.plugin.taskRepository.markVaultInSync?.(lineTask.id);
		}

				// AF-GTD-TAG-ADD: surgical strip of rival stage tags (keeps Abyss chip order for the rest).
		// UX-STATUS-MAP: strip all #gtd stage tags when checkbox status is SoT for lists.
		const exclusive = lineTask as ITask & {
			__exclusiveStageRewrite?: boolean;
			__exclusiveStageWinner?: string;
			__stripStageTagsRewrite?: boolean;
		};
		if (exclusive.__stripStageTagsRewrite || (exclusive.__exclusiveStageRewrite && exclusive.__exclusiveStageWinner)) {
			const maps = this.settings.snapshot().tagListMappings;
			await this.writeBackLine(
				filepath,
				taskId,
				exclusive.__stripStageTagsRewrite
					? line => stripAllStageTags(line, maps)
					: line => rewriteLineExclusiveStage(line, maps, exclusive.__exclusiveStageWinner!),
				'exclusive-stage',
			);
		}
		if (contextMirrorStripped) {
			await this.writeBackLine(filepath, taskId, stripContextMirrorsFromLine, 'context-mirror');
		}

		if (useAbyssCommentsApi()) {
			const projectId = lineTask.projectId || savedTask.projectId;
			if (projectId) {
				try {
					const commentOpts = await this.abyssCommentSyncOptions(
						taskId,
						taskRecord.taskLines ?? [],
						savedTask.lineHash,
						newHash,
					);
					const commentPushed = await syncAbyssCommentsToTickTick(
						this.plugin.tickTickRestAPI,
						taskId,
						projectId,
						taskRecord.taskLines ?? [],
						savedTask.content,
						{ ...commentOpts, remoteCommentCount: savedTask.commentCount },
					);
					if (commentPushed) modified = true;
				} catch (e) {
					log.warn('Abyss comment API sync failed', taskId, e);
				}
			}
		}

		return modified;
	}

	/**
	 * TickTick renames arrive via delta etag, not a getTaskById on every quiet line
	 * (docs/TICKTICK_DELTA_API.md §3.2). Returning false keeps comment sync on the
	 * unchanged-hash path. A line whose hash matches Dexie is not pushed.
	 */
	async abyssCommentSyncOptions(
		this: TaskModificationDetector,
		taskId: string,
		taskLines: string[],
		savedLineHash: string | undefined,
		newLineHash: string,
	): Promise<AbyssCommentSyncOptions | undefined> {
		if (!savedLineHash || !newLineHash || newLineHash === savedLineHash) return undefined;
		if (extractAbyssCommentThreads(taskLines).length > 0) return undefined;
		const maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);
		if (!maps.length) return undefined;
		return { obsidianRemovedCommentBullets: true };
	}

	async skipPushWhenTickTickRenamedVaultLine(
		this: TaskModificationDetector,
		_lineTask: ITask,
		_savedTask: ITask,
		_taskId: string,
		_filepath: string,
	): Promise<boolean> {
		return false;
	}

	/**
	 * Check if task moved to a different file/project
	 */
	async checkForTaskMove(this: TaskModificationDetector, taskId: string, currentPath: string): Promise<{
		moved: boolean;
		oldFilePath: string
	}> {
		const oldFilePath = await this.plugin.fileMetadataService.getFilepathForTask(taskId);
		const moved = !!(oldFilePath && oldFilePath !== currentPath);
		return { moved, oldFilePath: oldFilePath || '' };
	}

	/**
	 * Handle task moving between projects/files
	 * Also checks if project groups differ and moves file if necessary
	 */
	async handleProjectMove(this: TaskModificationDetector, newTask: ITask, oldTask: ITask, oldPath: string, newPath: string): Promise<void> {
		const commands = planProjectMoveCommands(newTask, oldTask, oldPath, newPath);
		await executeSyncCommands(commands, {
			...createNotifierHost(obsidianNotifier),
			moveTaskProject: async (task, from, to) => {
				await this.plugin.tickTickRestAPI?.moveTaskProject(task, from, to);
			},
		});

		const message = `Task ${newTask.id} moved from ${oldPath} to ${newPath}`;
		log.debug(message);
	}

	/**
	 * Handle moving a task's file when its project group changes
	 * @param task - The updated task with new projectId
	 * @param localTask - The local task record with current file path
	 */
	async handleProjectGroupMove(this: TaskModificationDetector, task: ITask, localTask: LocalTask): Promise<void> {
		if (!this.folderSyncService) {
			return;
		}

		try {
			const oldPath = localTask.file;
			if (!oldPath) { return; }

			// Get the new folder path based on task's new project
			const newFolderPath = await this.folderSyncService.getFolderPathForTask(task);

			// Extract filename from old path
			const filename = oldPath.split('/').pop() || 'Unknown.md';

			// Move the file
			const newPath = await this.folderSyncService.moveFileToProjectFolder(
				oldPath,
				newFolderPath,
				filename
			);

			if (newPath) {
				const message = `Task ${task.id} file moved from ${oldPath} to ${newPath} due to project group change`;
				runNoticeCommands(planProjectGroupMoveNotice(task.id, oldPath, newPath), obsidianNotifier);
				log.info(message);
			}
		} catch (error) {
			log.error(`Error handling project group move for task ${task.id}:`, error);
			runNoticeCommands(planProjectGroupMoveErrorNotice(error), obsidianNotifier);
		}
	}

	/**
	 * Handle task parent change (subtask hierarchy)
	 */
	async handleParentChange(this: TaskModificationDetector, lineTask: ITask, savedTask: ITask, taskId: string): Promise<void> {
		const oldParent = await this.plugin.taskRepository.loadTaskById(savedTask.parentId);
		const newParent = await this.plugin.taskRepository.loadTaskById(lineTask.parentId);
		const commands = planParentChangeCommands(
			taskId,
			savedTask,
			lineTask,
			oldParent?.title || 'none',
			newParent?.title || 'none',
		);
		await executeSyncCommands(commands, {
			...createNotifierHost(obsidianNotifier),
			moveTaskParent: async (id, oldParentId, newParentId, projectId) => {
				await this.plugin.tickTickRestAPI?.moveTaskParent(id, oldParentId, newParentId, projectId);
			},
		});

		const message = `Task ${taskId} parent changed from "${oldParent?.title || 'none'}" to "${newParent?.title || 'none'}"`;
		log.debug(message);
	}

	/**
	 * Handle task status change (complete/incomplete)
	 */
	async handleStatusChange(this: TaskModificationDetector, lineTask: ITask, filepath?: string): Promise<void> {
		if (lineTask.status != 0 && lineTask.repeatFlag && filepath && await this.rollRecurring(lineTask, filepath)) return;
		await executeSyncCommands(planTaskStatusCommands(lineTask), {
			...createNotifierHost(obsidianNotifier),
			closeTask: async (id, projectId) => {
				await this.plugin.tickTickRestAPI?.CloseTask(id, projectId);
				await this.plugin.taskRepository.closeTask(id);
			},
			openTask: async (id, projectId) => {
				await this.plugin.tickTickRestAPI?.OpenTask(id, projectId);
				await this.plugin.taskRepository.reopenTask(id);
			},
		});
	}

	/** Completed a recurring task: move TickTick to the next date (API close would end the series). */
	async rollRecurring(this: TaskModificationDetector, lineTask: ITask, filepath: string): Promise<boolean> {
		const api = this.plugin.tickTickRestAPI;
		const remote = await api?.getTaskById(lineTask.id, lineTask.projectId);
		const base = remote?.dueDate || remote?.startDate;
		const next = nextOccurrence(remote?.repeatFlag, base);
		if (!remote || !base || !next) return false;
		const delta = new Date(next.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')).getTime() - new Date(base.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')).getTime();
		const shift = (d?: string) => d ? new Date(new Date(d.replace(/([+-]\d{2})(\d{2})$/, '$1:$2')).getTime() + delta).toISOString().replace('Z', '+0000') : d;
		const upd = { ...remote, status: 0, dueDate: shift(remote.dueDate), startDate: shift(remote.startDate), completedTime: undefined } as ITask;
		const saved = await api?.updateTask(upd) as ITask;
		const f = this.app.vault.getAbstractFileByPath(filepath);
		if (f instanceof TFile) {
			const snapshot = await readNoteForWrite(this.app, f);
			const lines = snapshot.split('\n');
			const fl = fencedLines(lines);
			const i = lines.findIndex((l, j) => !fl.has(j) && l.includes(`ticktick_id:: ${lineTask.id}`));
			if (i >= 0) {
				const [open, done] = rollRecurringLines(lines[i], base, next, remote.timeZone);
				lines.splice(i, 1, open, done);
				await commitVaultText(this.app, f, snapshot, lines.join('\n'));
			}
		}
		if (saved) { this.plugin.dateMan?.addDateHolderToTask(saved, undefined); await this.plugin.taskRepository.upsertTask(saved, filepath, Date.now()); }
		runNoticeCommands(planRecurringRollNotice(next), obsidianNotifier);
		return true;
	}

	/**
	 * Notify user of what changed
	 */
	notifyUserOfChanges(this: TaskModificationDetector, taskId: string, modifications: TaskModifications): void {
		const commands = planModificationNotice(taskId, modifications);
		runNoticeCommands(commands, obsidianNotifier);
		const message = commands[0]?.type === 'notice' ? commands[0].message : `Task ${taskId} updated`;
		if (this.settings.snapshot().debugMode) {
			log.debug(message);
		}
	}

	/**
	 * Check for task item (sub-task) modifications
	 */
	async checkTaskItemModification(this: TaskModificationDetector, lineText: string, fileMap: NewFileMap, lineNumber: number | undefined): Promise<boolean> {
		if (!this.plugin.taskParser?.isMarkdownTask(lineText)) {
			return false;
		}

		const lineItemId = this.plugin.taskParser.getLineItemId(lineText);
		let currentObject: ITaskItemRecord | undefined;

		if (lineItemId) {
			currentObject = fileMap.getTaskItemRecord(lineItemId);
		} else if (lineNumber !== undefined) {
			currentObject = fileMap.getTaskItemRecordByLine(lineNumber);
		}

		if (!currentObject) {
			log.warn('Item not found in file map:', lineText);
			return false;
		}

		if (!currentObject.parentId || currentObject.parentId === '' || currentObject.parentId.length < 1) {
			return false;
		}

		const parentID = currentObject.parentId;
		const itemId = currentObject.ID;
		let modified = false;

		const newItem = this.plugin.taskParser?.taskFromLine(lineText);
		const parentTask = await this.plugin.taskRepository.loadTaskById(parentID);

		if (parentTask && parentTask.items) {
			if (itemId) {
				// Existing item - check for modifications
				const oldItem = parentTask.items.find((item) => item.id == itemId);
				if (oldItem) {
					if (oldItem.title.trim() != newItem!.description.trim() ||
						oldItem.status != (newItem!.status ? 2 : 0)) {
						oldItem.title = newItem!.description.trim();
						oldItem.status = newItem!.status ? 2 : 0;
						modified = true;
					}
				} else {
					// Item ID not found - force add it
					log.warn('Item', newItem, 'not found in parent items. Forcibly adding...');
					parentTask.items.push({
						id: itemId,
						title: newItem!.description,
						status: newItem!.status ? 2 : 0
					});
					modified = true;
				}
			} else {
				// New item - generate ID and add
				const Oid = ObjectID();
				const OidHexString = Oid.toHexString();
				parentTask.items.push({
					id: OidHexString,
					title: newItem!.description,
					status: newItem!.status ? 2 : 0
				});

				// CRITICAL: Get the file from fileMap, not from active workspace
				const filepath = fileMap.getFilePath();
				const file = this.app.vault.getAbstractFileByPath(filepath);
			if (!(file instanceof TFile)) { return false; }

				if (file && lineNumber !== undefined) {
					try {
						const fileContent = await readNoteForWrite(this.app, file);
						const lines = fileContent.split('\n');
						if (lines[lineNumber] !== lineText) {
							log.info(`Deferring item id write in ${filepath}: the line changed`);
						} else {
							const updated = lines.slice();
							updated[lineNumber] = `${lineText} %%${OidHexString}%%`;
							await commitVaultText(this.app, file, fileContent, updated.join('\n'));
						}
					} catch (error) {
						log.error(`Error updating item in file ${filepath}:`, error);
					}
				}
				modified = true;
			}
		} else {
			return false;
		}

		// Update parent task if modified
		if (modified) {
			try {
				const updatedTask = await this.plugin.tickTickRestAPI?.updateTask(parentTask);
				if (updatedTask) {
					await this.plugin.taskRepository.upsertTask(updatedTask, undefined, Date.now());
					await this.plugin.taskRepository.markVaultInSync?.(updatedTask.id);
				}
			} catch (error) {
				log.error('Error updating parent task:', error);
			}
		}

		return modified;
	}

	/**
	 * Check if a task's project changed to a different project group
	 * If so, trigger file movement to the new project group's folder
	 * @param task - The updated task from TickTick
	 * @param localTask - The local task record from database
	 */
	async checkForProjectGroupChange(this: TaskModificationDetector, task: ITask, localTask: LocalTask): Promise<void> {
		// Only check if folder organization is enabled
		if (!this.settings.snapshot().keepProjectFolders) {
			return;
		}

		// Don't move unassociated files
		if (!this.folderSyncService) {
			return;
		}

		const shouldManage = await this.folderSyncService.shouldManageFile(localTask.file ?? undefined);
		if (!shouldManage) {
			log.debug(`File ${localTask.file} is user-managed, skipping project group change check`);
			return;
		}

		try {
			// Check if projects are in different groups
			const groupsAreDifferent = await this.folderSyncService.projectsInDifferentGroups(
				localTask.task.projectId,
				task.projectId
			);

			if (groupsAreDifferent) {
				log.info(`Task ${task.id} moved to different project group`);
				await this.handleProjectGroupMove(task, localTask);
			}
		} catch (error) {
			log.error(`Error checking for project group change for task ${task.id}:`, error);
		}
	}
}
