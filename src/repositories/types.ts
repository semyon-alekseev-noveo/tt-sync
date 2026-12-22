/**
 * Domain row types re-exported for sync/services (ARCH-2 #378).
 * Consumers outside `src/db/**` and `src/repositories/**` import types here,
 * keeping Dexie/schema as an implementation detail.
 */
export type {
	DBData,
	DeviceInfo,
	JournalEntry,
	LocalFile,
	LocalProject,
	LocalProjectGroup,
	LocalTag,
	LocalTask,
	SyncMeta,
	TaskCommentMap,
	TaskFileMapping,
} from '@/db/schema';
