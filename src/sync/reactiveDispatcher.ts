/**
 * ARCH-4 — single reactive-sync dispatcher and kill-switch gate.
 *
 * Every reactive trigger (editor typing/settle, vault.modify, active-file debounce,
 * checkbox click, file create/delete/rename) enters through `dispatch()`:
 * normalized trigger -> gate (token, syncEnabled memory + disk reconcile, scope,
 * syncRunning deferral) -> single scheduler/defer queue -> handler.
 *
 * To add a trigger: add it to `REACTIVE_TRIGGERS` (with spec), add its handler in
 * `EventHandlerService`'s handler map, and dispatch it from the event source.
 * `ReactiveSyncDispatcher` rejects a handler map missing a registered trigger;
 * the reactive-dispatcher guard test also fails if EventHandlerService dispatches
 * an unknown trigger or omits a registered one.
 */
import type { Editor, MarkdownFileInfo } from 'obsidian';
import { obsidianSettingsPort, type SettingsPort } from '@/ports';
import { reconcileSyncEnabledFromDisk } from '@/sync/syncEnabled';
import { isPathInPushScope } from '@/syncScope';
import log from '@/utils/logger';

export type ReactiveTrigger =
	| 'editor-change'
	| 'vault-modify'
	| 'active-file-push'
	| 'line-settled'
	| 'checkbox-click'
	| 'file-create'
	| 'file-delete'
	| 'file-rename';

export interface ReactivePayload {
	filepath?: string;
	oldPath?: string;
	evt?: MouseEvent;
	editor?: Editor;
	info?: MarkdownFileInfo;
	/** Diagnostic origin (editor/vault-modify/vault-internal). */
	source?: string;
}

export interface ReactiveTriggerSpec {
	label: string;
	/** Token is required before any reactive sync work. */
	requiresToken: boolean;
	/**
	 * Payload filepath must pass `isPathInPushScope` before the handler runs.
	 * Keep this off for triggers that only record activity or metadata and rely on
	 * a downstream push trigger (`active-file-push`) or the detector's own scope guard.
	 */
	scope: boolean;
	/** A running Synchronize must not race a reactive handler; replay after it ends. */
	whileSyncRunning: 'defer';
}

export const REACTIVE_TRIGGERS: Readonly<Record<ReactiveTrigger, ReactiveTriggerSpec>> = {
	// Activity tracking must run for every note (typedWithin protects vault writes);
	// the debounced push it schedules is scope-gated at `active-file-push`.
	'editor-change': {
		label: 'Editor typing debounce',
		requiresToken: true,
		scope: false,
		whileSyncRunning: 'defer',
	},
	'vault-modify': {
		label: 'Vault modify (Abyss/background writer)',
		requiresToken: true,
		scope: true,
		whileSyncRunning: 'defer',
	},
	'active-file-push': {
		label: 'Debounced active-file push',
		requiresToken: true,
		scope: true,
		whileSyncRunning: 'defer',
	},
	// `lineNumberCheck` only tracks caret lines and delegates to the detector,
	// which owns the scope guard (same as before ARCH-4).
	'line-settled': {
		label: 'Caret settled on a task line',
		requiresToken: true,
		scope: false,
		whileSyncRunning: 'defer',
	},
	'checkbox-click': {
		label: 'Checkbox click',
		requiresToken: true,
		scope: true,
		whileSyncRunning: 'defer',
	},
	// File lifecycle events maintain Dexie/metadata for the whole vault, not just push scope.
	'file-create': {
		label: 'Vault file created',
		requiresToken: true,
		scope: false,
		whileSyncRunning: 'defer',
	},
	'file-delete': {
		label: 'Vault file deleted',
		requiresToken: true,
		scope: false,
		whileSyncRunning: 'defer',
	},
	'file-rename': {
		label: 'Vault file renamed',
		requiresToken: true,
		scope: false,
		whileSyncRunning: 'defer',
	},
};

export type ReactiveHandler = (payload: ReactivePayload) => void | Promise<void>;
export type ReactiveHandlers = Record<ReactiveTrigger, ReactiveHandler>;

export interface ReactiveGateHost {
	syncRunning: boolean;
	/** Optional settings port (ARCH-1); defaults to the Obsidian adapter. */
	settings?: SettingsPort;
	loadData(): Promise<{ syncEnabled?: boolean } | null>;
}

