import { isUnfinishedCapture } from '@/projectScheme';

/** Quiet period before an open note is pushed. Short enough to feel responsive, long enough to avoid a half-typed `%%`. */
export const ACTIVE_FILE_PUSH_DEBOUNCE_MS = 5000;
/** Abyss / vault.modify writers do not half-type `%%` — shorter so DnD stage checks need no full Synchronize. */
export const ABYSS_VAULT_MODIFY_PUSH_MS = 1200;

export interface ActiveFilePushContext {
	hasToken: boolean;
	syncRunning: boolean;
	inScope: boolean;
	isMarkdown: boolean;
	caretLine: number | null;
	caretIsTask: boolean;
	caretTitle: string;
	caretRaw: string;
}

/**
 * Whether a debounced push of the active file is safe, and which lines to leave alone.
 * The caret line is skipped only while it is still an unfinished capture. Other lines
 * (including a parent whose comment child just changed) are pushed.
 */
export interface ActiveFilePushPlan {
	push: boolean;
	skipLines: number[];
	/** The quiet period already elapsed, but a sync is running. Run the push when it ends. */
	retryAfterSync: boolean;
}

export function planActiveFilePush(ctx: ActiveFilePushContext): ActiveFilePushPlan {
	if (!ctx.hasToken || !ctx.inScope || !ctx.isMarkdown) {
		return { push: false, skipLines: [], retryAfterSync: false };
	}
	if (ctx.syncRunning) {
		return { push: false, skipLines: [], retryAfterSync: true };
	}
	const skipLines: number[] = [];
	if (ctx.caretLine != null && ctx.caretIsTask && isUnfinishedCapture(ctx.caretTitle, ctx.caretRaw)) {
		skipLines.push(ctx.caretLine);
	}
	return { push: true, skipLines, retryAfterSync: false };
}

/**
 * BUG-COMMENT-ABYSS-VIEW: Abyss Tasks (and any non-markdown-editor writer) fires vault.modify
 * but not workspace editor-change. The debounced open-note push must still be scheduled.
 */
export function shouldNotifyPushOnVaultModify(ctx: {
	hasToken: boolean;
	isMarkdown: boolean;
	inScope: boolean;
}): boolean {
	return !!(ctx.hasToken && ctx.isMarkdown && ctx.inScope);
}

/** One timer per note. A new keystroke resets it. Optional `ms` overrides the default quiet period. */
export function createActiveFilePushScheduler(opts: {
	debounceMs: number;
	push: (filepath: string) => void;
}): { notify: (filepath: string, ms?: number) => void; dispose: () => void } {
	let timer: ReturnType<typeof setTimeout> | undefined;
	return {
		notify(filepath: string, ms?: number) {
			if (timer !== undefined) clearTimeout(timer);
			timer = setTimeout(() => {
				timer = undefined;
				opts.push(filepath);
			}, ms ?? opts.debounceMs);
		},
		dispose() {
			if (timer !== undefined) clearTimeout(timer);
			timer = undefined;
		},
	};
}
