import { describe, expect, it } from 'vitest';
import {
	abyssRegionEnd,
	classifyChildren,
	mergeAbyssBlock,
	noteToAbyssLines,
} from '@/abyssFormat';

/**
 * BUG-NOTE-BODY-ACCUMULATE (#334).
 *
 * Real pilot shape (`00 Inbox/abyss-active.md`, task 6ae42373d07c7a23f9eed4e5):
 * an Abyss `- >` body (indent tab) was followed by the *classic* note dialect
 * written earlier with `abyssTasksFormat` OFF — `getSettings().noteDelimiter`
 * (61 dashes) and body lines at a two-space prefix, including whitespace-only
 * blank lines (`'  '`). On every relink the region parser stopped at the first
 * `'  '`, so only copy #1 was seen; the classic block and all later `- >`
 * copies stayed orphaned and a fresh copy was appended. Result: N copies.
 */

const TASK = '- [ ] think how to connect ticktick context and obsidian context #obsidian #inbox #note/abyss-active %%[ticktick_id:: 6ae42373d07c7a23f9eed4e5]%%';

/** TickTick content — one clean copy, nested `- [ ]` list items and `---` separators. */
const BODY = [
	'# Context',
	'',
	'ticktick - gtd',
	'obsidian - note management',
	'',
	'I need a simple system of having the same perspectives in both programs.',
	'---',
	'',
	'# Plan',
	'- [ ]  step 1',
	'- [ ]  step 2',
	'',
	'---',
	'',
	'Result Review',
	'',
	'- [ ]  что я понял ?',
	'- [ ]  что получилось, а что нет ?',
	'- [ ]  что изменим в следующий раз ?',
];

const DELIMITER = '-------------------------------------------------------------';

const abyssCopy = (ind: string) => BODY.map(l => (l.length ? `${ind}- > ${l}` : `${ind}- >`));

const classicCopy = () => {
	const lines = [`  ${DELIMITER}`];
	// Classic writer prefixes every note line with two spaces; blank lines stay two spaces.
	for (const l of BODY) lines.push(l.length ? `  ${l}` : '  ');
	lines.push(`  ${DELIMITER}`);
	return lines;
};

const FILE = [
	'# Клиент',
	TASK,
	...abyssCopy('\t'), // copy 1
	...classicCopy(), // legacy OFF-mode dialect
	...abyssCopy('\t'), // copy 2
	...abyssCopy('\t'), // copy 3
	'- [ ] next #inbox %%[ticktick_id:: 6700aaaabbbbccccdddd0002]%%',
];

const TASK_IDX = 1;
const NEXT_IDX = FILE.indexOf('- [ ] next #inbox %%[ticktick_id:: 6700aaaabbbbccccdddd0002]%%');

describe('BUG-NOTE-BODY-ACCUMULATE', () => {
	it('region spans indented whitespace-only lines up to the sibling task', () => {
		// The old parser stopped at the first `'  '` inside the classic block.
		expect(abyssRegionEnd(FILE, TASK_IDX)).toBe(NEXT_IDX - 1);
	});

	it('classifies the real `- >` lines as desc even beside the shallower classic block', () => {
		const end = abyssRegionEnd(FILE, TASK_IDX);
		const child = FILE.slice(TASK_IDX + 1, end + 1);
		const kinds = classifyChildren(child, 4);
		// Every `- >` body line (nested `- [ ]` and `---` included) is description.
		child.forEach((line, i) => {
			if (line.trim().startsWith('- >')) expect(kinds[i]).toBe('desc');
		});
		// Classic two-space dialect is foreign content, never a description.
		child.forEach((line, i) => {
			if (line.startsWith('  ')) expect(kinds[i]).toBe('keep');
		});
	});

	it('relink replaces the body with one copy and removes the legacy duplicate', () => {
		const end = abyssRegionEnd(FILE, TASK_IDX);
		const child = FILE.slice(TASK_IDX + 1, end + 1);
		const gen = [TASK, ...noteToAbyssLines(BODY.join('\n'), '\t')].join('\n');
		const out = mergeAbyssBlock(gen, child).split('\n');

		expect(out[0]).toBe(TASK);
		// One canonical body: each description line appears exactly as often as in TT content
		// (`---` and blank lines legitimately repeat).
		const expected = BODY.filter(l => l.length);
		for (const l of new Set(expected)) {
			const want = expected.filter(x => x === l).length;
			const got = out.filter(o => o === `\t- > ${l}`).length;
			expect(got, l).toBe(want);
		}
		expect(out.filter(l => l.trim() === '- >').length).toBe(BODY.filter(l => l.length === 0).length);
		// Legacy classic block is gone: no raw two-space body, no delimiter.
		expect(out.some(l => l.startsWith('  ') && l.trim().length > 0)).toBe(false);
		expect(out.some(l => l.trim() === DELIMITER)).toBe(false);
		expect(out.filter(l => l.trim() === '- > # Context').length).toBe(1);
		expect(out.length).toBe(noteToAbyssLines(BODY.join('\n'), '\t').length + 1);
	});

	it('collapses copies that precede the classic block (the real pilot order)', () => {
		const file = [
			'# Клиент',
			TASK,
			...abyssCopy('\t'),
			...abyssCopy('\t'),
			...abyssCopy('\t'),
			...classicCopy(),
			...abyssCopy('\t'),
			'- [ ] next #inbox %%[ticktick_id:: 6700aaaabbbbccccdddd0002]%%',
		];
		const end = abyssRegionEnd(file, 1);
		const child = file.slice(2, end + 1);
		const gen = [TASK, ...noteToAbyssLines(BODY.join('\n'), '\t')].join('\n');
		const out = mergeAbyssBlock(gen, child).split('\n');
		expect(out.filter(l => l.trim() === '- > # Context').length).toBe(1);
		expect(out.some(l => l.trim() === DELIMITER)).toBe(false);
		expect(out.filter(l => l.trim() === '- >').length).toBe(BODY.filter(l => l.length === 0).length);
	});

	it('is idempotent — a second merge on its own output does not grow', () => {
		const end = abyssRegionEnd(FILE, TASK_IDX);
		const child = FILE.slice(TASK_IDX + 1, end + 1);
		const gen = [TASK, ...noteToAbyssLines(BODY.join('\n'), '\t')].join('\n');
		const once = mergeAbyssBlock(gen, child);
		const twice = mergeAbyssBlock(once, once.split('\n').slice(1));
		expect(twice).toBe(once);
	});

	it('keeps a genuine local description edit (does not overwrite with TT copy)', () => {
		const end = abyssRegionEnd(FILE, TASK_IDX);
		const child = FILE.slice(TASK_IDX + 1, end + 1);
		const edited = '\t- > локальная правка которой нет в TT';
		const withEdit = [edited, ...child];
		const gen = [TASK, ...noteToAbyssLines(BODY.join('\n'), '\t')].join('\n');
		const out = mergeAbyssBlock(gen, withEdit, BODY.join('\n'));
		expect(out).toContain(edited);
	});
});
