/**
 * Store ports for sync layers (TECH-SYNC-MODULARIZATION PR 7 + ARCH-2 #378).
 * Concrete Dexie adapters live in `src/repositories/*`; orchestrator depends on these types.
 */
export type { FileTaskQueriesPort } from '@/repositories/ports/FileTaskQueries';
export type { TaskRepositoryPort } from '@/repositories/ports/TaskRepository';
export type { SyncMetaPort } from '@/repositories/ports/SyncMeta';
export type { FileRepositoryPort } from '@/repositories/ports/FileRepository';
export type { ProjectRepositoryPort } from '@/repositories/ports/ProjectRepository';
export type { CommentMapRepositoryPort } from '@/repositories/ports/CommentMapRepository';
export type { JournalRepositoryPort } from '@/repositories/ports/JournalRepository';
export type { TagRepositoryPort } from '@/repositories/ports/TagRepository';
export type { StoreTable, UnitOfWorkPort } from '@/repositories/ports/UnitOfWork';
