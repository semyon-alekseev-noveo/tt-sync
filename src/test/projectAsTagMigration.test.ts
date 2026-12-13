/**
 * AF-PROJECT-MIGRATION: one-time move to the flat project/<slug> model.
 * Planner is pure; apply is checked with a fake API.
 */
import { describe, expect, it, vi } from 'vitest';
import type { ITask } from '@/api/types/Task';
import {
	applyProjectAsTagMigration,
	planProjectAsTagMigration,
	type MigrationInput,
	type MigrationTask,
} from '@/projectAsTagMigration';

const PROJECTS = [
	{ id: 'pr', name: 'Projects' },
	{ id: 'na', name: 'nextAction' },
	{ id: 'wf', name: 'waitingFor' },
	{ id: 'pl', name: 'Planned' },
	{ id: 'sd', name: 'someDay' },
	{ id: 'inbox', name: 'Inbox' },
];
const STATUS_LIST = [
	{ char: '!', list: 'nextAction', listId: 'na' },
	{ char: '?', list: 'waitingFor', listId: 'wf' },
	{ char: '=', list: 'Planned', listId: 'pl' },
	{ char: '~', list: 'someDay', listId: 'sd' },
];
const STATUS = [
	{ char: '/', tag: 'status/in-progress' },
	{ char: '-', tag: 'status/cancelled' },
];
const TAG_LIST = [{ tag: 'gtd/next', list: 'nextAction', listId: 'na' }];

const NOTES = [{
	path: '10 Projects/Foo.md',
	markerId: 'M1',
	tag: 'project/foo',
	lines: [{ id: 'T1', char: '!' }, { id: 'T2', char: '?' }],
}];

const tasks: MigrationTask[] = [
	{ id: 'M1', title: 'Foo', projectId: 'pr', tags: ['project/foo', 'project-status/wip'] },
	{ id: 'T1', title: 'child next', parentId: 'M1', projectId: 'pr', tags: ['status/next', 'inbox', 'obsidian'] },
	{ id: 'T2', title: 'child waiting', parentId: 'M1', projectId: 'na', tags: ['status/waiting'] },
	{ id: 'T3', title: 'root planned', projectId: 'na', tags: ['status/planned'] },
	{ id: 'T4', title: 'inbox only', projectId: 'inbox', tags: ['inbox'] },
	{ id: 'T5', title: 'in progress', projectId: 'na', tags: ['status/in-progress'] },
	{ id: 'T6', title: 'flattened legacy', projectId: 'wf', tags: ['status-next'] },
	{ id: 'T7', title: 'stage tag', projectId: 'wf', tags: ['gtd/next'] },
];

function input(overrides: Partial<MigrationInput> = {}): MigrationInput {
	return {
		notes: NOTES,
		tasks,
		projects: PROJECTS,
		statusListMappings: STATUS_LIST,
		statusMappings: STATUS,
		tagListMappings: TAG_LIST,
		...overrides,
	};
}

describe('AF-PROJ-MIGRATE-CHILD', () => {
	it('flattens a legacy child, adds project/<slug> and takes the stage from the checkbox', () => {
		const plan = planProjectAsTagMigration(input());
		const t1 = plan.tasks.find(t => t.taskId === 'T1');
		expect(t1).toBeDefined();
		expect(t1!.detachFrom).toBe('M1');
		expect(t1!.addTags).toEqual(['project/foo']);
		expect(t1!.removeTags).toEqual(['status/next', 'inbox']);
		expect(t1!.moveTo).toEqual({ id: 'na', name: 'nextAction' });
	});

	it('uses the vault symbol over a legacy tag when both are present', () => {
		const t2 = planProjectAsTagMigration(input()).tasks.find(t => t.taskId === 'T2');
		expect(t2!.detachFrom).toBe('M1');
		expect(t2!.removeTags).toEqual(['status/waiting']);
		expect(t2!.moveTo).toEqual({ id: 'wf', name: 'waitingFor' });
	});

	it('never touches the marker', () => {
		expect(planProjectAsTagMigration(input()).tasks.some(t => t.taskId === 'M1')).toBe(false);
	});
});

