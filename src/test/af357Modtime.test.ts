import { describe, expect, it, vi } from 'vitest';
import { Tick } from '@/api';

describe('AF-357-MODTIME', () => {
	it('a tag-only update sends a fresh modifiedTime so the delta sees it', async () => {
		const api = new Tick({ token: 'test-token', baseUrl: 'example.test', checkPoint: 0 });
		const spy = vi.spyOn(api, 'makeRequest').mockResolvedValue({ id2error: {} });

		await api.updateTask({
			id: 'abcdefabcdefabcdefabcdef',
			projectId: 'inbox1',
			title: 'tag-only probe',
			tags: ['probe'],
			modifiedTime: '2000-01-01T00:00:00+0000',
		} as never);

		const body = spy.mock.calls[0]?.[3] as { update: Array<{ modifiedTime: string; tags: string[] }> };
		expect(body.update).toHaveLength(1);
		expect(body.update[0].tags).toEqual(['probe']);
		expect(body.update[0].modifiedTime).not.toBe('2000-01-01T00:00:00+0000');
		expect(Date.parse(body.update[0].modifiedTime)).toBeGreaterThan(Date.parse('2020-01-01T00:00:00Z'));
	});
});
