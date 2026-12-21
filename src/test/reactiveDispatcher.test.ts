/**
 * ARCH-4 (#375) — unified reactive dispatcher and single syncEnabled gate.
 *
 * Trigger × state matrix for every registered trigger plus guards that keep
 * new triggers routed through the dispatcher and the kill switch single-sited.
 */
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import {
	DEFAULT_SETTINGS,
	getSettings,
	setSettings,
	type ITickTickSyncSettings,
} from '@/settings';
import {
	REACTIVE_TRIGGERS,
	ReactiveSyncDispatcher,
	assertReactiveHandlers,
	deferReactiveTrigger,
	releaseDeferredReactiveTriggers,
	setActiveReactiveDispatcher,
	type ReactiveGateHost,
	type ReactiveHandlers,
	type ReactivePayload,
	type ReactiveTrigger,
} from '@/sync/reactiveDispatcher';

const SRC_ROOT = join(__dirname, '..');
const TRIGGERS = Object.keys(REACTIVE_TRIGGERS) as ReactiveTrigger[];

function makeHandlers(): ReactiveHandlers {
	const handlers = {} as ReactiveHandlers;
	for (const trigger of TRIGGERS) {
		handlers[trigger] = vi.fn();
	}
	return handlers;
}

function makeHost(overrides: Partial<ReactiveGateHost> = {}): ReactiveGateHost & { loadData: Mock } {
	const loadData = vi.fn(async () => ({ syncEnabled: true }));
	return { syncRunning: false, loadData, ...overrides };
}

function payloadFor(trigger: ReactiveTrigger): ReactivePayload {
	const base: ReactivePayload = {
		filepath: '30 Tasks/a.md',
		oldPath: '30 Tasks/old.md',
		source: 'test',
	};
	if (trigger === 'checkbox-click') {
		return { ...base, evt: {} as MouseEvent };
	}
	return base;
}

function sourceFiles(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'test') continue;
			sourceFiles(p, out);
		} else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
			out.push(p);
		}
	}
	return out;
}

