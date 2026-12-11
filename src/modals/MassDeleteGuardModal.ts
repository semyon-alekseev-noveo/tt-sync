import { App, Modal, Notice, Setting } from 'obsidian';
import { deletionPromptTimeoutMs } from '@/modals/TaskDeletionModal';
import {
	canOfferRematch,
	formatPlannedDeletionLabel,
	guardReasonText,
	isRestoreShapedHold,
	previewItems,
	REBIND_BUTTON_DESC,
	REBIND_BUTTON_LABEL,
	REBIND_VAULT_WIPE_HINT,
	SYNC_DISCREPANCY_APPLY_LABEL,
	SYNC_DISCREPANCY_MODAL_LEAD,
	SYNC_DISCREPANCY_MODAL_TITLE,
	SYNC_DISCREPANCY_REPORT_LABEL,
	SYNC_DISCREPANCY_SKIP_LABEL,
	type GuardDecision,
	type PlannedDeletion,
} from '@/sync/massDeleteGuard';
import { selectResidualDestructivePlanned } from '@/sync/syncIntent';

export type MassDeletePromptChoice = 'apply-once' | 'skip' | 'open-report' | 'rematch';

/**
 * Manual sync only. Timeout skips, same as the single-task deletion dialog:
 * a missed prompt must not delete.
 * UX-SYNC-ONE-FLOW / ARCH-SYNC #259: Sync discrepancies — residual destructives only.
 */
export class MassDeleteGuardModal extends Modal {
	private choice: MassDeletePromptChoice = 'skip';
	private resolvePromise: ((choice: MassDeletePromptChoice) => void) | null = null;

	constructor(
		app: App,
		private readonly decision: GuardDecision,
		/** Full planned bag (Rebind uses Link candidates; DetachMarker drain on Rematch). */
		private readonly items: PlannedDeletion[],
		private readonly previewCount: number,
	) {
		super(app);
	}

	onOpen() {
		const { titleEl, contentEl } = this;
		titleEl.setText(SYNC_DISCREPANCY_MODAL_TITLE);
		// #259 — list residual destructives only (PullStripVault / PushDeleteTT).
		const residual = selectResidualDestructivePlanned(this.items);
		const vaultWipeTt = residual.some(
			item => item.kind === 'task' && item.direction === 'vault-to-ticktick' && item.action === 'delete',
		);
		const restoreShaped = isRestoreShapedHold(this.items);
		contentEl.createEl('p', { text: SYNC_DISCREPANCY_MODAL_LEAD });
		contentEl.createEl('p', {
			text: `${this.decision.taskDeletions} task deletion(s) and ${this.decision.commentDeletions} comment deletion(s) — `
				+ `${this.decision.percent.toFixed(1)}% of ${this.decision.trackedTasks} tracked task(s).`,
		});
		const details = contentEl.createEl('details');
		details.createEl('summary', { text: 'Technical details' });
		details.createEl('p', { text: `Reason: ${guardReasonText(this.decision.reason)}` });
		if (vaultWipeTt) {
			contentEl.createEl('p', { text: REBIND_VAULT_WIPE_HINT });
		}
		const shown = previewItems(residual, this.previewCount);
		const list = contentEl.createEl('ul');
		for (const item of shown) {
			list.createEl('li', { text: formatPlannedDeletionLabel(item) });
		}
		if (residual.length > shown.length) {
			contentEl.createEl('p', { text: `And ${residual.length - shown.length} more. Open details lists all of them.` });
		}
		new Setting(contentEl)
			.addButton(button => {
				button.setButtonText(SYNC_DISCREPANCY_SKIP_LABEL);
				button.onClick(() => this.finish('skip'));
			})
			.addButton(button => {
				button.setButtonText(SYNC_DISCREPANCY_REPORT_LABEL);
				button.onClick(() => this.finish('open-report'));
			});
		if (canOfferRematch(this.items)) {
			new Setting(contentEl)
				.setDesc(REBIND_BUTTON_DESC)
				.addButton(button => {
					button.setButtonText(REBIND_BUTTON_LABEL);
					button.onClick(() => this.finish('rematch'));
				});
		}
		new Setting(contentEl)
			.setDesc(
				restoreShaped
					? 'Not recommended after a restore or reset: it deletes TickTick tasks whose vault marker is missing.'
					: '',
			)
			.addButton(button => {
				button.setButtonText(SYNC_DISCREPANCY_APPLY_LABEL);
				// ID-REBIND-UX: never warn/CTA Apply when vault→TT (restore-shaped) dominates
				if (!restoreShaped) button.setWarning();
				button.onClick(() => this.finish('apply-once'));
			});
	}

	onClose() {
		this.contentEl.empty();
		this.resolvePromise?.(this.choice);
		this.resolvePromise = null;
	}

	show(): Promise<MassDeletePromptChoice> {
		this.open();
		return new Promise(resolve => {
			let done = false;
			const timer = window.setTimeout(() => {
				if (done) return;
				this.choice = 'skip';
				new Notice('TickTickSync: discrepancy dialog closed with no answer. Deletions skipped.', 8000);
				this.close();
			}, deletionPromptTimeoutMs(this.items.length));
			this.resolvePromise = choice => {
				if (done) return;
				done = true;
				window.clearTimeout(timer);
				resolve(choice);
			};
		});
	}

	private finish(choice: MassDeletePromptChoice) {
		this.choice = choice;
		this.close();
	}
}
