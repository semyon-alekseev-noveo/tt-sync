/**
 * EventHandlerService - Handles all Obsidian events.
 * All reactive sync paths go through `ReactiveSyncDispatcher` (ARCH-4):
 * event source -> dispatch(trigger) -> single gate -> scheduler/defer queue -> handler.
 */
import { App, MarkdownView, TFile, TFolder } from 'obsidian';
import type { PluginContext } from '@/pluginContext';
import { obsidianSettingsPort, type SettingsPort } from '@/ports';
import { isPathInPushScope } from '@/syncScope';
import {
	ABYSS_VAULT_MODIFY_PUSH_MS,
	createActiveFilePushScheduler,
	planActiveFilePush,
} from '@/services/activeFilePush';
import { noteEditorActivity } from '@/services/editorActivity';
import { traceWrite } from '@/services/writeTrace';
import { repairEmptyEditorFromDisk } from '@/sync/vault-io';
import { ReactiveSyncDispatcher, type ReactiveHandlers, type ReactivePayload } from '@/sync/reactiveDispatcher';
import log from '@/utils/logger';

export class EventHandlerService {
	private app: App;
	private plugin: PluginContext;
	private processTimeout?: number;
	private dispatcher: ReactiveSyncDispatcher;
	private activeFilePush: ReturnType<typeof createActiveFilePushScheduler>;

	constructor(
		app: App,
		plugin: PluginContext,
		private readonly settings: SettingsPort = obsidianSettingsPort,
	) {
		this.app = app;
		this.plugin = plugin;
		this.dispatcher = new ReactiveSyncDispatcher({
			get syncRunning() { return plugin.syncRunning; },
			settings: this.settings,
			loadData: () => plugin.loadData() as Promise<{ syncEnabled?: boolean } | null>,
		}, this.buildHandlers());
		this.activeFilePush = createActiveFilePushScheduler({
			debounceMs: 5000,
			push: (filepath) => {
				void this.dispatcher.dispatch('active-file-push', { filepath, source: 'editor' });
			},
		});
	}

	private buildHandlers(): ReactiveHandlers {
		return {
			'editor-change': (payload) => {
				const filepath = payload.filepath;
				if (!filepath) return;
				noteEditorActivity(filepath);
				this.activeFilePush.notify(filepath);
			},
			'vault-modify': async (payload) => {
				const filepath = payload.filepath;
				if (!filepath) return;
				// Abyss Tasks writes via vault.modify while its leaf is focused (no editor-change).
				this.activeFilePush.notify(filepath, ABYSS_VAULT_MODIFY_PUSH_MS);
				// Markdown editor keystrokes: editor-change already debounces; skip immediate
				// new-task scan so a half-typed checkbox is not created.
				if (this.app.workspace.getActiveFile()?.path === filepath) return;
				await this.plugin.service.fullTextNewTaskCheck(filepath);
			},
			'active-file-push': async (payload) => {
				await this.flushActiveFilePush(payload);
			},
			'line-settled': async () => {
				if (!this.plugin.checkModuleClass()) return;
				await this.plugin.lineNumberCheck();
			},
			'checkbox-click': async (payload) => {
				if (!this.plugin.checkModuleClass()) return;
				await this.plugin.checkboxEventhandler(payload.evt as MouseEvent, payload.editor as never);
			},
			'file-create': async (payload) => {
				if (!payload.filepath) return;
				await this.plugin.fileMetadataService?.getFileMetadata(payload.filepath);
			},
			'file-delete': async (payload) => {
				if (!payload.filepath) return;
				const updated = await this.plugin.service.deletedFileCheck(payload.filepath);
				if (updated) await this.plugin.saveSettings();
			},
			'file-rename': async (payload) => {
				if (!payload.filepath || !payload.oldPath) return;
				const updated = await this.plugin.service.renamedFileCheck(payload.filepath, payload.oldPath);
				if (updated) await this.plugin.saveSettings();
			},
		};
	}

	/**
	 * Register all event handlers
	 */
	registerAll(): void {
		this.registerKeyboardEvents();
		this.registerClickEvents();
		this.registerEditorChangeEvents();
		this.registerFileEvents();
		this.registerWorkspaceEvents();
	}

	private activeFilepath(): string | undefined {
		return this.app.workspace.getActiveFile()?.path
			?? (this.app.workspace.activeEditor?.file as { path?: string } | undefined)?.path;
	}

