/**
 * UX-MODAL-COPY — the deletion prompts must state the action in plain words.
 *
 * Live finding (Step 8, AF-4, 2.0.100): the modal worked, but the lead used
 * internal codenames (PullStripVault / PushDeleteTT / DetachMarker), the
 * destructive button said “Apply once” without a count, and the timeout Notice
 * always claimed 15 s even when the timer was longer (deletionPromptTimeoutMs).
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
	deletionCountLabel,
	guardReasonText,
	REBIND_BUTTON_DESC,
	REBIND_VAULT_WIPE_HINT,
	SYNC_DISCREPANCY_APPLY_LABEL,
	SYNC_DISCREPANCY_CONFIRM_LEAD,
	SYNC_DISCREPANCY_MODAL_LEAD,
	SYNC_DISCREPANCY_SKIP_LABEL,
} from '@/sync/massDeleteGuard';
import { deletionPromptSeconds, deletionPromptTimeoutMs } from '@/modals/TaskDeletionModal';

describe('UX-MODAL-COPY', () => {
	it('leads with what happens, without internal codenames', () => {
		const lead = `${SYNC_DISCREPANCY_MODAL_LEAD} ${SYNC_DISCREPANCY_CONFIRM_LEAD}`.toLowerCase();
		expect(lead).toContain('nothing has been deleted');
		expect(lead).not.toMatch(/pullstrip|pushdeletet|detachmarker|identity work|wipe candidates/);
	});

	it('names the destructive action and its count', () => {
		expect(SYNC_DISCREPANCY_APPLY_LABEL).toBe('Delete in TickTick');
		expect(deletionCountLabel(1)).toBe('Delete 1 task in TickTick');
		expect(deletionCountLabel(3)).toBe('Delete 3 tasks in TickTick');
		expect(SYNC_DISCREPANCY_SKIP_LABEL.toLowerCase()).toMatch(/don.?t delete/);
		expect(REBIND_BUTTON_DESC.toLowerCase()).toContain('link');
		expect(REBIND_VAULT_WIPE_HINT.toLowerCase()).toContain('delete in ticktick');
	});

	it('reports the timeout the timer actually uses, not the 15 s floor', () => {
		expect(deletionPromptSeconds(500)).toBe(Math.round(deletionPromptTimeoutMs(500) / 1000));
		expect(deletionPromptSeconds(500)).toBeGreaterThan(15);
	});

	it('TaskDeletionModal wires the count label and the real timeout', () => {
		const src = readFileSync(join(__dirname, '../modals/TaskDeletionModal.ts'), 'utf8');
		expect(src).toContain('deletionCountLabel(count)');
		expect(src).toContain('deletionPromptSeconds(count)');
		expect(src).not.toMatch(/PROMPT_TIMEOUT_MS\.value\s*\/\s*1000/);
		expect(src).toContain('result = false');
	});

	it('guard reasons are human in the UI; the report keeps the raw code', () => {
		expect(guardReasonText('threshold')).toContain('threshold');
		expect(guardReasonText('empty-dexie')).toContain('cache');
		const modal = readFileSync(join(__dirname, '../modals/MassDeleteGuardModal.ts'), 'utf8');
		expect(modal).toContain('guardReasonText(this.decision.reason)');
		const guard = readFileSync(join(__dirname, '../sync/massDeleteGuard.ts'), 'utf8');
		expect(guard).toContain('`- Reason: ${input.decision.reason}`');
	});
});
