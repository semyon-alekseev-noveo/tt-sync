/**
 * BUG-COMMENT-TT-ONLY-WRITE-SKIP (#348 follow-up).
 *
 * Live re-proof on 2.0.101 (AF-6, pilot): a TickTick task with a changed title and
 * one TT-only comment pulled the title but **not** the comment. The write trace
 * showed `reason: "behindComments"` (the #349 probe ran), yet the note had no
 * comment line.
 *
 * Cause: `preparePersistNetwork` asks `canSkipAbyssCommentNetwork`; its slice-4
 * short-circuit returned `true` for "empty vault + no maps" **regardless of a
 * known positive `remoteCommentCount`**, so `_apiComments` was never attached
 * before the line was built.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { canSkipAbyssCommentNetwork } from '@/abyssCommentSync';

describe('BUG-COMMENT-TT-ONLY-WRITE-SKIP', () => {
	it('empty vault + known positive count must NOT skip the Comments GET', () => {
		expect(canSkipAbyssCommentNetwork([], [], 1)).toBe(false);
		expect(canSkipAbyssCommentNetwork([], [], 3)).toBe(false);
	});

	it('empty vault + zero/unknown count still skips (TP-IDLE-ZERO preserved)', () => {
		expect(canSkipAbyssCommentNetwork([], [], 0)).toBe(true);
		expect(canSkipAbyssCommentNetwork([], [], undefined)).toBe(true);
		expect(canSkipAbyssCommentNetwork(['\t- > description only'], [], undefined)).toBe(true);
	});

	it('preparePersistNetwork still consults the predicate before skipping', () => {
		const src = readFileSync(join(__dirname, '../fileOperation.ts'), 'utf8');
		expect(src).toContain('canSkipAbyssCommentNetwork(taskLines, mapsBefore, commentCount)');
		expect(src).toMatch(/if \(idleSkip\) \{[\s\S]{0,200}continue;/);
	});
});
