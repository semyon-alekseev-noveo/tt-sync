import { describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => ({ Notice: vi.fn() }));

import type { ITask } from '@/api/types/Task';
import {
	compareTasks,
	doTheSortMambo,
	getParent,
	sortChildrenfirst,
	sortTasks,
	sortTasksByLevel,
} from '@/sync/vault-pull/taskSort';

const task = (id: string, parentId = '', sortOrder = 0, extra: Partial<ITask> = {}): ITask => ({
	id,
	title: id,
	parentId,
	sortOrder,
	...extra,
} as ITask);

describe('taskSort (#66 extracted pull sort helpers)', () => {
	it('compareTasks puts parents before children and sorts roots by sortOrder', () => {
		const parent = task('p', '', 20);
		const child = task('c', 'p', 1);
		expect(compareTasks(parent, child)).toBeLessThan(0);
		expect(compareTasks(child, parent)).toBeGreaterThan(0);
		expect(compareTasks(task('a', '', 5), task('b', '', 10))).toBeLessThan(0);
		expect(compareTasks(task('a', 'parent-x'), task('b', 'parent-y'))).toBeGreaterThan(0);
	});

	it('getParent finds a task by id', () => {
		const a = task('a');
		expect(getParent('a', [a])).toBe(a);
		expect(getParent('missing', [a])).toBeUndefined();
	});

	it('sortChildrenfirst places descendants before their parents', () => {
		const parent = task('parent', '', 0, { childIds: ['child'] });
		const child = task('child', 'parent');
		const other = task('other');
		expect(sortChildrenfirst([parent, child, other]).map(t => t.id)).toEqual(['child', 'parent', 'other']);
	});

	it('sortTasks flattens hierarchy parent-first and treats orphans as roots', () => {
		const p = task('p');
		const c1 = task('c1', 'p');
		const c2 = task('c2', 'p');
		const orphan = task('orphan', 'missing-parent');
		expect(sortTasks([c1, p, orphan, c2]).map(t => t.id)).toEqual(['p', 'c1', 'c2', 'orphan']);
	});

	it('sortTasksByLevel sorts by depth then sortOrder and does not mutate input', () => {
		const input = [task('grand', 'child', 1), task('root2', '', 2), task('child', 'root1', 1), task('root1', '', 1)];
		const out = sortTasksByLevel(input.map(t => ({ ...t })));
		expect(out.map(t => [t.id, (t as ITask & { level: number }).level])).toEqual([
			['root1', 1],
			['root2', 1],
			['child', 2],
			['grand', 3],
		]);
		expect(input.map(t => t.id)).toEqual(['grand', 'root2', 'child', 'root1']);
	});

	it('doTheSortMambo returns a deep-copied sorted array', () => {
		const input = [task('child', 'root', 1), task('root', '', 1)];
		const out = doTheSortMambo(input);
		expect(out.map(t => t.id)).toEqual(['root', 'child']);
		expect(out[0]).not.toBe(input[1]);
	});

	it('sortTasksByLevel rejects circular parent chains', () => {
		const a = task('a', 'b');
		const b = task('b', 'a');
		expect(() => sortTasksByLevel([a, b])).toThrow('Circular parent-child dependency was found.');
	});
});
