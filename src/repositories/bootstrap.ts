/** Database bootstrap exposed through repositories (ARCH-2 #378). */
import { initDB as initDexieDB } from '@/db/dexie';
import { migrateFromDataJson, type OldDataJson } from '@/db/migrations';
import { clearLocalSyncDatabase, type ClearLocalSyncResult } from '@/db/clearLocalSyncDatabase';

export async function initializeStore(): Promise<void> {
	await initDexieDB();
}

/** Legacy `data.json` → Dexie rows (used by `settingsDataMigrate`). */
export function migrateLegacyDataJson(data: OldDataJson) {
	return migrateFromDataJson(data);
}

/** Wipe local sync tables (used by Reset in settings UI). */
export function clearLocalSyncStore(): Promise<ClearLocalSyncResult> {
	return clearLocalSyncDatabase();
}
