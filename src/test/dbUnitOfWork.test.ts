/**
 * ARCH-2 (#378) — UnitOfWork transaction boundary + legacy migration mapping.
 */
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { db, initDB } from '@/db/dexie';
import { DEFAULT_SETTINGS, getSettings, setSettings } from '@/settings';
import { migrateFromDataJson } from '@/db/migrations';
import { DexieUnitOfWork } from '@/repositories/UnitOfWork';
import { defaultStorePorts } from '@/repositories/defaults';
import type { LocalTask } from '@/repositories/types';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

const saved = { ...getSettings() };

function localTask(id: string, file: string): LocalTask {
	return {
		localId: `tt:${id}`,
		taskId: id,
		task: { id, projectId: 'p1', title: id } as never,
		updatedAt: 1,
		file,
		source: 'ticktick',
	};
}

describe('ARCH-2 UnitOfWork and migrations', () => {
	beforeAll(async () => {
		setSettings({ ...DEFAULT_SETTINGS, ...saved, vaultName: 'arch2-uow-test' });
		await initDB();
	});

	afterAll(() => {
		setSettings(saved);
	});

	it('commits multi-table task + file writes together', async () => {
		const uow = new DexieUnitOfWork();
		await uow.run(['tasks', 'files'], async () => {
			await defaultStorePorts.tasks.bulkPutLocalTasks([localTask('uow-commit', 'notes/a.md')]);
			await defaultStorePorts.files.upsertFile('notes/a.md', 'p1');
		});

		expect(await defaultStorePorts.tasks.loadLocalTaskById('uow-commit')).toBeDefined();
		expect((await defaultStorePorts.files.getFile('notes/a.md'))?.defaultProjectId).toBe('p1');
	});

	it('rolls back both tables when the transaction body throws', async () => {
		const uow = new DexieUnitOfWork();
		await expect(uow.run(['tasks', 'files'], async () => {
			await defaultStorePorts.tasks.bulkPutLocalTasks([localTask('uow-rollback', 'notes/b.md')]);
			await defaultStorePorts.files.upsertFile('notes/b.md', 'p1');
			throw new Error('boom');
		})).rejects.toThrow('boom');

		expect(await defaultStorePorts.tasks.loadLocalTaskById('uow-rollback')).toBeUndefined();
		expect(await defaultStorePorts.files.getFile('notes/b.md')).toBeUndefined();
	});

	it('migrateFromDataJson maps legacy tasks to their file metadata row', () => {
		const migrated = migrateFromDataJson({
			TickTickTasksData: {
				tasks: [{ id: 'old-task', modifiedTime: '2026-01-01T00:00:00.000Z' }],
				projects: [{ id: 'p1' }],
			},
			fileMetadata: {
				'notes/legacy.md': {
					TickTickTasks: [{ taskId: 'old-task' }],
					defaultProjectId: 'p1',
				},
			},
		});
		expect(migrated.tasks).toHaveLength(1);
		expect(migrated.tasks[0]).toMatchObject({
			localId: 'tt:old-task',
			taskId: 'old-task',
			file: 'notes/legacy.md',
		});
		expect(migrated.files).toEqual([{ path: 'notes/legacy.md', defaultProjectId: 'p1' }]);
	});

	it('initDB creates sync meta with a schema version', async () => {
		const meta = await db.meta.get('sync');
		expect(meta?.schemaVersion).toBeGreaterThanOrEqual(1);
		expect(meta?.deviceId).toBeTruthy();
	});
});
