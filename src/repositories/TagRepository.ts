/** Dexie adapter for {@link TagRepositoryPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import type { ITag } from '@/api/types/Tag';
import type { TagRepositoryPort } from '@/repositories/ports/TagRepository';
import type { LocalTag } from '@/repositories/types';

export class DexieTagRepository implements TagRepositoryPort {
	async getAllTags(): Promise<LocalTag[]> {
		return db.tags.toArray();
	}

	async replaceTags(tags: ITag[]): Promise<void> {
		await db.tags.clear();
		if (tags.length > 0) {
			await db.tags.bulkPut(tags.map(tag => ({ name: tag.name, tag })));
		}
	}

	async putTag(tag: ITag): Promise<void> {
		await db.tags.put({ name: tag.name, tag });
	}
}
