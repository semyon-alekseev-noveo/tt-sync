/**
 * ARCH-7 (#373) — services and sync depend on capability ports or the
 * `TickTickRestAPI` facade, never on the monolithic `@/api` client directly.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(process.cwd(), 'src');
const DIRECT_API_IMPORT = /from\s+['"](?:@\/api|@\/api\/index)['"]/;

function sourceFiles(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...sourceFiles(path));
		else if (entry.name.endsWith('.ts') || entry.name.endsWith('.svelte')) out.push(path);
	}
	return out;
}

describe('ARCH-7 API boundary', () => {
	it('services and sync do not import @/api or @/api/index directly', () => {
		const offenders: string[] = [];
		for (const scope of ['services', 'sync']) {
			for (const file of sourceFiles(join(SRC, scope))) {
				const text = readFileSync(file, 'utf8');
				if (DIRECT_API_IMPORT.test(text)) offenders.push(relative(process.cwd(), file));
			}
		}
		expect(offenders, `import @/api from:\n${offenders.join('\n')}`).toEqual([]);
	});

	it('only the adapter layer imports @/api or @/api/index', () => {
		const offenders: string[] = [];
		for (const file of sourceFiles(SRC)) {
			const rel = relative(SRC, file).replace(/\\/g, '/');
			if (rel.startsWith('api/') || rel.startsWith('providers/') || rel.startsWith('test/')) continue;
			const text = readFileSync(file, 'utf8');
			if (DIRECT_API_IMPORT.test(text)) offenders.push(rel);
		}
		expect(offenders, `import @/api from:\n${offenders.join('\n')}`).toEqual([]);
	});
});
