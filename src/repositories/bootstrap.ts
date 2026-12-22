/** Database bootstrap exposed through repositories (ARCH-2 #378). */
import { initDB as initDexieDB } from '@/db/dexie';

export async function initializeStore(): Promise<void> {
	await initDexieDB();
}
