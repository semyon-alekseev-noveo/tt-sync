/**
 * ARCH-2 (#378) — Dexie is an implementation detail of `src/db/**` and
 * `src/repositories/**`. Direct `@/db/*` imports elsewhere are allowlisted
 * only while they shrink (see docs/db-boundary.allowlist.json).
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';

const SRC_ROOT = join(__dirname, '../..');
const ALLOWLIST_PATH = join(SRC_ROOT, '..', 'docs', 'db-boundary.allowlist.json');
const DB_IMPORT = /['"]@\/db\//;

function scan(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'test') continue;
			if (entry.name === 'db' && dir === SRC_ROOT) continue;
			if (entry.name === 'repositories' && dir === SRC_ROOT) continue;
			scan(p, out);
		} else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
			out.push(p);
		}
	}
	return out;
}

function violations(): string[] {
	return scan(SRC_ROOT)
		.filter(f => DB_IMPORT.test(readFileSync(f, 'utf8')))
		.map(f => relative(SRC_ROOT, f).replaceAll('\\', '/'))
		.sort();
}

describe('ARCH-2 Dexie boundary', () => {
	it('only src/db and src/repositories import @/db modules (allowlist shrinks)', () => {
		const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8')) as {
			files?: { path: string; reason: string }[];
		};
		const allowed = new Set((allowlist.files ?? []).map(f => f.path));
		const found = violations();
		const unlisted = found.filter(f => !allowed.has(f));
		const stale = [...allowed].filter(f => !found.includes(f));
		expect(unlisted, 'route this file through a repository port or document the slice').toEqual([]);
		expect(stale, 'remove migrated files from docs/db-boundary.allowlist.json').toEqual([]);
	});

	it('src/sync and src/services have no direct @/db imports', () => {
		const found = violations();
		expect(found.filter(f => f.startsWith('sync/') || f.startsWith('services/'))).toEqual([]);
	});
});
