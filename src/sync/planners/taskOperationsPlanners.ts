/**
 * ARCH-6 (#374) — pure planners for TaskOperationsService notices.
 */
import { noticeCommand, type SyncCommand } from './commands';

export function planTaskClosedNotice(taskId: string): SyncCommand[] {
	return [noticeCommand(`Task ${taskId} is closed.`)];
}

export function planTaskReopenedNotice(taskId: string): SyncCommand[] {
	return [noticeCommand(`Task ${taskId} is reopened.`)];
}

export function planBackupSavedNotice(filename: string): SyncCommand[] {
	return [noticeCommand(`TickTick backup saved: ${filename}`)];
}

export function planBackupErrorNotice(error: unknown): SyncCommand[] {
	const detail = error instanceof Error ? error.message : String(error);
	return [noticeCommand(`An error occurred while creating TickTick backup: ${detail}`, 'error', 5000)];
}
