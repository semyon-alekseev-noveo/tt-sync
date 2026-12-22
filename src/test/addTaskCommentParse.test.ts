import { describe, expect, it } from 'vitest';
import { parseTaskCommentFromApiResponse } from '@/api/index';
import { fixture } from './api/fixtures';

describe('parseTaskCommentFromApiResponse', () => {
	it('unwraps { ok, result }', () => {
		expect(parseTaskCommentFromApiResponse(
			fixture('comment-create-ok-result.json'),
			'fallback',
		)).toEqual({ id: 'comment000000000000000003', title: 'comment 1' });
	});

	it('accepts a bare comment object', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-bare.json'), 'fallback'))
			.toEqual({ id: 'comment000000000000000005', title: 'bare' });
	});

	it('unwraps { data }', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-data-string.json'), 'plain'))
			.toEqual({ id: 'comment000000000000000004', title: 'from data' });
	});

	it('unwraps result without ok', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-result-only.json'), 'fb'))
			.toEqual({ id: 'comment000000000000000006', title: 'result only' });
	});

	it('returns null when id is missing', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-missing-id.json'), 'fb')).toBeNull();
	});

	it('coerces numeric comment ids from TickTick JSON', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-numeric-id.json'), 'fb'))
			.toEqual({ id: '12345', title: 'numeric id' });
	});
});
