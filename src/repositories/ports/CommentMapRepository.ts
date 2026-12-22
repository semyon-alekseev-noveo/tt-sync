/** Store port: task comment maps (ARCH-2 #378). */
import type { TaskCommentMap } from '@/repositories/types';

export interface CommentMapRepositoryPort {
	listCommentMapsForTask(taskId: string): Promise<TaskCommentMap[]>;
	listAllCommentMaps(): Promise<TaskCommentMap[]>;
	upsertCommentMap(row: TaskCommentMap): Promise<void>;
	deleteCommentMap(id: string): Promise<void>;
	deleteCommentMapsForTask(taskId: string): Promise<void>;
}