export type ReactiveGateReason = 'no-token' | 'sync-disabled' | 'out-of-scope' | 'sync-running-deferred';
export type ReactiveGateResult = { allow: true } | { allow: false; reason: ReactiveGateReason };

export function assertReactiveHandlers(handlers: Partial<ReactiveHandlers>): void {
	for (const trigger of Object.keys(REACTIVE_TRIGGERS) as ReactiveTrigger[]) {
		if (typeof handlers[trigger] !== 'function') {
			throw new Error(`Unregistered reactive trigger handler: ${trigger}`);
		}
	}
}

export class ReactiveSyncDispatcher {
	private readonly deferred = new Map<string, { trigger: ReactiveTrigger; payload: ReactivePayload }>();
	private deferSeq = 0;
	private disposed = false;

	constructor(
		private readonly host: ReactiveGateHost,
		private readonly handlers: ReactiveHandlers,
	) {
		assertReactiveHandlers(handlers);
		setActiveReactiveDispatcher(this);
	}

	/**
	 * Single kill-switch / safety gate for all reactive triggers.
	 * `reconcileSyncEnabledFromDisk` is called only here (one call site).
	 */
	async gate(trigger: ReactiveTrigger, payload: ReactivePayload = {}): Promise<ReactiveGateResult> {
		const spec = REACTIVE_TRIGGERS[trigger];
		if (!spec) throw new Error(`Unknown reactive trigger: ${String(trigger)}`);
		const settings = this.host.settings ?? obsidianSettingsPort;
		if (spec.requiresToken && !settings.get('token')) {
			return { allow: false, reason: 'no-token' };
		}
		if (!(await reconcileSyncEnabledFromDisk(() => this.host.loadData()))) {
			return { allow: false, reason: 'sync-disabled' };
		}
		if (spec.scope && payload.filepath && !isPathInPushScope(payload.filepath)) {
			return { allow: false, reason: 'out-of-scope' };
		}
		if (this.host.syncRunning) {
			this.defer(trigger, payload);
			return { allow: false, reason: 'sync-running-deferred' };
		}
		return { allow: true };
	}

	/** Returns true only when the handler actually ran (not blocked/deferred). */
	async dispatch(trigger: ReactiveTrigger, payload: ReactivePayload = {}): Promise<boolean> {
		if (this.disposed) return false;
		const decision = await this.gate(trigger, payload);
		if (!decision.allow) return false;
		await this.handlers[trigger](payload);
		return true;
	}

	/** Queue one trigger until the running Synchronize ends. Deduped by trigger+path; discrete clicks keep every event. */
	defer(trigger: ReactiveTrigger, payload: ReactivePayload = {}): void {
		if (this.disposed) return;
		const path = payload.filepath ?? payload.oldPath ?? '';
		const key = trigger === 'checkbox-click'
			? `${trigger}:${path}:${++this.deferSeq}`
			: `${trigger}:${path}`;
		this.deferred.set(key, { trigger, payload });
	}

	deferredCount(): number {
		return this.deferred.size;
	}

	/** Replay queued triggers through the same gate (syncRunning is false after sync). */
	async releaseDeferred(): Promise<void> {
		const pending = [...this.deferred.values()];
		this.deferred.clear();
		for (const item of pending) {
			try {
				await this.dispatch(item.trigger, item.payload);
			} catch (error) {
				log.warn('Deferred reactive trigger failed', item.trigger, error);
			}
		}
	}

	dispose(): void {
		this.disposed = true;
		this.deferred.clear();
		if (activeDispatcher === this) activeDispatcher = null;
	}
}

let activeDispatcher: ReactiveSyncDispatcher | null = null;

export function setActiveReactiveDispatcher(dispatcher: ReactiveSyncDispatcher | null): void {
	activeDispatcher = dispatcher;
}

/** Queue an internal reactive trigger (e.g. a vault write deferred during sync). */
export function deferReactiveTrigger(trigger: ReactiveTrigger, payload: ReactivePayload = {}): void {
	activeDispatcher?.defer(trigger, payload);
}

/** Called from `synchronizationInner` finally after `syncRunning` is cleared. */
export function releaseDeferredReactiveTriggers(): void {
	if (!activeDispatcher) return;
	void activeDispatcher.releaseDeferred();
}
