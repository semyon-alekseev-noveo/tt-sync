/**
 * QA-5 (#384) — every test that reads production source via `readFileSync`
 * must be explicitly classified in docs/source-reading-tests.allowlist.json.
 * Architecture guards live under src/test/architecture/; contract guards
 * cover wiring/copy/layout that cannot be exercised through a component harness yet.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC_ROOT = join(__dirname, '../..');
const REPO_ROOT = join(SRC_ROOT, '..');
const ALLOWLIST_PATH = join(REPO_ROOT, 'docs', 'source-reading-tests.allowlist.json');
const SELF = 'src/test/architecture/sourceReadingAllowlist.test.ts';
const SOURCE_READ = /\breadFileSync\s*\(/;

function testFiles(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, entry.name);
		if (entry.isDirectory()) testFiles(p, out);
		else if (entry.name.endsWith('.test.ts')) out.push(p);
	}
	return out;
}

function sourceReadingTests(): string[] {
	return testFiles(SRC_ROOT)
		.map(f => relative(REPO_ROOT, f).replaceAll('\\', '/'))
		.filter(rel => rel !== SELF)
		.filter(rel => SOURCE_READ.test(readFileSync(join(REPO_ROOT, rel), 'utf8')))
		.sort();
}

describe('QA-5 source-reading test allowlist', () => {
	it('only allowlisted test files read production source', () => {
		const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8')) as {
			files?: { path: string; category: string; rationale: string }[];
		};
		const entries = allowlist.files ?? [];
		const allowed = new Set(entries.map(e => e.path));
		const found = sourceReadingTests();
		const unlisted = found.filter(f => !allowed.has(f));
		const stale = [...allowed].filter(f => !found.includes(f));
		expect(unlisted, 'classify the test or convert it to a behavior test').toEqual([]);
		expect(stale, 'remove stale entries from docs/source-reading-tests.allowlist.json').toEqual([]);
	});

	it('every allowlist entry has a valid category and rationale', () => {
		const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8')) as {
			files?: { path: string; category: string; rationale: string }[];
		};
		for (const entry of allowlist.files ?? []) {
			expect(['architecture', 'contract']).toContain(entry.category);
			expect(entry.rationale.trim().length).toBeGreaterThan(10);
		}
	});

	it('architecture guards live under src/test/architecture/', () => {
		const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8')) as {
			files?: { path: string; category: string }[];
		};
		for (const entry of allowlist.files ?? []) {
			if (entry.category === 'architecture') {
				expect(entry.path.startsWith('src/test/architecture/'), entry.path).toBe(true);
			}
		}
	});
});
