import { beforeEach, describe, expect, it } from 'vitest';
import {
	clearLocalLwwWins,
	consumeLocalLwwWin,
	defineLocalLwwRewrite,
	isLocalLwwRewrite,
	markLocalLwwWin,
} from '@/sync/localLwwWin';

describe('RISK-PULL-WINS-LOCAL local LWW hint', () => {
	beforeEach(() => clearLocalLwwWins());

	it('consumes a marked task id exactly once', () => {
		markLocalLwwWin('task-1');
		expect(consumeLocalLwwWin('task-1')).toBe(true);
		expect(consumeLocalLwwWin('task-1')).toBe(false);
	});

	it('ignores empty ids and unknown tasks', () => {
		markLocalLwwWin('');
		expect(consumeLocalLwwWin('')).toBe(false);
		expect(consumeLocalLwwWin('task-unknown')).toBe(false);
	});

	it('clearLocalLwwWins drops pending marks', () => {
		markLocalLwwWin('task-1');
		markLocalLwwWin('task-2');
		clearLocalLwwWins();
		expect(consumeLocalLwwWin('task-1')).toBe(false);
		expect(consumeLocalLwwWin('task-2')).toBe(false);
	});

	it('defineLocalLwwRewrite stores a non-enumerable flag for Dexie safety', () => {
		const task: Record<string, unknown> = { id: 't' };
		defineLocalLwwRewrite(task);
		expect(isLocalLwwRewrite(task)).toBe(true);
		expect(Object.keys(task)).toEqual(['id']);
		expect(JSON.parse(JSON.stringify(task))).toEqual({ id: 't' });
		expect(isLocalLwwRewrite({ id: 'plain' })).toBe(false);
	});
});
