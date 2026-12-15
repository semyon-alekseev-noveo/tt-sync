/**
 * AF-PROJ-MIGRATE-RUN: the one-time migration command must read the full task dump
 * (not the sync delta cursor) and must not mark itself done when the plan is empty
 * and nothing was migrated.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
	notices: [] as string[],
	modalPlan: undefined as { tasks: { taskId: string }[]; warnings: string[] } | undefined,
	showModal: vi.fn(async () => false),
}));

vi.mock('obsidian', () => ({
	Notice: class { constructor(text: string) { h.notices.push(text); } },
}));

const settings: Record<string, unknown> = {};
vi.mock('@/settings', () => ({
	getSettings: () => settings,
	updateSettings: (patch: Record<string, unknown>) => { Object.assign(settings, patch); },
}));

vi.mock('@/db/projects', () => ({ getAllProjects: vi.fn(async () => [{ id: 'pr', name: 'Projects' }]) }));
vi.mock('@/utils/logger', () => ({ default: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }));

vi.mock('@/modals/ProjectAsTagMigrationModal', () => ({
	ProjectAsTagMigrationModal: class {
		constructor(_app: unknown, plan: { tasks: { taskId: string }[]; warnings: string[] }) {
			h.modalPlan = plan;
		}
		showModal() { return h.showModal(); }
	},
}));

import { runProjectAsTagMigration, tasksFromFullDump } from '@/projectAsTagMigrationRun';
import type { ITask } from '@/api/types/Task';

function makePlugin(raw: unknown) {
	const getAllTasks = vi.fn(async () => raw);
	const GetActiveTasks = vi.fn(async () => { throw new Error('delta cursor must not be used'); });
	const plugin = {
		syncRunning: false,
		tickTickRestAPI: { getAllTasks, GetActiveTasks },
		projectScheme: {
			ensurePushContext: vi.fn(async () => undefined),
			migrationNotes: vi.fn(async () => []),
		},
		saveSettings: vi.fn(async () => undefined),
		app: {},
	} as never;
	return { plugin, getAllTasks, GetActiveTasks };
}

describe('projectAsTagMigrationRun', () => {
	beforeEach(() => {
		h.notices.length = 0;
		h.modalPlan = undefined;
		h.showModal.mockResolvedValue(false);
		for (const k of Object.keys(settings)) delete settings[k];
		Object.assign(settings, {
			projectSchemeEnabled: true,
			projectAsTagMigrationVersion: 0,
			statusListMappings: [],
			statusMappings: [],
			tagListMappings: [],
		});
	});

	it('normalizes arrays, syncTaskBean objects and null', () => {
		const task = { id: 't1' } as ITask;
		expect(tasksFromFullDump([task])).toEqual([task]);
		expect(tasksFromFullDump({ update: [task], delete: [] })).toEqual([task]);
		expect(tasksFromFullDump(null)).toEqual([]);
		expect(tasksFromFullDump({})).toEqual([]);
	});

	it('uses the full dump and leaves the migration version untouched on an empty plan', async () => {
		const { plugin, getAllTasks, GetActiveTasks } = makePlugin({ update: [] });
		await runProjectAsTagMigration(plugin);

		expect(getAllTasks).toHaveBeenCalledTimes(1);
		expect(GetActiveTasks).not.toHaveBeenCalled();
		expect(h.modalPlan).toBeUndefined();
		expect(settings.projectAsTagMigrationVersion).toBe(0);
		expect(h.notices.some(n => /Nothing to migrate/i.test(n))).toBe(true);
	});

	it('opens the dry-run modal with tasks from the full dump and respects Cancel', async () => {
		const raw = {
			update: [{
				id: 't1', title: 'Inbox task', projectId: 'pr', parentId: '',
				tags: ['inbox'], status: 0, deleted: 0,
			}],
		};
		const { plugin, getAllTasks, GetActiveTasks } = makePlugin(raw);
		await runProjectAsTagMigration(plugin);

		expect(getAllTasks).toHaveBeenCalledTimes(1);
		expect(GetActiveTasks).not.toHaveBeenCalled();
		expect(h.modalPlan?.tasks.map(t => t.taskId)).toEqual(['t1']);
		expect(h.showModal).toHaveBeenCalledTimes(1);
		expect(settings.projectAsTagMigrationVersion).toBe(0);
	});
});
