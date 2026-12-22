/**
 * ARCH-7 (#373) — capability adapter contract tests.
 */
import { describe, expect, it, vi } from 'vitest';
import {
	createTickTickProviders,
	TickTickCommentAdapter,
	TickTickProjectAdapter,
	TickTickSessionAdapter,
	TickTickTaskAdapter,
	type RawTick,
} from '@/providers/ticktick/adapters';
import { createTickTickClient } from '@/providers/ticktick';
import type { ITask } from '@/api/types/Task';
import type { IProject } from '@/api/types/Project';

function task(overrides: Partial<ITask> = {}): ITask {
	return {
		id: 'task-1',
		projectId: 'proj-1',
		title: 'Task',
		content: '',
		desc: '',
		startDate: '',
		dueDate: '',
		isAllDay: false,
		reminder: '',
		reminders: [],
		repeatFlag: '',
		priority: 0,
		status: 0,
		items: [],
		progress: 0,
		modifiedTime: '',
		deleted: 0,
		childIds: [],
		parentId: '',
		sortOrder: 0,
		dateHolder: {} as never,
		lineHash: '',
		...overrides,
	} as ITask;
}

describe('ARCH-7 TickTick capability adapters', () => {
	it('SessionProvider maps login/status/settings/cookies and checkpoint', async () => {
		const raw: RawTick = {
			token: 'tok',
			inboxProperties: { id: 'inbox-1', sortOrder: 3 },
			cookies: ['a=1'],
			cookieHeader: 'a=1;',
			apiUrl: 'https://api.ticktick.com/api/v2',
			checkpoint: 10,
			lastError: { operation: 'Op', statusCode: 500 },
			login: vi.fn(async () => ({ token: 'new-tok', inboxId: 'inbox-1' })),
			getUserStatus: vi.fn(async () => ({ token: 'tok', inboxId: 'inbox-1', userID: 'u' })),
			getUserSettings: vi.fn(async () => [{ id: 's' }]),
			getInboxProperties: vi.fn(async () => true),
		};
		const session = new TickTickSessionAdapter(raw);

		expect(session.token).toBe('tok');
		expect(session.inboxId).toBe('inbox-1');
		expect(session.inboxProperties).toEqual({ id: 'inbox-1', sortOrder: 3 });
		expect(session.cookies).toEqual(['a=1']);
		expect(session.cookieHeader).toBe('a=1;');
		expect(session.apiUrl).toBe('https://api.ticktick.com/api/v2');
		expect(session.lastError).toEqual({ operation: 'Op', statusCode: 500 });
		expect(session.checkpoint).toBe(10);
		expect(await session.login()).toEqual({ token: 'new-tok', inboxId: 'inbox-1' });
		expect(await session.getUserStatus()).toEqual({ token: 'tok', inboxId: 'inbox-1', userID: 'u' });
		expect(await session.getUserSettings()).toEqual([{ id: 's' }]);
		expect(await session.getInboxProperties()).toBe(true);
		session.checkpoint = 20;
		expect(raw.checkpoint).toBe(20);
		session.inboxProperties = { id: 'inbox-2', sortOrder: 0 };
		expect(raw.inboxProperties).toEqual({ id: 'inbox-2', sortOrder: 0 });
	});

	it('TaskProvider maps CRUD/delta/full/move calls and normalized failures', async () => {
		const oldParent = task({ id: 'old-parent', childIds: ['child-1', 'child-2'] });
		const raw: RawTick = {
			checkpoint: 5,
			lastError: { operation: 'Add Task', statusCode: 400, errorMessage: 'bad' },
			getUpdatedTasks: vi.fn(async () => ({ update: [task()], delete: ['gone'] })),
			getAllResources: vi.fn(async () => null),
			getTaskDetails: vi.fn(async () => ({ update: [] })),
			getTasks: vi.fn(async () => [task()]),
			addTask: vi.fn(async () => []),
			updateTask: vi.fn(async (t: ITask) => ({ ...t, title: 'server title' })),
			deleteTask: vi.fn(async () => true),
			getTask: vi.fn(async () => task({ dueDate: '2026-10-21' })),
			getAllCompletedItems: vi.fn(async () => [task({ status: 2 })]),
			setSortOrders: vi.fn(async () => true),
			batchUpdate: vi.fn(async () => true),
			exportData: vi.fn(async () => 'csv'),
			projectMove: vi.fn(async () => 'moved'),
			parentMove: vi.fn(async () => 'moved'),
		};
		const loadTaskById = vi.fn(async () => oldParent);
		const tasks = new TickTickTaskAdapter(raw, { loadTaskById });

		expect(await tasks.getUpdatedTasks(1)).toEqual({ update: [expect.objectContaining({ id: 'task-1' })], delete: ['gone'] });
		expect(await tasks.getAllTasks()).toEqual({ update: [] });
		expect(raw.getTaskDetails).toHaveBeenCalledWith(0, false);
		expect(await tasks.createTask(task())).toBeNull();
		expect((await tasks.updateTask(task()))?.title).toBe('server title');
		expect(await tasks.getTaskById('task-1', 'proj-1')).toMatchObject({ id: 'task-1' });
		expect(await tasks.getTaskDueById('task-1')).toBe('2026-10-21');
		expect(await tasks.getAllCompletedItems()).toHaveLength(1);
		expect(await tasks.exportData()).toBe('csv');
		expect(await tasks.modifyTaskStatus('task-1', 'proj-1', 2)).toBe(true);

		const moving = task({ id: 'task-1', projectId: 'proj-1' });
		expect(await tasks.moveTaskProject(moving, 'proj-1', 'proj-2')).toBe(true);
		expect(raw.projectMove).toHaveBeenCalledWith('task-1', 'proj-1', 'proj-2');
		expect(moving.projectId).toBe('proj-2');
		expect(raw.updateTask).toHaveBeenCalledWith(moving);

		await tasks.moveTaskParent('child-1', 'old-parent', 'new-parent', 'proj-1');
		expect(loadTaskById).toHaveBeenCalledWith('old-parent');
		expect(oldParent.childIds).toEqual(['child-2']);
		expect(raw.updateTask).toHaveBeenCalledWith(oldParent);
		expect(raw.parentMove).toHaveBeenCalledWith('child-1', 'new-parent', 'proj-1');
	});

	it('ProjectProvider maps projects/groups/sections/tags and createTags boolean', async () => {
		const raw: RawTick = {
			getProjects: vi.fn(async () => [{ id: 'p1', name: 'P' } as IProject]),
			getProjectGroups: vi.fn(async () => [{ id: 'g1', name: 'G' }]),
			getProjectSections: vi.fn(async () => [{ id: 1, projectId: 1, name: 'S', sortOrder: 0 }]),
			updateProject: vi.fn(async () => true),
			getTags: vi.fn(async () => [{ id: 't1', name: 'work', label: 'work', parent: null }]),
			createTags: vi.fn(async () => ({})),
		};
		const projects = new TickTickProjectAdapter(raw);

		expect((await projects.getProjects()).map(p => p.id)).toEqual(['p1']);
		expect((await projects.getProjectGroups()).map(g => g.id)).toEqual(['g1']);
		expect(await projects.getProjectSections('p1')).toEqual([{ id: 1, projectId: 1, name: 'S', sortOrder: 0 }]);
		expect((await projects.getTags()).map(t => t.name)).toEqual(['work']);
		expect(await projects.createTags([{ label: 'x', name: 'x', parent: null }])).toBe(true);
		(raw.createTags as ReturnType<typeof vi.fn>).mockResolvedValueOnce(null);
		expect(await projects.createTags([{ label: 'x', name: 'x', parent: null }])).toBe(false);
	});

	it('CommentProvider maps GET/POST/PUT/DELETE and fail-closed defaults', async () => {
		const raw: RawTick = {
			getTaskComments: vi.fn(async () => [{ id: 'c1', title: 'one' }]),
			addTaskComment: vi.fn(async (_p: string, _t: string, title: string) => ({ id: 'c2', title })),
			updateTaskComment: vi.fn(async (_p: string, _t: string, id: string, title: string) => ({ id, title })),
			deleteTaskComment: vi.fn(async () => true),
		};
		const comments = new TickTickCommentAdapter(raw);

		expect(await comments.getTaskComments('p', 't')).toEqual([{ id: 'c1', title: 'one' }]);
		expect(await comments.addTaskComment('p', 't', 'two')).toEqual({ id: 'c2', title: 'two' });
		expect(await comments.updateTaskComment('p', 't', 'c2', 'edited')).toEqual({ id: 'c2', title: 'edited' });
		expect(await comments.deleteTaskComment('p', 't', 'c2')).toBe(true);
	});

	it('composite TickTickClient forwards capabilities and live mutable state', async () => {
		const raw: RawTick = {
			checkpoint: 1,
			inboxProperties: { id: 'inbox-1', sortOrder: 0 },
			lastError: { statusCode: 429 },
			getProjects: vi.fn(async () => []),
			getUpdatedTasks: vi.fn(async () => ({ update: [], delete: [] })),
			getTaskComments: vi.fn(async () => []),
		};
		const providers = createTickTickProviders(raw);
		const client = createTickTickClient(raw);

		expect(client.checkpoint).toBe(1);
		client.checkpoint = 7;
		expect(raw.checkpoint).toBe(7);
		expect(providers.client.lastError).toEqual({ statusCode: 429 });
		expect(providers.client.inboxProperties).toEqual({ id: 'inbox-1', sortOrder: 0 });
		await providers.client.getProjects();
		await providers.client.getUpdatedTasks(0);
		await providers.client.getTaskComments('p', 't');
		expect(raw.getProjects).toHaveBeenCalled();
		expect(raw.getUpdatedTasks).toHaveBeenCalledWith(0);
		expect(raw.getTaskComments).toHaveBeenCalledWith('p', 't');
		expect(typeof client.createTask).toBe('function');
		expect(typeof client.addTaskComment).toBe('function');
	});
});
