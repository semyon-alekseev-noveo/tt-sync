/**
 * ARCH-6 (#374) — planning modules stay pure: no Obsidian, notices, vault or API.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const PLANNERS_DIR = join(process.cwd(), 'src', 'sync', 'planners');
const FORBIDDEN = /\bnew\s+Notice\b|from\s+['"]obsidian['"]|\bgetSettings\b|\bupdateSettings\b|\btickTickRestAPI\b|\bcommitVaultText\b|\breadNoteForWrite\b|\bapp\.vault\b/;

function sourceFiles(dir: string): string[] {
	const out: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name);
		if (entry.isDirectory()) out.push(...sourceFiles(path));
		else if (entry.name.endsWith('.ts')) out.push(path);
	}
	return out;
}

describe('ARCH-6 planner purity guard', () => {
	it('sync/planners has no Notice/Obsidian/vault/API side effects', () => {
		const offenders: string[] = [];
		for (const file of sourceFiles(PLANNERS_DIR)) {
			const text = readFileSync(file, 'utf8');
			if (FORBIDDEN.test(text)) offenders.push(relative(process.cwd(), file));
		}
		expect(offenders, `forbidden effect in planner:\n${offenders.join('\n')}`).toEqual([]);
	});
});
