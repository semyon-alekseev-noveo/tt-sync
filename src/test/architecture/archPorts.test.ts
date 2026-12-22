/**
 * ARCH-1 (#377) — sync/services must use SettingsPort/NotifierPort instead of
 * direct `getSettings()`/`updateSettings()` or `new Notice()`. The allowlist
 * only shrinks: remove an entry in the same PR that migrates the file.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import {
	DEFAULT_SETTINGS,
	getSettings,
	setSettings,
} from '@/settings';
import { applyConfirmRematch } from '@/sync/confirmRematch';
import { reconcileSyncEnabledFromDisk } from '@/sync/syncEnabled';
import { sortTasksByLevel } from '@/sync/vault-pull/taskSort';
import { shouldShowFullSyncProgress } from '@/services/SyncActivityIndicator';
import type { ITask } from '@/api/types/Task';
import type { NotifierPort, SettingsPort } from '@/ports';

const SRC_ROOT = join(__dirname, '../..');
const ALLOWLIST_PATH = join(SRC_ROOT, '..', 'docs', 'ports.allowlist.json');

function scan(dir: string, out: string[] = []): string[] {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const p = join(dir, entry.name);
		if (entry.isDirectory()) {
			if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === 'test') continue;
			scan(p, out);
		} else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
			out.push(p);
		}
	}
	return out;
}

const FORBIDDEN = /\b(?:getSettings|updateSettings)\b|\bnew\s+Notice\s*\(/;

function violations(): string[] {
	const dirs = [join(SRC_ROOT, 'sync'), join(SRC_ROOT, 'services')];
	const files = dirs.flatMap(dir => scan(dir));
	return files
		.filter(f => FORBIDDEN.test(readFileSync(f, 'utf8')))
		.map(f => relative(SRC_ROOT, f).replaceAll('\\', '/'))
		.sort();
}

describe('ARCH-1 settings/notifier ports boundary', () => {
	it('sync/** and services/** only touch settings/Notice through approved files', () => {
		const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8')) as {
			files?: { path: string; reason: string }[];
		};
		const allowed = new Set((allowlist.files ?? []).map(f => f.path));
		const found = violations();
		const unlisted = found.filter(f => !allowed.has(f));
		const stale = [...allowed].filter(f => !found.includes(f));
		expect(unlisted, 'migrate to SettingsPort/NotifierPort or document the slice').toEqual([]);
		expect(stale, 'remove migrated files from docs/ports.allowlist.json').toEqual([]);
	});

	it('reconcileSyncEnabledFromDisk adopts disk false through a fake SettingsPort', async () => {
		let state = { ...DEFAULT_SETTINGS, syncEnabled: true };
		const patches: unknown[] = [];
		const port: SettingsPort = {
			get: (key) => state[key],
			snapshot: () => state,
			patch: (partial) => {
				patches.push(partial);
				state = { ...state, ...partial };
				return state;
			},
		};
		const before = getSettings().syncEnabled;
		const ok = await reconcileSyncEnabledFromDisk(async () => ({ syncEnabled: false }), port);
		expect(ok).toBe(false);
		expect(patches).toEqual([{ syncEnabled: false }]);
		expect(state.syncEnabled).toBe(false);
		expect(getSettings().syncEnabled).toBe(before);
	});

	it('shouldShowFullSyncProgress reads the injected settings port', () => {
		const port = {
			get: (key: string) => (key === 'showSyncProgressOnScheduledSync' ? true : undefined),
			snapshot: () => ({ ...DEFAULT_SETTINGS, showSyncProgressOnScheduledSync: true }),
			patch: () => ({ ...DEFAULT_SETTINGS }),
		} as unknown as SettingsPort;
		expect(shouldShowFullSyncProgress('scheduled', port)).toBe(true);
	});

	it('applyConfirmRematch reports through a fake NotifierPort without Obsidian mocks', async () => {
		const calls: string[] = [];
		const notifier: NotifierPort = {
			info: (message) => calls.push(`info:${message}`),
			warn: (message) => calls.push(`warn:${message}`),
			error: (message) => calls.push(`error:${message}`),
		};
		const result = await applyConfirmRematch(
			{ app: {} as never },
			[{ title: 'A', id: 'id-1', filePath: 'notes/a.md' }],
			notifier,
		);
		expect(result).toEqual({ rebound: 0, inserted: 0, skipped: 0, files: 0 });
		expect(calls).toEqual(['warn:TickTickSync: rebind failed (no task reader).']);
	});

	it('sortTasksByLevel reports a circular chain through a fake NotifierPort', () => {
		const errors: string[] = [];
		const notifier: NotifierPort = {
			info: () => undefined,
			warn: () => undefined,
			error: (message) => errors.push(message),
		};
		const a = { id: 'a', parentId: 'b', title: 'a', sortOrder: 0 } as ITask;
		const b = { id: 'b', parentId: 'a', title: 'b', sortOrder: 0 } as ITask;
		expect(() => sortTasksByLevel([a, b], notifier)).toThrow('Circular parent-child dependency was found.');
		expect(errors).toHaveLength(1);
		expect(errors[0]).toContain('circular parent-child dependency');
	});

	it('keeps global settings untouched by injected fake usage', () => {
		const snapshot = { ...getSettings() };
		try {
			setSettings({ ...DEFAULT_SETTINGS, showSyncProgressOnScheduledSync: false });
			const port = {
				get: () => true,
				snapshot: () => ({ ...DEFAULT_SETTINGS, showSyncProgressOnScheduledSync: true }),
				patch: () => ({ ...DEFAULT_SETTINGS }),
			} as unknown as SettingsPort;
			expect(shouldShowFullSyncProgress('scheduled', port)).toBe(true);
			expect(shouldShowFullSyncProgress('scheduled')).toBe(false);
		} finally {
			setSettings(snapshot);
		}
	});
});
