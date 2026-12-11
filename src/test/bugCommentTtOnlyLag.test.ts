/**
 * BUG-COMMENT-TT-ONLY-LAG (#348).
 *
 * A TT-side comment added together with a title/tag edit was not pulled on the first
 * Synchronize: the delta task row carried a stale `commentCount` (0), so the "probe
 * comments only on count mismatch" rule skipped `getTaskComments`. The comment arrived
 * only after an unrelated vault edit.
 *
 * Fix: a task that is already behind for another field probes comments regardless of a
 * matching/stale count. Idle tasks (not behind, counts match) still skip the GET.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { shouldProbeTaskComments } from '@/sync/vault-pull/vaultLineBehind';

describe('BUG-COMMENT-TT-ONLY-LAG probe rule', () => {
	it('probes when the task is behind even if the stale count matches the vault', () => {
		// The live repro: title changed (behind), TT has 1 comment, delta count stale 0,
		// vault has 0 threads. Must probe or the comment is invisible.
		expect(
			shouldProbeTaskComments({ behind: true, commentCount: 0, vaultThreads: 0, vaultDupKeys: false }),
		).toBe(true);
	});

	it('still skips a genuinely idle task (not behind, counts match)', () => {
		expect(
			shouldProbeTaskComments({ behind: false, commentCount: 0, vaultThreads: 0, vaultDupKeys: false }),
		).toBe(false);
		expect(
			shouldProbeTaskComments({ behind: false, commentCount: 2, vaultThreads: 2, vaultDupKeys: false }),
		).toBe(false);
	});

	it('does not probe a behind local edit whose remote count is unknown', () => {
		// TP-IDLE-ZERO: local-only edits have no remote commentCount; no GET.
		expect(
			shouldProbeTaskComments({ behind: true, commentCount: undefined, vaultThreads: 0, vaultDupKeys: false }),
		).toBe(false);
	});

	it('keeps the original probe reasons', () => {
		expect(
			shouldProbeTaskComments({ behind: false, commentCount: 2, vaultThreads: 0, vaultDupKeys: false }),
		).toBe(true);
		expect(
			shouldProbeTaskComments({ behind: false, commentCount: undefined, vaultThreads: 1, vaultDupKeys: false }),
		).toBe(true);
		expect(
			shouldProbeTaskComments({ behind: false, commentCount: 1, vaultThreads: 1, vaultDupKeys: true }),
		).toBe(true);
	});

	it('vaultLineBehind uses the shared rule', () => {
		const src = readFileSync(join(__dirname, '../sync/vault-pull/vaultLineBehind.ts'), 'utf8');
		expect(src).toContain('shouldProbeTaskComments({');
		expect(src).not.toMatch(/const shouldProbeComments =\s*\n?\s*commentCountMismatch/);
	});
});
