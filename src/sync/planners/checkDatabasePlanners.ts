/**
 * ARCH-6 (#374) — pure planners for checkDatabase notices.
 */
import { noticeCommand, type SyncCommand } from './commands';

export function planRemovedDeletedFilesNotice(count: number): SyncCommand[] {
	return [noticeCommand(`Removed ${count} non-existent file(s) from the local sync cache.`)];
}

export function planOrphanAddedNotice(total: number, wrote: number, dexieOnly: number): SyncCommand[] {
	return [noticeCommand(
		`Added ${total} orphaned task(s) (${wrote} to vault lines, ${dexieOnly} cache-only).`,
		'info',
		8000,
	)];
}

export function planOrphanDeletedNotice(count: number): SyncCommand[] {
	return [noticeCommand(`Deleted ${count} orphaned task(s) from TickTick.`)];
}

export function planDetachedMarkersNotice(count: number): SyncCommand[] {
	return [noticeCommand(
		`TickTickSync: detached ${count} gone-from-TT marker(s) (text kept). Same as Synchronize.`,
		'info',
		8000,
	)];
}

export function planRebindFailedNotice(): SyncCommand[] {
	return [noticeCommand('TickTickSync: Rebind failed — nothing deleted. See console.', 'error', 8000)];
}

export function planCheckCompletedNotice(): SyncCommand[] {
	return [noticeCommand('Local sync cache check completed.')];
}
