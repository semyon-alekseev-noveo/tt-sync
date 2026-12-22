import { describe, expect, it, vi } from 'vitest';
import { parseTaskCommentFromApiResponse } from '@/api/taskComments';
import { fixture } from './fixtures';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

describe('BUG-COMMENT-PUSH-NO-ID parseTaskCommentFromApiResponse', () => {
	it('accepts direct id/commentId and falls back to the local title', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-bare.json'), 'fallback'))
			.toEqual({ id: 'comment000000000000000005', title: 'bare' });
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-direct-numeric.json'), 'fallback'))
			.toEqual({ id: '42', title: 'fallback' });
	});

	it('unwraps ok/result and data response shapes', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-ok-result.json'), 'fallback'))
			.toEqual({ id: 'comment000000000000000003', title: 'comment 1' });
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-data-string.json'), 'fallback'))
			.toEqual({ id: 'comment000000000000000004', title: 'from data' });
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-result-only.json'), 'fallback'))
			.toEqual({ id: 'comment000000000000000006', title: 'result only' });
	});

	it('returns null for missing id, failed ok flag, or non-object responses', () => {
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-ok-false.json'), 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse(fixture('comment-create-missing-id.json'), 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse(null, 'fallback')).toBeNull();
		expect(parseTaskCommentFromApiResponse('nope', 'fallback')).toBeNull();
	});
});