	/**
	 * Register keyboard event handlers
	 */
	private registerKeyboardEvents(): void {
		this.plugin.registerDomEvent(document, 'keyup', async (evt: KeyboardEvent) => {
			const editor = this.app.workspace.activeEditor?.editor;
			if (!editor || !editor.hasFocus()) {
				return;
			}

			// Handle arrow key navigation
			if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(evt.key)) {
				await this.dispatcher.dispatch('line-settled', { filepath: this.activeFilepath() });
			}

			// BUG-OPENNOTE-DELETE-CONFIRM / UX-SYNC-ONE-FLOW: do not call deletedTaskCheck
			// on Delete/Backspace. That opened Sync discrepancies Confirm (PushDeleteTT)
			// while editing. Vault→TT deletes wait for manual Synchronize.
		});
	}

	/**
	 * Register click event handlers
	 */
	private registerClickEvents(): void {
		this.plugin.registerDomEvent(document, 'click', async (evt: MouseEvent) => {
			const target = evt.target as HTMLInputElement | null;
			const editor = this.app.workspace.activeEditor?.editor;
			const filepath = this.activeFilepath();

			await this.dispatcher.dispatch('line-settled', { filepath });

			// Handle checkbox clicks
			if (target && target.type === 'checkbox') {
				await this.dispatcher.dispatch('checkbox-click', { evt, editor, filepath });
			}
		});
	}

	/**
	 * Register editor change events
	 */
	private registerEditorChangeEvents(): void {
		// Creating a task while the caret is still on the line grabs half-typed text (`%%`).
		// After the user pauses, push the open note except that unfinished line.
		// vault 'modify' still ignores the active file so keystrokes do not push immediately.
		this.plugin.registerEvent(
			this.app.workspace.on('editor-change', (_editor, info) => {
				const filepath = info?.file?.path;
				if (!filepath) return;
				void this.dispatcher.dispatch('editor-change', { filepath });
			}),
		);
	}

	private async flushActiveFilePush(payload: ReactivePayload): Promise<void> {
		const filepath = payload.filepath;
		if (!filepath) return;
		// BUG-COMMENT-ABYSS-VIEW: do not require getActiveFile() === filepath. Abyss view
		// (and switching leaves before the 5s quiet period) still need the notified path pushed.
		const file = this.app.vault.getAbstractFileByPath(filepath);
		if (!(file instanceof TFile)) return;
		const active = this.app.workspace.getActiveFile();
		const isActive = active?.path === filepath;
		const editor = isActive ? this.app.workspace.activeEditor?.editor : undefined;
		const caretLine = editor ? editor.getCursor().line : null;
		const caretRaw = editor && caretLine != null ? editor.getLine(caretLine) : '';
		const parser = this.plugin.taskParser;
		const caretIsTask = !!(parser && caretRaw && parser.isMarkdownTask(caretRaw));
		const caretTitle = caretIsTask ? (parser.getTaskContentFromLineText(caretRaw.trimStart()) ?? '') : '';
		const plan = planActiveFilePush({
			hasToken: !!this.settings.get('token'),
			syncRunning: !!this.plugin.syncRunning,
			inScope: isPathInPushScope(filepath),
			isMarkdown: this.plugin.fileOperation?.isMarkdownFile(file.name) ?? filepath.endsWith('.md'),
			caretLine,
			caretIsTask,
			caretTitle,
			caretRaw,
		});
		if (plan.retryAfterSync) {
			// Gate normally defers before the handler; keep direct/edge replays safe.
			this.dispatcher.defer('active-file-push', { filepath, source: payload.source });
			traceWrite(this.app, 'flushActiveFilePush', filepath, 'defer', { reason: 'syncRunning' });
			return;
		}
		if (!plan.push) return;
		// Markdown editor caret → identifiedOnly. Abyss leaf / no editor → full comment sweep.
		const identifiedOnly = !!(isActive && editor);
		traceWrite(this.app, 'flushActiveFilePush', filepath, 'push', {
			reason: identifiedOnly ? 'push' : 'push-abyss-or-background',
			caretLine,
		});
		try {
			await this.plugin.service?.pushSettledActiveFile(filepath, plan.skipLines, { identifiedOnly });
		} catch (error) {
			log.warn('Active file push failed', filepath, error);
		}
	}

	/**
	 * Register file events (create, delete, rename, modify)
	 */
	private registerFileEvents(): void {
		// Create event - ensure new files are registered in metadata
		this.plugin.registerEvent(
			this.app.vault.on('create', async (file) => {
				if (file instanceof TFolder) return;
				// Register the file in metadata so it can be scanned for tasks
				if (this.plugin.fileOperation.isMarkdownFile(file.name)) {
					await this.dispatcher.dispatch('file-create', { filepath: file.path });
				} else {
					log.debug('non markdown file detected.', file.name);
				}
			})
		);

		// Delete event
		this.plugin.registerEvent(
			this.app.vault.on('delete', async (file) => {
				if (file instanceof TFolder) return;
				await this.dispatcher.dispatch('file-delete', { filepath: file.path });
			})
		);

		// Rename event
		this.plugin.registerEvent(
			this.app.vault.on('rename', async (file, oldPath) => {
				if (file instanceof TFolder) return;
				await this.dispatcher.dispatch('file-rename', { filepath: file.path, oldPath });
			})
		);

		// Modify event
		this.plugin.registerEvent(
			this.app.vault.on('modify', async (file) => {
				try {
					if (!this.plugin.fileOperation.isMarkdownFile(file.path)) {
						log.debug('on modify non markdown file detected.', file.path);
						return;
					}
					await this.dispatcher.dispatch('vault-modify', { filepath: file.path });
				} catch (error) {
					log.error('An error occurred while modifying the file: ', error);
				}
			})
		);
	}

	/**
	 * Register workspace events
	 */
	private registerWorkspaceEvents(): void {
		const repairIfEmpty = (file: unknown) => {
			if (!(file instanceof TFile) || file.extension !== 'md') return;
			window.setTimeout(() => { void repairEmptyEditorFromDisk(this.app, file); }, 0);
		};
		this.plugin.registerEvent(this.app.workspace.on('file-open', repairIfEmpty));
		this.plugin.registerEvent(
			this.app.workspace.on('active-leaf-change', async (leaf) => {
				await this.plugin.setStatusBarText();
				const view = leaf?.view;
				if (view instanceof MarkdownView && view.file) repairIfEmpty(view.file);
			}),
		);
	}

	/**
	 * Cleanup timeouts
	 */
	cleanup(): void {
		if (this.processTimeout) {
			window.clearTimeout(this.processTimeout);
		}
		this.activeFilePush.dispose();
		this.dispatcher.dispose();
	}
}
