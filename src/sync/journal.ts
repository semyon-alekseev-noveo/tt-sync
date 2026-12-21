import { defaultStorePorts, type StorePorts } from '@/repositories/defaults';
import type { JournalEntry } from '@/repositories/types';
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
	stores: Pick<StorePorts, 'journal'> = defaultStorePorts,
) {
	void persistEntry({ timestamp: Date.now(), deviceId, action, details }, settings, stores.journal);
}

async function persistEntry(
	entry: Omit<JournalEntry, "id">,
	settings: SettingsPort,
	journal: StorePorts['journal'],
) {
	if (!journal) return;
	const started = performance.now();
	try {
		await journal.add(entry);
		writeCount++;
		if (writeCount % PRUNE_INTERVAL === 0) {
			await pruneOldEntries(settings, journal);
		}
	} catch (e) {
		log.warn("[TickTickSync] Failed to persist journal entry", e);
	} finally {
		addPhaseMs('journal', performance.now() - started);
	}
}

async function pruneOldEntries(settings: SettingsPort, journal: StorePorts['journal']) {
	try {
		const days = settings.get('journalRetentionDays');
		const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
		await journal.pruneBefore(cutoff);
	} catch (e) {
		log.warn("[TickTickSync] Failed to prune journal entries", e);
	}
}

export async function getSyncJournal(stores: Pick<StorePorts, 'journal'> = defaultStorePorts): Promise<JournalEntry[]> {
	return stores.journal.listNewestFirst();
}

export async function clearJournal(stores: Pick<StorePorts, 'journal'> = defaultStorePorts): Promise<void> {
	await stores.journal.clear();
}
