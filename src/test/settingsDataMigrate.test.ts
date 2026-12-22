import { describe, expect, it, vi } from 'vitest';
import { migratePersistedSettingsData } from '@/settingsDataMigrate';

const show = () => vi.fn(async () => true);

describe('migratePersistedSettingsData (#66 data.json migrations)', () => {
	it('migrates legacy repository data and defaults pre-2.0.5 tag settings', async () => {
		const data: Record<string, unknown> = {
			version: '1.0.0',
			username: 'old-user',
			password: 'old-password',
			TickTickTasksData: {
				tasks: [{ id: 't1', modifiedTime: '2024-01-01T00:00:00Z', deleted: 0 }],
				projects: [{ id: 'p1' }],
				projectGroups: [{ id: 'g1' }],
			},
			fileMetadata: {
				'notes/a.md': { TickTickTasks: [{ taskId: 't1' }], defaultProjectId: 'p1' },
			},
		};
		const showNotableChanges = show();
		const out = await migratePersistedSettingsData(data, { pluginVersion: '2.0.10', showNotableChanges });

		expect(out).toBe(data);
		expect('username' in out).toBe(false);
		expect('password' in out).toBe(false);
		expect(out.tagAndOr).toBe(1);
		expect(out.stopInjectingTickTickTag).toBe(false);
		expect(out.stripTickTickTagOnReset).toBe(false);
		expect(out.version).toBe('2.0.10');
		expect(out.__migratedDBData).toMatchObject({
			tasks: [{ localId: 'tt:t1', taskId: 't1', file: 'notes/a.md', deleted: false, source: 'ticktick' }],
			projects: [{ id: 'p1' }],
			projectGroups: [{ id: 'g1' }],
			files: [{ path: 'notes/a.md', defaultProjectId: 'p1' }],
		});
		expect(showNotableChanges).toHaveBeenCalledTimes(1);
		expect(showNotableChanges.mock.calls[0][0].length).toBeGreaterThan(0);
	});

	it('preserves post-2.0.5 settings and does not re-migrate the DB', async () => {
		const out = await migratePersistedSettingsData({
			version: '2.0.5',
			stopInjectingTickTickTag: true,
			stripTickTickTagOnReset: true,
			tagAndOr: 0,
		}, { pluginVersion: '2.0.10', showNotableChanges: show() });

		expect(out.stopInjectingTickTickTag).toBe(true);
		expect(out.stripTickTickTagOnReset).toBe(true);
		expect(out.tagAndOr).toBe(0);
		expect(out.__migratedDBData).toBeUndefined();
		expect(out.version).toBe('2.0.10');
		expect(out.settingsSchemaVersion).toBe(1);
	});

	it('keeps version and skips the notable-changes modal when already current', async () => {
		const showNotableChanges = show();
		const out = await migratePersistedSettingsData({ version: '2.0.10' }, {
			pluginVersion: '2.0.10',
			showNotableChanges,
		});
		expect(out.version).toBe('2.0.10');
		expect(showNotableChanges).not.toHaveBeenCalled();
	});
});
