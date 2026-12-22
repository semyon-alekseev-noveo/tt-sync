/** Default Dexie-backed store adapters for sync modules (ARCH-2 #378). */
import { TaskRepository } from '@/repositories/TaskRepository';
import { SyncMetaRepository } from '@/repositories/SyncMetaRepository';
import { DexieFileRepository } from '@/repositories/FileRepository';
import { DexieProjectRepository } from '@/repositories/ProjectRepository';
import { DexieCommentMapRepository } from '@/repositories/CommentMapRepository';
import { DexieJournalRepository } from '@/repositories/JournalRepository';
import { DexieTagRepository } from '@/repositories/TagRepository';
import { DexieUnitOfWork } from '@/repositories/UnitOfWork';
import type {
	CommentMapRepositoryPort,
	FileRepositoryPort,
	JournalRepositoryPort,
	ProjectRepositoryPort,
	SyncMetaPort,
	TagRepositoryPort,
	TaskRepositoryPort,
	UnitOfWorkPort,
} from '@/repositories/ports';

export interface StorePorts {
	tasks: TaskRepositoryPort;
	files: FileRepositoryPort;
	projects: ProjectRepositoryPort;
	comments: CommentMapRepositoryPort;
	journal: JournalRepositoryPort;
	tags: TagRepositoryPort;
	meta: SyncMetaPort;
	uow: UnitOfWorkPort;
}

export function createStorePorts(): StorePorts {
	return {
		tasks: new TaskRepository(),
		files: new DexieFileRepository(),
		projects: new DexieProjectRepository(),
		comments: new DexieCommentMapRepository(),
		journal: new DexieJournalRepository(),
		tags: new DexieTagRepository(),
		meta: new SyncMetaRepository(),
		uow: new DexieUnitOfWork(),
	};
}

export const defaultStorePorts: StorePorts = createStorePorts();
