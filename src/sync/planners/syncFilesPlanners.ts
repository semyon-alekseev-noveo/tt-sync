/**
 * ARCH-6 (#374) — pure planners for syncFilesPass notices.
 */
import { noticeCommand, type SyncCommand } from './commands';

export function planDuplicateLineNotice(path: string, ids: readonly string[]): SyncCommand[] {
	return [noticeCommand(
		`TickTickSync: duplicated task line(s) in ${path} detached from ${ids.join(', ')} — they will sync as new tasks.`,
		'warn',
		8000,
	)];
}

export function planCancelDuplicateResolutionNotice(): SyncCommand[] {
	return [noticeCommand(
		'Sync aborted. Please fix duplicates manually in metadata to prevent data corruption.',
		'error',
		10000,
	)];
}

export function planDuplicateCheckErrorNotice(error: unknown): SyncCommand[] {
	const detail = error instanceof Error ? error.message : String(error);
	return [noticeCommand(`Duplicate check failed: ${detail}`, 'error', 5000)];
}

export function planTasksNotFoundNotice(): SyncCommand[] {
	return [noticeCommand('Tasks not found on TickTick will not be deleted.', 'info', 5000)];
}
