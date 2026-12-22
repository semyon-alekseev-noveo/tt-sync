/** Store port: `files` table metadata (ARCH-2 #378). */
import type { LocalFile } from '@/repositories/types';

export interface FileRepositoryPort {
	getFile(path: string): Promise<LocalFile | undefined>;
	getAllFiles(): Promise<LocalFile[]>;
	upsertFile(path: string, defaultProjectId?: string): Promise<void>;
	deleteFile(path: string): Promise<void>;
	updateFilePath(oldPath: string, newPath: string): Promise<void>;
	/** Update arbitrary fields (e.g. `managedByPlugin`) or create the row. */
	updateFile(path: string, changes: Partial<LocalFile>): Promise<void>;
	putFile(row: LocalFile): Promise<void>;
}
