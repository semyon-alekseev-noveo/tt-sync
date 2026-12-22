/** Dexie adapter for {@link JournalRepositoryPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import type { JournalRepositoryPort } from '@/repositories/ports/JournalRepository';
import type { JournalEntry } from '@/repositories/types';

export class DexieJournalRepository implements JournalRepositoryPort {
	async add(entry: Omit<JournalEntry, 'id'>): Promise<number> {
		if (!db?.journal) return 0;
		return db.journal.add(entry);
	}

	async pruneBefore(cutoff: number): Promise<number> {
		if (!db?.journal) return 0;
		return db.journal.where('timestamp').below(cutoff).delete();
	}

	async listNewestFirst(): Promise<JournalEntry[]> {
		if (!db?.journal) return [];
		return db.journal.orderBy('id').reverse().toArray();
	}

	async clear(): Promise<void> {
		if (!db?.journal) return;
		await db.journal.clear();
	}
}
