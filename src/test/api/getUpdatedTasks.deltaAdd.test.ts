import { describe, expect, it, vi, type Mock } from 'vitest';
import { Tick } from '@/api/index';
import { fixture } from './fixtures';

vi.mock('obsidian', () => ({
	Platform: { isIosApp: false, isAndroidApp: false, isDesktopApp: true, isMobileApp: false },
	requestUrl: vi.fn(),
}));

vi.mock('@/settings', () => ({
	getSettings: vi.fn(() => ({})),
	updateSettings: vi.fn(),
}));

describe('getUpdatedTasks delta parsing', () => {
	it('merges syncTaskBean.add into update (dida-cli / pyticktick shape)', async () => {
		const tick = new Tick({ token: 't', baseUrl: 'ticktick.com', checkPoint: 100 });
		const mock = vi.spyOn(tick, 'makeRequest') as unknown as Mock;
		mock.mockResolvedValue(fixture('batch-check-delta.json'));

		const result = await tick.getUpdatedTasks(100);
		expect(result.update.map(t => t.id)).toEqual([
			'task000000000000000000002',
			'task000000000000000000003',
		]);
		expect(result.delete).toEqual(['task000000000000000000004']);
		expect(tick.checkpoint).toBe(1730000100000);
	});
});
