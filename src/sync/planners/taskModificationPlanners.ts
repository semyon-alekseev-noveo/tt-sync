/**
 * ARCH-6 (#374) — pure planners for vault→TickTick task modification notices/commands.
 * No Obsidian, vault, API or settings imports.
 */
import type { ITask } from '@/api/types/Task';
import type { TaskModifications } from '@/sync/vault-push/taskModification/types';
import {
	formatTaskCreatedNotice,
	formatTaskCreateSkippedNotice,
	formatTaskReattachedNotice,
} from '@/ui/notices/taskLifecycleNotices';
import { formatTtGoneDetachNotice } from '@/sync/massDeleteGuard';
import { noticeCommand, type SyncCommand } from './commands';

export function planModificationNotice(taskId: string, modifications: TaskModifications): SyncCommand[] {
	const changes: string[] = [];
	if (modifications.titleModified) changes.push('content');
	if (modifications.statusModified) changes.push('status');
	if (modifications.datesModified) changes.push('dates');
	if (modifications.tagsModified) changes.push('tags');
	if (modifications.projectMoved) changes.push('project');
	if (modifications.priorityModified) changes.push('priority');
	if (modifications.parentIdModified) changes.push('parent');
	if (modifications.taskItemsModified) changes.push('items');
	if (modifications.notesModified) changes.push('notes');
	return [noticeCommand(`Task ${taskId} updated: ${changes.join(', ')}`)];
}

export function planProjectMoveCommands(
	newTask: ITask,
	oldTask: ITask,
	oldPath: string,
	newPath: string,
): SyncCommand[] {
	return [
		{
			type: 'moveTaskProject',
			task: newTask,
			fromProject: oldTask.projectId,
			toProject: newTask.projectId,
		},
		noticeCommand(`Task ${newTask.id} moved from ${oldPath} to ${newPath}`, 'info', 5000),
	];
}

export function planProjectGroupMoveNotice(taskId: string, oldPath: string, newPath: string): SyncCommand[] {
	return [noticeCommand(
		`Task ${taskId} file moved from ${oldPath} to ${newPath} due to project group change`,
		'info',
		5000,
	)];
}

export function planProjectGroupMoveErrorNotice(error: unknown): SyncCommand[] {
	const detail = error instanceof Error ? error.message : 'Unknown error';
	return [noticeCommand(`Error moving task file: ${detail}`, 'error')];
}

export function planParentChangeCommands(
	taskId: string,
	savedTask: ITask,
	lineTask: ITask,
	oldParentTitle: string,
	newParentTitle: string,
): SyncCommand[] {
	return [
		{
			type: 'moveTaskParent',
			taskId,
			oldParentId: savedTask.parentId,
			newParentId: lineTask.parentId,
			projectId: lineTask.projectId,
		},
		noticeCommand(
			`Task ${taskId} parent changed from "${oldParentTitle}" to "${newParentTitle}"`,
			'info',
			5000,
		),
	];
}

export function planTaskStatusCommands(task: Pick<ITask, 'id' | 'projectId' | 'status'>): SyncCommand[] {
	const action = task.status !== 0
		? { type: 'closeTask' as const, taskId: task.id, projectId: task.projectId }
		: { type: 'openTask' as const, taskId: task.id, projectId: task.projectId };
	return [action, noticeCommand(`Task ${task.id} status updated`)];
}

export function planRecurringRollNotice(next: string): SyncCommand[] {
	return [noticeCommand(`Recurring task rolled to ${next.slice(0, 10)}`)];
}

export function planNewTaskCreatedNotice(orphan: boolean, title: string, id: string): SyncCommand[] {
	return [noticeCommand(orphan
		? formatTaskReattachedNotice(title, id)
		: formatTaskCreatedNotice(title, id))];
}

export function planNewTaskSkippedNotice(
	title: string,
	reason: 'ambiguous-orphans' | 'already-linked-same-title',
): SyncCommand[] {
	return [noticeCommand(formatTaskCreateSkippedNotice(title, reason), 'warn', 10000)];
}

export function planNewTaskErrorNotice(error: unknown, createdRemote: boolean): SyncCommand[] {
	const detail = error instanceof Error ? error.message : String(error);
	return [noticeCommand(
		createdRemote
			? `TickTick task created but vault marker/hash update failed: ${detail}`
			: `Failed to add task to TickTick: ${detail}. The task was not modified.`,
		'error',
		8000,
	)];
}

export function planTtGoneDetachNotice(count: number): SyncCommand[] {
	return [noticeCommand(formatTtGoneDetachNotice(count), 'info', 10000)];
}

export function planDetachWriteCommands(args: {
	taskId: string;
	filepath: string;
	snapshot: string;
	next: string;
	notify: boolean;
}): SyncCommand[] {
	const commands: SyncCommand[] = [];
	if (args.next !== args.snapshot) {
		commands.push({ type: 'write', filepath: args.filepath, text: args.next });
		if (args.notify) commands.push(...planTtGoneDetachNotice(1));
	}
	return commands;
}
