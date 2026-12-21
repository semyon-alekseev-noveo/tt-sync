/** Dexie adapter for {@link FileRepositoryPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import { deleteFile, getAllFiles, getFile, updateFilePath, upsertFile } from '@/db/files';
import type { FileRepositoryPort } from '@/repositories/ports/FileRepository';
import type { LocalFile } from '@/repositories/types';

export class DexieFileRepository implements FileRepositoryPort {
	getFile(path: string): Promise<LocalFile | undefined> {
		return getFile(path);
	}

	getAllFiles(): Promise<LocalFile[]> {
		return getAllFiles();
	}

	upsertFile(path: string, defaultProjectId?: string): Promise<void> {
		return defaultProjectId === undefined
			? upsertFile(path)
			: upsertFile(path, defaultProjectId);
	}

	deleteFile(path: string): Promise<void> {
		return deleteFile(path);
	}

	updateFilePath(oldPath: string, newPath: string): Promise<void> {
		return updateFilePath(oldPath, newPath);
	}

	async updateFile(path: string, changes: Partial<LocalFile>): Promise<void> {
		const existing = await db.files.get(path);
		if (existing) {
			await db.files.update(path, changes);
		} else {
			await db.files.put({ path, ...changes });
		}
	}

	async putFile(row: LocalFile): Promise<void> {
		await db.files.put(row);
	}
}
