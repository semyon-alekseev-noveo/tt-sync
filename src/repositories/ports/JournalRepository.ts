/** Store port: sync journal (ARCH-2 #378). */
import type { JournalEntry } from '@/repositories/types';

export interface JournalRepositoryPort {
	add(entry: Omit<JournalEntry, 'id'>): Promise<number>;
	pruneBefore(cutoff: number): Promise<number>;
	listNewestFirst(): Promise<JournalEntry[]>;
	clear(): Promise<void>;
}
