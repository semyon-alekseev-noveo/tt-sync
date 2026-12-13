/**
 * AF-INBOX-NO-TAG — Inbox is the default list, not a tag.
 *
 * `#inbox` is never emitted to TickTick, never injected on pull, and cannot be
 * used as a routing/mapping tag.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { stripInboxTag } from '@/inboxStage';
import { parseTagListText } from '@/listMapping';
import { parseTagMappingText } from '@/tagMapping';

describe('AF-INBOX-NO-TAG', () => {
	it('strips the marker from any TT payload', () => {
		expect(stripInboxTag(['inbox', 'obsidian', 'Inbox', 'work'])).toEqual(['obsidian', 'work']);
	});

	it('mapping parsers reject an inbox row', () => {
		expect(parseTagListText('inbox = Inbox\ngtd/next = nextAction')).toEqual([
			{ tag: 'gtd/next', list: 'nextAction' },
		]);
		expect(parseTagMappingText('inbox = inbox-tt\narea/work = work')).toEqual([
			{ obsidian: 'area/work', ticktick: 'work' },
		]);
	});

	it('is wired into pull/push; pull never injects the tag', () => {
		const pull = readFileSync(join(__dirname, '../taskParser/convertToLine.ts'), 'utf8');
		expect(pull).toContain('stripInboxTag');
		expect(pull).not.toContain("lineTags = [...(lineTags ?? []), 'inbox']");
		const push = readFileSync(join(__dirname, '../taskParser/convertToTask.ts'), 'utf8');
		expect(push).toContain('isInboxTag');
	});
});
