import { db } from '@/db/dexie';
import type { JournalEntry } from '@/db/schema';
import { obsidianSettingsPort, type SettingsPort } from '@/ports';
import log from '@/utils/logger';
import { addPhaseMs } from '@/sync/perf';

const PRUNE_INTERVAL = 10;

let writeCount = 0;

export function logSyncEvent(
	deviceId: string,
	action: string,
	details?: unknown,
	settings: SettingsPort = obsidianSettingsPort,
) {
	void persistEntry({ timestamp: Date.now(), deviceId, action, details }, settings);
}

async function persistEntry(entry: Omit<JournalEntry, "id">, settings: SettingsPort) {
	if (!db?.journal) return;
	const started = performance.now();
	try {
		await db.journal.add(entry);
		writeCount++;
		if (writeCount % PRUNE_INTERVAL === 0) {
			await pruneOldEntries(settings);
		}
	} catch (e) {
		log.warn("[TickTickSync] Failed to persist journal entry", e);
	} finally {
		addPhaseMs('journal', performance.now() - started);
	}
}

async function pruneOldEntries(settings: SettingsPort) {
	try {
		const days = settings.get('journalRetentionDays');
		const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
		await db.journal.where("timestamp").below(cutoff).delete();
	} catch (e) {
		log.warn("[TickTickSync] Failed to prune journal entries", e);
	}
}

export async function getSyncJournal(): Promise<JournalEntry[]> {
	if (!db?.journal) return [];
	return db.journal.orderBy("id").reverse().toArray();
}

export async function clearJournal(): Promise<void> {
	if (!db?.journal) return;
	await db.journal.clear();
}
