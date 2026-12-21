/**
 * Explicit multi-table transaction boundary (ARCH-2 #378).
 * Sync/services call this instead of reaching for `db.transaction` directly.
 */
export type StoreTable =
	| 'tasks'
	| 'meta'
	| 'mappings'
	| 'projects'
	| 'projectGroups'
	| 'files'
	| 'tags'
	| 'journal'
	| 'taskCommentMaps';

export interface UnitOfWorkPort {
	run<T>(tables: readonly StoreTable[], fn: () => Promise<T>): Promise<T>;
}
