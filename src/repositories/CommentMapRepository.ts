/** Dexie adapter for {@link CommentMapRepositoryPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import {
	deleteCommentMap,
	deleteCommentMapsForTask,
	listCommentMapsForTask,
	upsertCommentMap,
} from '@/db/taskCommentMaps';
import type { CommentMapRepositoryPort } from '@/repositories/ports/CommentMapRepository';
import type { TaskCommentMap } from '@/repositories/types';

export class DexieCommentMapRepository implements CommentMapRepositoryPort {
	listCommentMapsForTask(taskId: string): Promise<TaskCommentMap[]> {
		return listCommentMapsForTask(taskId);
	}

	listAllCommentMaps(): Promise<TaskCommentMap[]> {
		return db.taskCommentMaps.toArray();
	}

	upsertCommentMap(row: TaskCommentMap): Promise<void> {
		return upsertCommentMap(row);
	}

	deleteCommentMap(id: string): Promise<void> {
		return deleteCommentMap(id);
	}

	deleteCommentMapsForTask(taskId: string): Promise<void> {
		return deleteCommentMapsForTask(taskId);
	}
}
