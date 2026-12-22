/**
 * QA-3 (#381) — golden contract tests for the TickTick web-session client.
 * Fixtures live in src/test/fixtures/ticktick (sanitized, synthetic ids).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fixture, fixtureText } from './fixtures';

const h = vi.hoisted(() => ({ requestUrl: vi.fn() }));

vi.mock('obsidian', () => ({
	Platform: { isDesktop: true, isDesktopApp: true, isMobile: false, isIosApp: false, isAndroidApp: false },
	requestUrl: h.requestUrl,
	Notice: class { constructor(..._a: unknown[]) {} },
}));
vi.mock('@/settings', () => ({
	getSettings: vi.fn(() => ({ checkPoint: 0, token: 'synthetic-token', baseURL: 'ticktick.com' })),
	updateSettings: vi.fn(),
}));
vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import {
	Tick,
	buildAddTaskCommentBody,
	buildUpdateTaskCommentBody,
	parseTaskCommentFromApiResponse,
} from '@/api';
import type { ITask } from '@/api/types/Task';

function makeTick(checkPoint = 0): Tick {
	return new Tick({ token: 'synthetic-token', baseUrl: 'ticktick.com', checkPoint });
}

function makeTask(overrides: Partial<ITask> = {}): ITask {
	return {
		id: 'task000000000000000000001',
		projectId: 'inbox00000000000000000001',
		title: 'Contract task',
		content: '',
		desc: '',
		startDate: '',
		dueDate: '',
		timeZone: 'UTC',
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
		tags: [],
		childIds: [],
		parentId: '',
		sortOrder: 0,
		dateHolder: {} as never,
		lineHash: '',
		...overrides,
	} as ITask;
}

describe('QA-3 batch/check contract', () => {
	it('maps a full snapshot (batch/check/0, active only, no delete[]) and advances checkpoint', async () => {
		const tick = makeTick(0);
		const mock = vi.spyOn(tick, 'makeRequest').mockResolvedValue(fixture('batch-check-full.json'));

		const result = await tick.getUpdatedTasks(0);

		expect(mock).toHaveBeenCalledWith(
			'Get All Resources',
			'https://api.ticktick.com/api/v2/batch/check/0',
			'GET',
			undefined,
		);
		expect(result.delete).toEqual([]);
		expect(result.update).toHaveLength(1);
		expect(result.update[0]).toMatchObject({
			id: 'task000000000000000000001',
			projectId: 'inbox00000000000000000001',
			title: 'Full snapshot active task',
			commentCount: 1,
			reminders: [{ id: 'reminder000000000000000001', trigger: 'TRIGGER:PT30M' }],
			tags: ['obsidian', 'work'],
		});
		expect(tick.checkpoint).toBe(1730000000000);
	});

	it('merges delta add[] into update[] and keeps delete[] (previous-delta shape)', async () => {
		const tick = makeTick(1730000000000);
		const mock = vi.spyOn(tick, 'makeRequest').mockResolvedValue(fixture('batch-check-delta.json'));

		const result = await tick.getUpdatedTasks(1730000000000);

		expect(mock).toHaveBeenCalledWith(
			'Get All Resources',
			'https://api.ticktick.com/api/v2/batch/check/1730000000000',
			'GET',
			undefined,
		);
		expect(result.update.map(t => t.id)).toEqual([
			'task000000000000000000002',
			'task000000000000000000003',
		]);
		expect(result.delete).toEqual(['task000000000000000000004']);
		expect(tick.checkpoint).toBe(1730000100000);
	});
});

describe('QA-3 batch/task payload contract', () => {
	it('POST /task sends the web-client create shape with {id, trigger} reminders and unwraps {ok, result}', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest').mockResolvedValue(fixture('task-create-response.json'));

		const created = await tick.addTask(makeTask({
			title: 'Created task',
			reminders: [{ trigger: 'TRIGGER:PT30M' }],
		}));

		expect(mock).toHaveBeenCalledWith(
			'Add Task',
			'https://api.ticktick.com/api/v2/task',
			'POST',
			expect.any(Object),
		);
		const body = mock.mock.calls[0]![3] as Record<string, unknown>;
		expect(Object.keys(body).sort()).toEqual([
			'assignee', 'childIds', 'completedTime', 'content', 'deleted', 'desc', 'dueDate',
			'id', 'isAllDay', 'isDirty', 'items', 'local', 'modifiedTime', 'parentId', 'priority',
			'progress', 'projectId', 'reminder', 'reminders', 'remindTime', 'repeatFlag',
			'sortOrder', 'startDate', 'status', 'tags', 'timeZone', 'title',
		].sort());
		expect(body.reminder).toBe('TRIGGER:PT30M');
		expect(body.reminders).toEqual([{ id: expect.stringMatching(/^[a-f0-9]{24}$/), trigger: 'TRIGGER:PT30M' }]);
		expect(body.startDate).toBeNull();
		expect(body.dueDate).toBeNull();
		expect(body.completedTime).toBeNull();
		expect(body.parentId).toBeNull();
		expect(created).toMatchObject({
			id: 'task000000000000000000005',
			title: 'Created task',
			sortOrder: -3,
		});
		expect(tick.inboxProperties.sortOrder).toBe(-4);
	});

	it('POST /batch/task update keeps existing reminder ids, generates new ones and bumps modifiedTime', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest').mockResolvedValue(fixture('batch-task-update-response.json'));

		await tick.updateTask(makeTask({
			id: 'task000000000000000000002',
			title: 'Updated in delta',
			reminders: [
				{ id: 'reminder000000000000000001', trigger: 'TRIGGER:PT30M' },
				{ trigger: 'TRIGGER:P1D' },
			],
		}));

		expect(mock).toHaveBeenCalledWith(
			'Update Task',
			'https://api.ticktick.com/api/v2/batch/task',
			'POST',
			expect.any(Object),
		);
		const payload = mock.mock.calls[0]![3] as {
			add: unknown[]; addAttachments: unknown[]; delete: unknown[];
			deleteAttachments: unknown[]; updateAttachments: unknown[]; update: ITask[];
		};
		expect(payload).toMatchObject({
			add: [],
			addAttachments: [],
			delete: [],
			deleteAttachments: [],
			updateAttachments: [],
		});
		expect(payload.update).toHaveLength(1);
		expect(payload.update[0]!.reminders).toEqual([
			{ id: 'reminder000000000000000001', trigger: 'TRIGGER:PT30M' },
			{ id: expect.stringMatching(/^[a-f0-9]{24}$/), trigger: 'TRIGGER:P1D' },
		]);
		expect(payload.update[0]!.reminder).toBe('TRIGGER:PT30M');
		expect(payload.update[0]!.modifiedTime).toMatch(/^\d{4}-\d{2}-\d{2}T.*\+0000$/);
	});

	it('POST /batch/task delete sends {taskId, projectId} and batchUpdate preserves all three arrays', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce({ sortOrder: 5 })
			.mockResolvedValueOnce(fixture('batch-task-update-response.json'));

		await tick.deleteTask('task000000000000000000002', 'project000000000000000001');
		const deletePayload = mock.mock.calls[0]![3] as Record<string, unknown>;
		expect(deletePayload).toEqual({
			add: [],
			addAttachments: [],
			delete: [{ taskId: 'task000000000000000000002', projectId: 'project000000000000000001' }],
			deleteAttachments: [],
			updateAttachments: [],
			update: [],
		});
		expect(tick.inboxProperties.sortOrder).toBe(4);

		await tick.batchUpdate({
			add: [{ title: 'add' }],
			update: [{ id: 'update' }],
			delete: [{ taskId: 'delete', projectId: 'project000000000000000001' }],
		});
		const batchPayload = mock.mock.calls[1]![3] as Record<string, unknown>;
		expect(batchPayload).toMatchObject({
			add: [{ title: 'add' }],
			update: [{ id: 'update' }],
			delete: [{ taskId: 'delete', projectId: 'project000000000000000001' }],
		});
	});
});

describe('QA-3 comments contract', () => {
	it('GET comments maps bare array, {result:{comments}} and {data} shapes', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce(fixture('comments-get-list.json'))
			.mockResolvedValueOnce(fixture('comments-get-wrapped.json'))
			.mockResolvedValueOnce(fixture('comments-get-data.json'));

		expect(await tick.getTaskComments('projA', 'taskB')).toEqual(fixture('comments-get-list.json'));
		expect(await tick.getTaskComments('projA', 'taskB')).toEqual([
			{ id: 'comment000000000000000001', title: 'comment 1' },
		]);
		expect(await tick.getTaskComments('projA', 'taskB')).toEqual([
			{ id: 'comment000000000000000001', title: 'comment 1' },
		]);
		expect(mock).toHaveBeenNthCalledWith(
			1,
			'Get Task Comments',
			'https://api.ticktick.com/api/v2/project/projA/task/taskB/comments',
			'GET',
			undefined,
		);
	});

	it('GET comments fails closed (null) on unknown body or request failure', async () => {
		const tick = makeTick(1);
		vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce({ unexpected: true })
			.mockResolvedValueOnce(null);
		expect(await tick.getTaskComments('projA', 'taskB')).toBeNull();
		expect(await tick.getTaskComments('projA', 'taskB')).toBeNull();
	});

	it('POST comment sends the web-client body and maps {ok,result} / numeric commentId / missing id', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce(fixture('comment-create-ok-result.json'))
			.mockResolvedValueOnce(fixture('comment-create-data-numeric.json'))
			.mockResolvedValueOnce(fixture('comment-create-missing-id.json'));

		const ok = await tick.addTaskComment('projA', 'taskB', 'comment 1');
		expect(ok).toEqual({ id: 'comment000000000000000003', title: 'comment 1' });
		expect(mock).toHaveBeenNthCalledWith(
			1,
			'Add Task Comment',
			'https://api.ticktick.com/api/v2/project/projA/task/taskB/comment',
			'POST',
			expect.any(Object),
		);
		const body = mock.mock.calls[0]![3] as Record<string, unknown>;
		expect(Object.keys(body).sort()).toEqual(
			['createdTime', 'id', 'isNew', 'mentions', 'projectId', 'taskId', 'title', 'userProfile'].sort(),
		);
		expect(body).toMatchObject({
			taskId: 'taskB',
			projectId: 'projA',
			title: 'comment 1',
			mentions: [],
			userProfile: { isMyself: true },
			isNew: true,
		});
		expect(String(body.id)).toMatch(/^[a-f0-9]{24}$/);

		const numeric = await tick.addTaskComment('projA', 'taskB', 'fallback');
		expect(numeric).toEqual({ id: '1730000000123', title: 'comment 2' });

		const missing = await tick.addTaskComment('projA', 'taskB', 'fallback title');
		const missingBody = mock.mock.calls[2]![3] as Record<string, unknown>;
		expect(missing).toEqual({ id: String(missingBody.id), title: 'fallback title' });
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-missing-id.json'), 'fallback')).toBeNull();
	});

	it('POST comment handles empty HTTP 200 body by falling back to the client id', async () => {
		h.requestUrl.mockReset();
		h.requestUrl.mockResolvedValue({
			status: 200,
			headers: {},
			text: fixtureText('comment-create-empty-200.txt'),
			json: {},
		});
		const tick = makeTick(1);

		const created = await tick.addTaskComment('projA', 'taskB', 'vault line');

		const request = h.requestUrl.mock.calls[0]![0] as { method: string; url: string; body: string };
		const sent = JSON.parse(request.body) as Record<string, unknown>;
		expect(request.method).toBe('POST');
		expect(request.url).toBe('https://api.ticktick.com/api/v2/project/projA/task/taskB/comment');
		expect(created).toEqual({ id: String(sent.id), title: 'vault line' });
		expect(created!.id).toMatch(/^[a-f0-9]{24}$/);
	});

	it('PUT comment sends title-only body to the comment path and DELETE uses the same path', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce(fixture('comment-update-put-response.json'))
			.mockResolvedValueOnce({});

		const updated = await tick.updateTaskComment('projA', 'taskB', 'cid', 'edited title');
		expect(updated).toEqual({ id: 'comment000000000000000003', title: 'edited title' });
		expect(mock).toHaveBeenNthCalledWith(
			1,
			'Update Task Comment',
			'https://api.ticktick.com/api/v2/project/projA/task/taskB/comment/cid',
			'PUT',
			{ title: 'edited title' },
		);
		expect(buildUpdateTaskCommentBody('x'.repeat(2000))).toEqual({ title: 'x'.repeat(1024) });

		expect(await tick.deleteTaskComment('projA', 'taskB', 'cid')).toBe(true);
		expect(mock).toHaveBeenNthCalledWith(
			2,
			'Delete Task Comment',
			'https://api.ticktick.com/api/v2/project/projA/task/taskB/comment/cid',
			'DELETE',
			undefined,
		);
	});

	it('buildAddTaskCommentBody clips titles and keeps the web-client keys', () => {
		const body = buildAddTaskCommentBody('projA', 'taskB', 'x'.repeat(2000));
		expect(body).toMatchObject({
			projectId: 'projA',
			taskId: 'taskB',
			title: 'x'.repeat(1024),
			mentions: [],
			userProfile: { isMyself: true },
			isNew: true,
		});
	});
});

describe('QA-3 errors and session contract', () => {
	beforeEach(() => {
		localStorage.clear();
		h.requestUrl.mockReset();
	});

	it('429 error body is surfaced as rate-limit lastError and the pull throws without moving checkpoint', async () => {
		h.requestUrl.mockResolvedValue({
			status: 429,
			headers: {},
			text: fixtureText('error-429.json'),
			json: fixture('error-429.json'),
		});
		const tick = makeTick(42);

		expect(await tick.getProjects()).toEqual([]);
		expect(tick.lastError).toMatchObject({ statusCode: 429, operation: 'Get Projects' });

		await expect(tick.getUpdatedTasks(1)).rejects.toThrow(/no response/);
		expect(tick.checkpoint).toBe(42);
	});

	it('500 JSON and HTML <title> error bodies are mapped into lastError', async () => {
		h.requestUrl
			.mockResolvedValueOnce({
				status: 500,
				headers: {},
				text: fixtureText('error-500.json'),
				json: fixture('error-500.json'),
			})
			.mockResolvedValueOnce({
				status: 500,
				headers: {},
				text: fixtureText('error-html-500.txt'),
				get json() { throw new Error('not json'); },
			});
		const tick = makeTick(1);

		expect(await tick.getProjects()).toEqual([]);
		expect(tick.lastError).toMatchObject({
			statusCode: 500,
			errorMessage: fixture('error-500.json'),
		});

		expect(await tick.getProjects()).toEqual([]);
		expect(tick.lastError).toMatchObject({
			statusCode: 500,
			errorMessage: '500 Internal Server Error',
		});
	});

	it('unparseable 200 body fails closed and records lastError', async () => {
		h.requestUrl.mockResolvedValue({
			status: 200,
			headers: {},
			text: fixtureText('unparseable-200.txt'),
			get json() { throw new Error('not json'); },
		});
		const tick = makeTick(1);

		expect(await tick.getProjects()).toEqual([]);
		expect(tick.lastError).toMatchObject({ statusCode: 200, operation: 'Get Projects' });
	});

	it('session signin response and set-cookie headers are parsed and persisted', async () => {
		h.requestUrl.mockResolvedValue({
			status: 200,
			headers: fixture('session-headers.json'),
			text: fixtureText('session-signin.json'),
			json: fixture('session-signin.json'),
		});
		const tick = new Tick({
			username: 'user@example.invalid',
			password: 'synthetic-password',
			baseUrl: 'ticktick.com',
			token: 'synthetic-token',
			checkPoint: 0,
		});

		const session = await tick.login();

		expect(session).toEqual({
			token: 'synthetic-session-token',
			inboxId: 'inbox00000000000000000001',
		});
		const request = h.requestUrl.mock.calls[0]![0] as { method: string; url: string; headers: Record<string, string>; body: string };
		expect(request.method).toBe('POST');
		expect(request.url).toBe('https://ticktick.com/api/v2/user/signon?wc=true&remember=true');
		expect(request.headers['x-device']).toBeTruthy();
		expect(JSON.parse(request.body)).toEqual({
			username: 'user@example.invalid',
			password: 'synthetic-password',
		});
		expect(tick.cookies).toEqual(fixture<string[]>('session-headers.json')['set-cookie']);
		expect(tick.cookieHeader).toBe(tick.cookies.join('; ') + ';');
		expect(localStorage.getItem('TTS_Cookies')).toBe(tick.cookieHeader);
	});
});

describe('QA-3 projects/groups/sections/tags contract', () => {
	it('maps projects, wrapped project groups, sections and tags fixtures', async () => {
		const tick = makeTick(1);
		const mock = vi.spyOn(tick, 'makeRequest')
			.mockResolvedValueOnce(fixture('projects.json'))
			.mockResolvedValueOnce(fixture('project-groups.json'))
			.mockResolvedValueOnce(fixture('project-sections.json'))
			.mockResolvedValueOnce(fixture('tags.json'));

		const projects = await tick.getProjects();
		expect(projects.map(p => p.id)).toEqual([
			'project000000000000000001',
			'project000000000000000002',
		]);
		expect(mock).toHaveBeenNthCalledWith(
			1,
			'Get Projects',
			'https://api.ticktick.com/api/v2/projects',
			'GET',
			undefined,
		);

		const groups = await tick.getProjectGroups();
		expect(groups).toEqual([
			expect.objectContaining({ id: 'group000000000000000001', name: 'Work' }),
		]);
		expect(mock).toHaveBeenNthCalledWith(
			2,
			'Get Project Groups',
			'https://api.ticktick.com/api/v2/batch/check/0',
			'GET',
			undefined,
		);

		const sections = await tick.getProjectSections('project000000000000000001');
		expect(sections).toEqual([{ id: 1001, projectId: 1000, name: 'Backlog', sortOrder: 0 }]);
		expect(mock).toHaveBeenNthCalledWith(
			3,
			'Get Project Sections',
			'https://api.ticktick.com/api/v2/column/project/project000000000000000001',
			'GET',
			undefined,
		);

		const tags = await tick.getTags();
		expect(tags.map(t => t.name)).toEqual(['work', 'obsidian']);
		expect(mock).toHaveBeenNthCalledWith(
			4,
			'Get Tags',
			'https://api.ticktick.com/api/v2/tags',
			'GET',
			undefined,
		);
	});
});
