/**
 * ARCH-6 (#374) — pure planner tests (no Obsidian mocks).
 */
import { describe, expect, it } from 'vitest';
import type { ITask } from '@/api/types/Task';
import type { TaskModifications } from '@/sync/vault-push/taskModification/types';
import {
	planModificationNotice,
	planNewTaskCreatedNotice,
	planNewTaskErrorNotice,
	planNewTaskSkippedNotice,
	planParentChangeCommands,
	planProjectMoveCommands,
	planTaskStatusCommands,
	planDetachWriteCommands,
	planTtGoneDetachNotice,
} from '@/sync/planners/taskModificationPlanners';
import {
	planBackupErrorNotice,
	planBackupSavedNotice,
	planTaskClosedNotice,
	planTaskReopenedNotice,
} from '@/sync/planners/taskOperationsPlanners';
import {
	planCheckCompletedNotice,
	planDetachedMarkersNotice,
	planOrphanAddedNotice,
	planOrphanDeletedNotice,
	planRebindFailedNotice,
	planRemovedDeletedFilesNotice,
} from '@/sync/planners/checkDatabasePlanners';
import {
	planCancelDuplicateResolutionNotice,
	planDuplicateCheckErrorNotice,
	planDuplicateLineNotice,
	planTasksNotFoundNotice,
} from '@/sync/planners/syncFilesPlanners';
import { executeSyncCommands, runNoticeCommands, type SyncCommandHost } from '@/sync/planners/executor';
import type { SyncCommand } from '@/sync/planners/commands';
import type { NotifierPort } from '@/ports';

function mods(overrides: Partial<TaskModifications> = {}): TaskModifications {
	return {
		titleModified: false,
		tagsModified: false,
		statusModified: false,
		datesModified: false,
		parentIdModified: false,
		priorityModified: false,
		taskItemsModified: false,
		notesModified: false,
		projectMoved: false,
		repeatFlagModified: false,
		remindersModified: false,
		...overrides,
	};
}

function task(overrides: Partial<ITask> = {}): ITask {
	return {
		id: 'task-1',
		projectId: 'proj-1',
		title: 'Task',
		status: 0,
		parentId: '',
		...overrides,
	} as ITask;
}

function fakeNotifier(): { notifier: NotifierPort; calls: string[] } {
	const calls: string[] = [];
	return {
		calls,
		notifier: {
			info: (message, timeout) => calls.push(`info:${message}${timeout ? `:${timeout}` : ''}`),
			warn: (message, timeout) => calls.push(`warn:${message}${timeout ? `:${timeout}` : ''}`),
			error: (message, timeout) => calls.push(`error:${message}${timeout ? `:${timeout}` : ''}`),
		},
	};
}

