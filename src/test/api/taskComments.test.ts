import { describe, expect, it, vi } from 'vitest';
import { parseTaskCommentFromApiResponse } from '@/api/taskComments';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

describe('BUG-COMMENT-PUSH-NO-ID parseTaskCommentFromApiResponse', () => {
	it('accepts direct id/commentId and falls back to the local title', () => {
		expect(parseTaskCommentFromApiResponse({ id: 'c1', title: 'remote' }, 'fallback'))
			.toEqual({ id: 'c1', title: 'remote' });
		expect(parseTaskCommentFromApiResponse({ commentId: 42 }, 'fallback'))
			.toEqual({ id: '42', title: 'fallback' });
	});

	it('unwraps ok/result and data response shapes', () => {
		expect(parseTaskCommentFromApiResponse({ ok: true, result: { id: 'c2' } }, 'fallback'))
			.toEqual({ id: 'c2', title: 'fallback' });
		expect(parseTaskCommentFromApiResponse({ data: { id: 'c3', title: 'from data' } }, 'fallback'))
			.toEqual({ id: 'c3', title: 'from data' });
		expect(parseTaskCommentFromApiResponse({ result: { id: 'c4' } }, 'fallback'))
			.toEqual({ id: 'c4', title: 'fallback' });
	});

	it('returns null for missing id, failed ok flag, or non-object responses', () => {
		expect(parseTaskCommentFromApiResponse({ ok: false, result: { id: 'c5' } }, 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse({ title: 'no id' }, 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse(null, 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse('nope', 'fallback')).toBeNull();
	});
});
