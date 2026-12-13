import { App, Modal, Setting } from 'obsidian';
import type { MigrationPlan } from '@/projectAsTagMigration';

/** Dry-run summary for the one-time project-as-tag migration. Resolves true to apply. */
export class ProjectAsTagMigrationModal extends Modal {
	private resolvePromise!: (value: boolean) => void;

	constructor(app: App, private plan: MigrationPlan) {
		super(app);
	}

	onOpen() {
		const { titleEl, contentEl } = this;
		const detach = this.plan.tasks.filter(t => t.detachFrom).length;
		const moves = this.plan.tasks.filter(t => t.moveTo).length;
		const tagOnly = this.plan.tasks.filter(t => !t.detachFrom && !t.moveTo).length;

		titleEl.setText('Migrate projects to tags');
		contentEl.createEl('p', {
			text: 'One-time migration to the GTD model: project tasks become flat, linked by project/<slug>, '
				+ 'stage tags become lists, and the inbox tag is removed. A JSON backup is written first.',
		});
		contentEl.createEl('p', {
			text: `${this.plan.tasks.length} task(s) will be updated: `
				+ `${detach} project child(ren) flattened, ${moves} list move(s), ${tagOnly} tag-only change(s).`,
		});

		const listEl = contentEl.createDiv({ attr: { style: 'max-height: 320px; overflow-y: auto; margin: 10px 0;' } });
		for (const task of this.plan.tasks.slice(0, 25)) {
			const row = new Setting(listEl).setName(task.title);
			const target = task.moveTo ? ` → ${task.moveTo.name}` : '';
			row.setDesc(`${task.reasons.join(', ')}${target}`);
		}
		if (this.plan.tasks.length > 25) {
			listEl.createEl('p', { text: `…and ${this.plan.tasks.length - 25} more.` });
		}

		if (this.plan.warnings.length) {
			contentEl.createEl('p', { text: 'Warnings (these tasks are left as is):' });
			const warnEl = contentEl.createEl('ul');
			for (const w of this.plan.warnings.slice(0, 10)) warnEl.createEl('li', { text: w });
			if (this.plan.warnings.length > 10) warnEl.createEl('li', { text: `…and ${this.plan.warnings.length - 10} more.` });
		}

		const buttons = new Setting(contentEl);
		buttons.addButton(btn => {
			btn.setButtonText(`Migrate ${this.plan.tasks.length} task(s)`);
			btn.buttonEl.addClass('mod-cta');
			btn.onClick(() => {
				this.resolvePromise(true);
				this.close();
			});
		});
		buttons.addButton(btn => {
			btn.setButtonText('Cancel');
			btn.onClick(() => {
				this.resolvePromise(false);
				this.close();
			});
		});
	}

	onClose() {
		this.titleEl.empty();
		this.contentEl.empty();
		super.onClose();
	}

	showModal(): Promise<boolean> {
		this.open();
		return new Promise(resolve => (this.resolvePromise = resolve));
	}
}
