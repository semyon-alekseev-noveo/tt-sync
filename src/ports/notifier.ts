/**
 * ARCH-1 (#377) — narrow notifier port for sync phases/services.
 *
 * Production code calls `info/warn/error` instead of constructing `new Notice`.
 * The real adapter lives at the edge and wraps Obsidian's `Notice`; tests can
 * pass a fake implementation without mocking Obsidian.
 */
import { Notice } from 'obsidian';

export interface NotifierPort {
	info(message: string, duration?: number): void;
	warn(message: string, duration?: number): void;
	error(message: string, duration?: number): void;
}

function show(message: string, duration?: number): void {
	if (duration === undefined) new Notice(message);
	else new Notice(message, duration);
}

/** Real Obsidian adapter (copy/timing preserved: one Notice per call). */
export const obsidianNotifier: NotifierPort = {
	info: show,
	warn: show,
	error: show,
};