describe('ARCH-6 sync planners', () => {
	it('plans modification notice with stable field ordering', () => {
		const commands = planModificationNotice('t1', mods({
			titleModified: true, statusModified: true, tagsModified: true, notesModified: true,
		}));
		expect(commands).toEqual([
			{ type: 'notice', level: 'info', message: 'Task t1 updated: content, status, tags, notes' },
		]);
	});

	it('plans project move and parent change as move commands followed by notices', () => {
		const oldTask = task({ projectId: 'old' });
		const newTask = task({ projectId: 'new' });
		expect(planProjectMoveCommands(newTask, oldTask, 'a.md', 'b.md')).toEqual([
			{ type: 'moveTaskProject', task: newTask, fromProject: 'old', toProject: 'new' },
			{ type: 'notice', level: 'info', message: 'Task task-1 moved from a.md to b.md', timeout: 5000 },
		]);
		const saved = task({ parentId: 'old-parent' });
		const line = task({ parentId: 'new-parent', projectId: 'proj-2' });
		expect(planParentChangeCommands('t1', saved, line, 'Old', 'New')).toEqual([
			{ type: 'moveTaskParent', taskId: 't1', oldParentId: 'old-parent', newParentId: 'new-parent', projectId: 'proj-2' },
			{ type: 'notice', level: 'info', message: 'Task t1 parent changed from "Old" to "New"', timeout: 5000 },
		]);
	});

	it('plans status close/open commands and notices', () => {
		expect(planTaskStatusCommands(task({ status: 2 }))).toEqual([
			{ type: 'closeTask', taskId: 'task-1', projectId: 'proj-1' },
			{ type: 'notice', level: 'info', message: 'Task task-1 status updated' },
		]);
		expect(planTaskStatusCommands(task({ status: 0 }))[0]).toEqual({
			type: 'openTask', taskId: 'task-1', projectId: 'proj-1',
		});
	});

	it('plans new-task lifecycle/error/skip notices and detach write commands', () => {
		expect(planNewTaskCreatedNotice(false, 'Buy milk', 'id1')).toEqual([
			{ type: 'notice', level: 'info', message: 'New TickTick task created: Buy milk (ID: id1)' },
		]);
		expect(planNewTaskCreatedNotice(true, 'Buy milk', 'id1')[0]).toMatchObject({
			type: 'notice',
			message: expect.stringContaining('Reattached existing TickTick task'),
		});
		expect(planNewTaskSkippedNotice('Dup', 'ambiguous-orphans')[0]).toMatchObject({
			type: 'notice', level: 'warn', timeout: 10000,
		});
		expect(planNewTaskErrorNotice(new Error('boom'), false)[0]).toMatchObject({
			type: 'notice', level: 'error', timeout: 8000,
			message: expect.stringContaining('The task was not modified'),
		});
		expect(planNewTaskErrorNotice(new Error('boom'), true)[0]).toMatchObject({
			type: 'notice', level: 'error', timeout: 8000,
			message: expect.stringContaining('vault marker/hash update failed'),
		});
		expect(planDetachWriteCommands({
			taskId: 't', filepath: 'n.md', snapshot: 'a', next: 'b', notify: true,
		})).toEqual([
			{ type: 'write', filepath: 'n.md', text: 'b' },
			{ type: 'notice', level: 'info', message: expect.stringContaining('markers detached'), timeout: 10000 },
		]);
		expect(planDetachWriteCommands({
			taskId: 't', filepath: 'n.md', snapshot: 'a', next: 'a', notify: true,
		})).toEqual([]);
		expect(planTtGoneDetachNotice(2)[0]).toMatchObject({ type: 'notice', level: 'info', timeout: 10000 });
	});

	it('plans TaskOperations, checkDatabase and syncFiles notices', () => {
		expect(planTaskClosedNotice('t1')[0]).toEqual({ type: 'notice', level: 'info', message: 'Task t1 is closed.' });
		expect(planTaskReopenedNotice('t1')[0]).toEqual({ type: 'notice', level: 'info', message: 'Task t1 is reopened.' });
		expect(planBackupSavedNotice('b.csv')[0]).toEqual({ type: 'notice', level: 'info', message: 'TickTick backup saved: b.csv' });
		expect(planBackupErrorNotice(new Error('disk'))[0]).toEqual({
			type: 'notice', level: 'error', message: 'An error occurred while creating TickTick backup: disk', timeout: 5000,
		});
		expect(planRemovedDeletedFilesNotice(2)[0]).toMatchObject({ type: 'notice', message: 'Removed 2 non-existent file(s) from the local sync cache.' });
		expect(planOrphanAddedNotice(3, 2, 1)[0]).toMatchObject({ type: 'notice', timeout: 8000 });
		expect(planOrphanDeletedNotice(3)[0]).toMatchObject({ type: 'notice', message: 'Deleted 3 orphaned task(s) from TickTick.' });
		expect(planDetachedMarkersNotice(2)[0]).toMatchObject({ type: 'notice', timeout: 8000 });
		expect(planRebindFailedNotice()[0]).toMatchObject({ type: 'notice', level: 'error', timeout: 8000 });
		expect(planCheckCompletedNotice()[0]).toEqual({ type: 'notice', level: 'info', message: 'Local sync cache check completed.' });
		expect(planDuplicateLineNotice('n.md', ['a', 'b'])[0]).toMatchObject({ type: 'notice', level: 'warn', timeout: 8000 });
		expect(planCancelDuplicateResolutionNotice()[0]).toMatchObject({ type: 'notice', level: 'error', timeout: 10000 });
		expect(planDuplicateCheckErrorNotice(new Error('bad'))[0]).toMatchObject({ type: 'notice', level: 'error', timeout: 5000 });
		expect(planTasksNotFoundNotice()[0]).toMatchObject({ type: 'notice', level: 'info', timeout: 5000 });
	});

	it('executor runs notice/action commands in order through ports', async () => {
		const { notifier, calls } = fakeNotifier();
		runNoticeCommands([
			{ type: 'notice', level: 'info', message: 'one' },
			{ type: 'notice', level: 'warn', message: 'two', timeout: 5000 },
			{ type: 'notice', level: 'error', message: 'three' },
		], notifier);
		expect(calls).toEqual(['info:one', 'warn:two:5000', 'error:three']);

		const order: string[] = [];
		const host: SyncCommandHost = {
			notify: (level, message) => order.push(`notice:${level}:${message}`),
			moveTaskProject: async (_task, from, to) => order.push(`move:${from}->${to}`),
			closeTask: async (id) => order.push(`close:${id}`),
			write: async (path, text) => order.push(`write:${path}:${text}`),
			reload: (path) => order.push(`reload:${path ?? ''}`),
		};
		const commands: SyncCommand[] = [
			{ type: 'moveTaskProject', task: task(), fromProject: 'a', toProject: 'b' },
			{ type: 'notice', level: 'info', message: 'moved' },
			{ type: 'closeTask', taskId: 't1', projectId: 'p1' },
			{ type: 'write', filepath: 'n.md', text: 'x' },
			{ type: 'reload', filepath: 'n.md' },
		];
		await executeSyncCommands(commands, host);
		expect(order).toEqual([
			'move:a->b',
			'notice:info:moved',
			'close:t1',
			'write:n.md:x',
			'reload:n.md',
		]);
	});
});