describe('ARCH-4 reactive dispatcher', () => {
	const snapshot = { ...getSettings() };

	function configure(overrides: Partial<ITickTickSyncSettings> = {}) {
		setSettings({
			...DEFAULT_SETTINGS,
			...snapshot,
			syncEnabled: true,
			token: 'test-token',
			syncScopeFolders: ['30 Tasks/'],
			TickTickTasksFilePath: '/',
			newTasksFile: '',
			projectSchemeEnabled: false,
			...overrides,
		});
	}

	beforeEach(() => {
		configure();
	});

	afterEach(() => {
		setActiveReactiveDispatcher(null);
		setSettings(snapshot);
	});

	it('registers every trigger with a label, token gate and deferral policy', () => {
		expect(TRIGGERS.length).toBeGreaterThan(0);
		for (const trigger of TRIGGERS) {
			const spec = REACTIVE_TRIGGERS[trigger];
			expect(spec.label.trim().length).toBeGreaterThan(0);
			expect(spec.requiresToken).toBe(true);
			expect(spec.whileSyncRunning).toBe('defer');
		}
	});

	it('rejects a handler map missing a registered trigger', () => {
		const handlers = makeHandlers();
		delete (handlers as Partial<ReactiveHandlers>)['file-create'];
		expect(() => assertReactiveHandlers(handlers)).toThrow(/Unregistered reactive trigger handler: file-create/);
		expect(() => new ReactiveSyncDispatcher(makeHost(), handlers)).toThrow(/file-create/);
	});

	it('returns explicit gate reasons', async () => {
		const handlers = makeHandlers();
		const host = makeHost();
		const dispatcher = new ReactiveSyncDispatcher(host, handlers);
		try {
			configure({ token: '' });
			expect(await dispatcher.gate('active-file-push', { filepath: '30 Tasks/a.md' }))
				.toEqual({ allow: false, reason: 'no-token' });

			configure({ syncEnabled: false });
			expect(await dispatcher.gate('active-file-push', { filepath: '30 Tasks/a.md' }))
				.toEqual({ allow: false, reason: 'sync-disabled' });

			configure();
			expect(await dispatcher.gate('active-file-push', { filepath: '20 Other/a.md' }))
				.toEqual({ allow: false, reason: 'out-of-scope' });

			host.syncRunning = true;
			expect(await dispatcher.gate('active-file-push', { filepath: '30 Tasks/a.md' }))
				.toEqual({ allow: false, reason: 'sync-running-deferred' });
			expect(dispatcher.deferredCount()).toBe(1);

			host.syncRunning = false;
			expect(await dispatcher.gate('active-file-push', { filepath: '30 Tasks/a.md' }))
				.toEqual({ allow: true });

			await expect(dispatcher.gate('not-a-trigger' as ReactiveTrigger)).rejects.toThrow(/Unknown reactive trigger/);
		} finally {
			dispatcher.dispose();
		}
	});

	it('defers duplicate triggers by trigger+path and replays them through the gate', async () => {
		const handlers = makeHandlers();
		const host = makeHost({ syncRunning: true });
		const dispatcher = new ReactiveSyncDispatcher(host, handlers);
		const handler = handlers['active-file-push'] as unknown as Mock;
		try {
			expect(await dispatcher.dispatch('active-file-push', { filepath: '30 Tasks/a.md' })).toBe(false);
			expect(await dispatcher.dispatch('active-file-push', { filepath: '30 Tasks/a.md' })).toBe(false);
			expect(await dispatcher.dispatch('active-file-push', { filepath: '30 Tasks/b.md' })).toBe(false);
			expect(dispatcher.deferredCount()).toBe(2);

			// Internal deferral (vault pull / coordinator) targets the active dispatcher.
			deferReactiveTrigger('active-file-push', { filepath: '30 Tasks/c.md', source: 'vault-internal' });
			expect(dispatcher.deferredCount()).toBe(3);

			host.syncRunning = false;
			releaseDeferredReactiveTriggers();
			await vi.waitFor(() => expect(handler).toHaveBeenCalledTimes(3));
			expect(handler.mock.calls.map(([p]) => p.filepath)).toEqual([
				'30 Tasks/a.md',
				'30 Tasks/b.md',
				'30 Tasks/c.md',
			]);
			expect(dispatcher.deferredCount()).toBe(0);
		} finally {
			dispatcher.dispose();
		}
	});

	it('does not coalesce discrete checkbox clicks while a sync is running', async () => {
		const handlers = makeHandlers();
		const host = makeHost({ syncRunning: true });
		const dispatcher = new ReactiveSyncDispatcher(host, handlers);
		const handler = handlers['checkbox-click'] as unknown as Mock;
		try {
			const first = { filepath: '30 Tasks/a.md', evt: {} as MouseEvent };
			const second = { filepath: '30 Tasks/a.md', evt: {} as MouseEvent };
			expect(await dispatcher.dispatch('checkbox-click', first)).toBe(false);
			expect(await dispatcher.dispatch('checkbox-click', second)).toBe(false);
			expect(dispatcher.deferredCount()).toBe(2);
			host.syncRunning = false;
			await dispatcher.releaseDeferred();
			expect(handler).toHaveBeenCalledTimes(2);
		} finally {
			dispatcher.dispose();
		}
	});

	it('internal deferral is a no-op without an active dispatcher', () => {
		setActiveReactiveDispatcher(null);
		expect(() => deferReactiveTrigger('active-file-push', { filepath: '30 Tasks/a.md' })).not.toThrow();
		expect(() => releaseDeferredReactiveTriggers()).not.toThrow();
	});

	it('dispose clears the defer queue and blocks further dispatch', async () => {
		const handlers = makeHandlers();
		const host = makeHost({ syncRunning: true });
		const dispatcher = new ReactiveSyncDispatcher(host, handlers);
		const handler = handlers['editor-change'] as unknown as Mock;
		await dispatcher.dispatch('editor-change', { filepath: '30 Tasks/a.md' });
		expect(dispatcher.deferredCount()).toBe(1);
		dispatcher.dispose();
		expect(dispatcher.deferredCount()).toBe(0);
		host.syncRunning = false;
		expect(await dispatcher.dispatch('editor-change', { filepath: '30 Tasks/a.md' })).toBe(false);
		expect(handler).not.toHaveBeenCalled();
	});

	describe.each(TRIGGERS)('trigger %s', (trigger) => {
		it('honors kill switch, disk reconcile, scope, deferral and token', async () => {
			const handlers = makeHandlers();
			const host = makeHost();
			const dispatcher = new ReactiveSyncDispatcher(host, handlers);
			const handler = handlers[trigger] as unknown as Mock;
			const payload = payloadFor(trigger);
			try {
				// Allowed when enabled, in scope and idle.
				expect(await dispatcher.dispatch(trigger, payload)).toBe(true);
				expect(handler).toHaveBeenCalledTimes(1);
				expect(handler).toHaveBeenLastCalledWith(payload);

				// Kill switch in memory: blocked without touching disk.
				handler.mockClear();
				configure({ syncEnabled: false });
				host.loadData.mockClear();
				expect(await dispatcher.dispatch(trigger, payload)).toBe(false);
				expect(handler).not.toHaveBeenCalled();
				expect(host.loadData).not.toHaveBeenCalled();

				// Disk says off while memory still says on: adopt disk and block.
				handler.mockClear();
				configure({ syncEnabled: true });
				host.loadData.mockResolvedValue({ syncEnabled: false });
				expect(await dispatcher.dispatch(trigger, payload)).toBe(false);
				expect(handler).not.toHaveBeenCalled();
				expect(getSettings().syncEnabled).toBe(false);

				// Out-of-scope file: only triggers that push are blocked.
				handler.mockClear();
				configure();
				host.loadData.mockResolvedValue({ syncEnabled: true });
				const outOfScopePayload: ReactivePayload = {
					...payload,
					filepath: '20 Other/note.md',
					oldPath: '20 Other/old.md',
				};
				const allowedOutOfScope = !REACTIVE_TRIGGERS[trigger].scope;
				expect(await dispatcher.dispatch(trigger, outOfScopePayload)).toBe(allowedOutOfScope);
				expect(handler).toHaveBeenCalledTimes(allowedOutOfScope ? 1 : 0);

				// Running Synchronize defers and replays after it ends.
				handler.mockClear();
				host.syncRunning = true;
				expect(await dispatcher.dispatch(trigger, payload)).toBe(false);
				expect(handler).not.toHaveBeenCalled();
				expect(dispatcher.deferredCount()).toBe(1);
				host.syncRunning = false;
				await dispatcher.releaseDeferred();
				expect(handler).toHaveBeenCalledTimes(1);
				expect(handler).toHaveBeenLastCalledWith(payload);
				expect(dispatcher.deferredCount()).toBe(0);

				// Missing token blocks before any disk read.
				handler.mockClear();
				configure({ token: '' });
				host.loadData.mockClear();
				expect(await dispatcher.dispatch(trigger, payload)).toBe(false);
				expect(handler).not.toHaveBeenCalled();
				expect(host.loadData).not.toHaveBeenCalled();
			} finally {
				dispatcher.dispose();
			}
		});
	});

	describe('guards', () => {
		it('every registered trigger has a handler and event source dispatch', () => {
			const events = readFileSync(join(SRC_ROOT, 'services/EventHandlerService.ts'), 'utf8');
			for (const trigger of TRIGGERS) {
				expect(events).toContain(`'${trigger}':`);
				expect(events).toContain(`dispatch('${trigger}'`);
			}
			const dispatched = new Set(
				[...events.matchAll(/dispatch\('([^']+)'/g)].map((m) => m[1]),
			);
			expect([...dispatched].sort()).toEqual([...TRIGGERS].sort());
		});

		it('handlers and services do not duplicate the kill-switch gate', () => {
			const events = readFileSync(join(SRC_ROOT, 'services/EventHandlerService.ts'), 'utf8');
			expect(events).not.toMatch(/reconcileSyncEnabledFromDisk|isAutomaticSyncEnabled/);
			const service = readFileSync(join(SRC_ROOT, 'services/index.ts'), 'utf8');
			expect(service).not.toMatch(/reconcileSyncEnabledFromDisk/);
			const main = readFileSync(join(SRC_ROOT, 'main.ts'), 'utf8');
			expect(main).not.toMatch(/reconcileSyncEnabledFromDisk/);
		});

		it('reconcileSyncEnabledFromDisk has a single production call site', () => {
			const callers = sourceFiles(join(SRC_ROOT))
				.filter((f) => /reconcileSyncEnabledFromDisk\s*\(/.test(readFileSync(f, 'utf8')))
				.map((f) => relative(SRC_ROOT, f).replaceAll('\\', '/'))
				.sort();
			// Definition + the dispatcher gate only.
			expect(callers).toEqual(['sync/reactiveDispatcher.ts', 'sync/syncEnabled.ts']);
		});

		it('preserves active-file debounce and typing defer timings', () => {
			const events = readFileSync(join(SRC_ROOT, 'services/EventHandlerService.ts'), 'utf8');
			expect(events).toMatch(/createActiveFilePushScheduler\(\{\s*debounceMs: 5000/);
			expect(events).toMatch(/ABYSS_VAULT_MODIFY_PUSH_MS/);
			const editorActivity = readFileSync(join(SRC_ROOT, 'services/editorActivity.ts'), 'utf8');
			expect(editorActivity).toMatch(/TYPING_DEFER_MS = 2000/);
		});
	});
});