describe('AF-PROJ-MIGRATE-STAGE', () => {
	it('maps status/planned → Planned and removes the tag', () => {
		const t3 = planProjectAsTagMigration(input()).tasks.find(t => t.taskId === 'T3');
		expect(t3!.removeTags).toEqual(['status/planned']);
		expect(t3!.moveTo).toEqual({ id: 'pl', name: 'Planned' });
	});

	it('accepts TickTick-flattened status-next', () => {
		const t6 = planProjectAsTagMigration(input()).tasks.find(t => t.taskId === 'T6');
		expect(t6!.removeTags).toEqual(['status-next']);
		expect(t6!.moveTo).toEqual({ id: 'na', name: 'nextAction' });
	});

	it('removes list-mapped stage tags and moves the list', () => {
		const t7 = planProjectAsTagMigration(input()).tasks.find(t => t.taskId === 'T7');
		expect(t7!.removeTags).toEqual(['gtd/next']);
		expect(t7!.moveTo).toEqual({ id: 'na', name: 'nextAction' });
	});

	it('keeps configured / and - status tags', () => {
		expect(planProjectAsTagMigration(input()).tasks.some(t => t.taskId === 'T5')).toBe(false);
	});

	it('warns and leaves the tag when no list matches', () => {
		const plan = planProjectAsTagMigration(input({
			tasks: [{ id: 'T8', title: 'no list', projectId: 'na', tags: ['status/someday'] }],
			projects: [{ id: 'na', name: 'nextAction' }],
		}));
		expect(plan.tasks).toEqual([]);
		expect(plan.warnings.some(w => w.includes('status/someday'))).toBe(true);
	});
});

describe('AF-PROJ-MIGRATE-INBOX', () => {
	it('removes the inbox tag without moving the list', () => {
		const t4 = planProjectAsTagMigration(input()).tasks.find(t => t.taskId === 'T4');
		expect(t4!.removeTags).toEqual(['inbox']);
		expect(t4!.moveTo).toBeUndefined();
		expect(t4!.detachFrom).toBeUndefined();
	});
});

describe('AF-PROJ-MIGRATE-IDEMPOTENT', () => {
	it('returns nothing after the plan is applied', () => {
		const migrated: MigrationTask[] = [
			{ id: 'T1', title: 'child next', parentId: '', projectId: 'na', tags: ['obsidian', 'project/foo'] },
			{ id: 'T2', title: 'child waiting', parentId: '', projectId: 'wf', tags: ['project/foo'] },
			{ id: 'T3', title: 'root planned', projectId: 'pl', tags: [] },
			{ id: 'T4', title: 'inbox only', projectId: 'inbox', tags: [] },
			{ id: 'T5', title: 'in progress', projectId: 'na', tags: ['status/in-progress'] },
			{ id: 'T6', title: 'flattened legacy', projectId: 'na', tags: [] },
			{ id: 'T7', title: 'stage tag', projectId: 'na', tags: [] },
			{ id: 'M1', title: 'Foo', projectId: 'pr', tags: ['project/foo'] },
		];
		const plan = planProjectAsTagMigration(input({ tasks: migrated }));
		expect(plan.tasks).toEqual([]);
		expect(plan.changed).toBe(0);
	});
});

describe('AF-PROJ-MIGRATE-APPLY', () => {
	const plan = () => planProjectAsTagMigration(input());

	it('detaches, adds the tag and moves the list in one write', async () => {
		const api = {
			moveTaskParent: vi.fn(async () => {}),
			moveTaskProject: vi.fn(async () => true),
			updateTask: vi.fn(async (t: ITask) => t),
			getTaskById: vi.fn(async () => ({ id: 'T1', projectId: 'na', tags: ['project/foo'], parentId: '' }) as ITask),
		};
		const upsert = vi.fn(async () => {});
		const byId = new Map(tasks.map(t => [t.id, t as unknown as ITask]));
		const result = await applyProjectAsTagMigration(plan(), byId, api, upsert);

		expect(api.moveTaskParent).toHaveBeenCalledWith('T1', 'M1', '', 'pr');
		expect(api.moveTaskProject).toHaveBeenCalled();
		const sent = api.moveTaskProject.mock.calls[0][0] as unknown as ITask;
		expect(sent.tags).toEqual(['obsidian', 'project/foo']);
		expect(upsert).toHaveBeenCalled();
		expect(result.failed).toEqual([]);
		expect(result.applied).toBeGreaterThan(0);
	});

	it('reports a task whose server write failed', async () => {
		const api = {
			moveTaskParent: vi.fn(async () => {}),
			moveTaskProject: vi.fn(async () => false),
			updateTask: vi.fn(async () => null),
			getTaskById: vi.fn(async () => null),
		};
		const byId = new Map(tasks.map(t => [t.id, t as unknown as ITask]));
		const result = await applyProjectAsTagMigration(plan(), byId, api, async () => {});
		expect(result.failed.length).toBeGreaterThan(0);
		expect(result.applied).toBe(0);
	});
});
