import { describe, expect, it, vi } from 'vitest';

const listMaps = vi.fn().mockResolvedValue([]);

vi.mock('@/db/taskCommentMaps', () => ({
	listCommentMapsForTask: (...args: unknown[]) => listMaps(...args),
	upsertCommentMap: vi.fn().mockResolvedValue(undefined),
	deleteCommentMap: vi.fn().mockResolvedValue(undefined),
	commentMapId: (taskId: string, fp: string) => `${taskId}:${fp}`,
}));
import {
	abyssDescriptionToNote,
	extractAbyssCommentThreads,
	stripLegacyCommentsBlock,
} from '@/abyssFormat';
import {
	canSkipAbyssCommentNetwork,
	formatApiCommentAsAbyssLines,
	migrateLegacyCommentsInContent,
	syncAbyssCommentsToTickTick,
} from '@/abyssCommentSync';
import { upsertCommentMap } from '@/db/taskCommentMaps';
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import { getSettings } from '@/settings';

describe('abyssCommentSync', () => {
	it('splits description from comments for API push', () => {
		const lines = ['\t- > описание', '\t- 2026-10-19 18:00: vault comment'];
		expect(abyssDescriptionToNote(lines)).toBe('описание');
		const threads = extractAbyssCommentThreads(lines);
		expect(threads).toHaveLength(1);
		expect(threads[0].body).toBe('2026-10-19 18:00: vault comment');
	});

	it('BUG-PULL-COMMENT-STALE: sibling comment bullets are separate threads', () => {
		const lines = [
			'\t- 2026-10-19 20:00: alpha',
			'\t  more',
			'\t- beta',
		];
		const threads = extractAbyssCommentThreads(lines);
		expect(threads.map(t => t.body)).toEqual(['2026-10-19 20:00: alpha\nmore', 'beta']);
		expect(threads.map(t => t.fingerprint)).toEqual(['2026-10-19 20:00: alpha more', 'beta']);
	});

	it('formats API comment as Abyss line', () => {
		const createdTime = '2026-10-19T18:05:00+07:00';
		const lines = formatApiCommentAsAbyssLines(
			{ id: 'c1', title: 'hello\nworld', createdTime },
			'\t',
		);
		// Stamp is local wall-clock of createdTime (CI is UTC; the owner machine may not be).
		const d = new Date(createdTime);
		const pad = (n: number) => String(n).padStart(2, '0');
		const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
		expect(lines[0]).toContain(`${stamp}: hello`);
		expect(lines[1]).toBe('\t  world');
	});

	it('BUG-COMMENT-PULL-DOUBLE-STAMP strips ISO prefix before vault stamp on pull', () => {
		const lines = formatApiCommentAsAbyssLines(
			{
				id: 'c1',
				title: '2026-10-21T12:09:07+07:00: comment 2',
				createdTime: '2026-10-21T07:46:14+0000',
			},
			'\t',
		);
		expect(lines[0]).not.toContain('T12:09:07');
		expect(lines[0]).toMatch(/comment 2$/);
		expect(lines[0]).toMatch(/^\t- \d{4}-\d{2}-\d{2} \d{2}:\d{2}: comment 2$/);
	});

	it('migrates legacy Comments block from content', () => {
		const { description, legacyBodies } = migrateLegacyCommentsInContent(
			'desc\n\nComments:\n2026-10-14 09:00: old',
		);
		expect(description).toBe('desc');
		expect(legacyBodies.length).toBeGreaterThan(0);
		expect(stripLegacyCommentsBlock('a\n\nComments:\nb')).toBe('a');
	});

	it('syncAbyssCommentsViaApi defaults on in fork settings', () => {
		const s = getSettings() as { syncAbyssCommentsViaApi?: boolean };
		expect(s.syncAbyssCommentsViaApi).toBe(true);
	});
});
