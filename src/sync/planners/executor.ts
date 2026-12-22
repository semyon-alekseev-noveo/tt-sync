/**
 * ARCH-6 (#374) — thin executor for planner commands.
 * All I/O, UI and API side effects happen here, not in planners.
 */
import type { ITask } from '@/api/types/Task';
import type { NotifierPort } from '@/ports';
import type { SyncCommand } from './commands';

export interface SyncCommandHost {
	notify(level: 'info' | 'warn' | 'error', message: string, timeout?: number): void;
	createTask?(task: ITask): Promise<unknown>;
	updateTask?(task: ITask): Promise<unknown>;
	deleteTask?(taskId: string, projectId: string): Promise<unknown>;
	closeTask?(taskId: string, projectId: string): Promise<unknown>;
	openTask?(taskId: string, projectId: string): Promise<unknown>;
	moveTaskProject?(task: ITask, fromProject: string, toProject: string): Promise<unknown>;
	moveTaskParent?(taskId: string, oldParentId: string, newParentId: string, projectId: string): Promise<unknown>;
	detach?(taskId: string, filepath: string): Promise<void>;
	write?(filepath: string, text: string): Promise<void>;
	reload?(filepath?: string): void;
}

export function createNotifierHost(notifier: NotifierPort): SyncCommandHost {
	return {
		notify(level, message, timeout) {
			if (level === 'warn') notifier.warn(message, timeout);
			else if (level === 'error') notifier.error(message, timeout);
			else notifier.info(message, timeout);
		},
	};
}

/** Execute only notice commands synchronously (preserves existing call order). */
export function runNoticeCommands(
	commands: readonly SyncCommand[],
	notifier: NotifierPort,
): void {
	for (const command of commands) {
		if (command.type !== 'notice') continue;
		if (command.level === 'warn') notifier.warn(command.message, command.timeout);
		else if (command.level === 'error') notifier.error(command.message, command.timeout);
		else notifier.info(command.message, command.timeout);
	}
}

export async function executeSyncCommands(
	commands: readonly SyncCommand[],
	host: SyncCommandHost,
): Promise<void> {
	for (const command of commands) {
		switch (command.type) {
			case 'notice':
				host.notify(command.level, command.message, command.timeout);
				break;
			case 'createTask':
				await host.createTask?.(command.task);
				break;
			case 'updateTask':
				await host.updateTask?.(command.task);
				break;
			case 'deleteTask':
				await host.deleteTask?.(command.taskId, command.projectId);
				break;
			case 'closeTask':
				await host.closeTask?.(command.taskId, command.projectId);
				break;
			case 'openTask':
				await host.openTask?.(command.taskId, command.projectId);
				break;
			case 'moveTaskProject':
				await host.moveTaskProject?.(command.task, command.fromProject, command.toProject);
				break;
			case 'moveTaskParent':
				await host.moveTaskParent?.(command.taskId, command.oldParentId, command.newParentId, command.projectId);
				break;
			case 'detach':
				await host.detach?.(command.taskId, command.filepath);
				break;
			case 'write':
				await host.write?.(command.filepath, command.text);
				break;
			case 'reload':
				host.reload?.(command.filepath);
				break;
		}
	}
}
