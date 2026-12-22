/** Dexie adapter for {@link UnitOfWorkPort} (ARCH-2 #378). */
import { db } from '@/db/dexie';
import type { StoreTable, UnitOfWorkPort } from '@/repositories/ports/UnitOfWork';

export class DexieUnitOfWork implements UnitOfWorkPort {
	async run<T>(tables: readonly StoreTable[], fn: () => Promise<T>): Promise<T> {
		if (!tables.length) return fn();
		const dexieTables = tables.map(name => db[name]);
		return db.transaction('rw', dexieTables, fn);
	}
}
