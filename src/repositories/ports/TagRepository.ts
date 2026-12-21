/** Store port: tags cache (ARCH-2 #378). */
import type { ITag } from '@/api/types/Tag';
import type { LocalTag } from '@/repositories/types';

export interface TagRepositoryPort {
	getAllTags(): Promise<LocalTag[]>;
	replaceTags(tags: ITag[]): Promise<void>;
	putTag(tag: ITag): Promise<void>;
}
