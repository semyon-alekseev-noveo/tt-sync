/**
 * ARCH-6 (#374) — typed commands/events returned by pure sync planners.
 * Planners never touch Obsidian, vault files, API clients or settings.
 */
import type { ITask } from '@/api/types/Task';

export type SyncNoticeLevel = 'info' | 'warn' | 'error';

export interface NoticeCommand {
	type: 'notice';
	level: SyncNoticeLevel;
	message: string;
	timeout?: number;
}

export interface CreateTaskCommand {
	type: 'createTask';
	task: ITask;
}

export interface UpdateTaskCommand {
	type: 'updateTask';
	task: ITask;
}

export interface DeleteTaskCommand {
	type: 'deleteTask';
	taskId: string;
	projectId: string;
}

export interface CloseTaskCommand {
	type: 'closeTask';
	taskId: string;
	projectId: string;
}

export interface OpenTaskCommand {
	type: 'openTask';
	taskId: string;
	projectId: string;
}

export interface MoveTaskProjectCommand {
	type: 'moveTaskProject';
	task: ITask;
	fromProject: string;
	toProject: string;
}

export interface MoveTaskParentCommand {
	type: 'moveTaskParent';
	taskId: string;
	oldParentId: string;
	newParentId: string;
	projectId: string;
}

export interface DetachCommand {
	type: 'detach';
	taskId: string;
	filepath: string;
}

export interface WriteCommand {
	type: 'write';
	filepath: string;
	text: string;
}

export interface ReloadCommand {
	type: 'reload';
	filepath?: string;
}

export type SyncCommand =
	| NoticeCommand
	| CreateTaskCommand
	| UpdateTaskCommand
	| DeleteTaskCommand
	| CloseTaskCommand
	| OpenTaskCommand
	| MoveTaskProjectCommand
	| MoveTaskParentCommand
	| DetachCommand
	| WriteCommand
	| ReloadCommand;

export function noticeCommand(
	message: string,
	level: SyncNoticeLevel = 'info',
	timeout?: number,
): NoticeCommand {
	return timeout === undefined
		? { type: 'notice', level, message }
		: { type: 'notice', level, message, timeout };
}
