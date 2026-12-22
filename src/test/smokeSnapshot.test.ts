/**
 * QA-6 (#380) — smoke snapshot is read-only and never exposes secrets.
 */
import { describe, expect, it } from 'vitest';
import { buildSmokeSnapshot } from '@/smokeSnapshot';
import { DEFAULT_SETTINGS } from '@/settingsSchema';

const manifest = { id: 'tickticksync-abyss', version: '2.0.107' };

describe('QA-6 smoke snapshot', () => {
	it('reports safe runtime state without token/password/cookies', () => {
		const snap = buildSmokeSnapshot({
			settings: {
				...DEFAULT_SETTINGS,
				token: 'secret-token',
				password: 'secret-password',
				syncEnabled: false,
				syncScopeFolders: ['00 Inbox/'],
				syncedLists: ['TTS-Inbox'],
				projectSchemeEnabled: true,
				abyssTasksFormat: true,
			},
			manifest,
			settingsReady: true,
			syncRunning: false,
			activeFile: 'notes/a.md',
			eventHandlerRegistered: true,
			serviceInitialized: true,
		});
		expect(snap).toEqual({
			pluginId: 'tickticksync-abyss',
			version: '2.0.107',
			settingsReady: true,
			syncRunning: false,
			syncEnabled: false,
			profile: 'abyss',
			abyssTasksFormat: true,
			projectSchemeEnabled: true,
			pushScopeFolders: 1,
			syncedLists: 1,
			hasToken: true,
			activeFile: 'notes/a.md',
			eventHandlerRegistered: true,
			serviceInitialized: true,
		});
		expect(JSON.stringify(snap)).not.toContain('secret');
	});

	it('handles empty/partial settings and defaults syncEnabled on', () => {
		const snap = buildSmokeSnapshot({
			settings: {},
			manifest,
			settingsReady: false,
			syncRunning: true,
			activeFile: undefined,
			eventHandlerRegistered: false,
			serviceInitialized: false,
		});
		expect(snap.syncEnabled).toBe(true);
		expect(snap.profile).toBe('classic');
		expect(snap.pushScopeFolders).toBe(0);
		expect(snap.syncedLists).toBe(0);
		expect(snap.hasToken).toBe(false);
		expect(snap.activeFile).toBeNull();
		expect(snap.syncRunning).toBe(true);
	});
});
