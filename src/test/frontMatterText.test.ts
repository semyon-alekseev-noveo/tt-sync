import { describe, expect, it } from 'vitest';
import { parseFrontMatterText } from '@/frontMatterText';

describe('parseFrontMatterText', () => {
	it('returns undefined without a frontmatter block', () => {
		expect(parseFrontMatterText('# heading\n\ntext')).toBeUndefined();
	});

	it('parses scalars, quoted strings and booleans', () => {
		const fm = parseFrontMatterText(
			'---\nticktick_id: abc123\nstatus: "🟢 In Progress"\ndescription: \'quoted\'\nflag: true\ncount: 3\n---\nbody',
		);
		expect(fm).toEqual({
			ticktick_id: 'abc123',
			status: '🟢 In Progress',
			description: 'quoted',
			flag: true,
			count: 3,
		});
	});

	it('parses inline and block lists', () => {
		const inline = parseFrontMatterText('---\ntags: [system/project, "a b"]\n---\n');
		expect(inline?.tags).toEqual(['system/project', 'a b']);

		const block = parseFrontMatterText('---\ntags:\n  - system/project\n  - project/x\nstatus: active\n---\n');
		expect(block?.tags).toEqual(['system/project', 'project/x']);
		expect(block?.status).toBe('active');
	});

	it('parses block scalars', () => {
		const literal = parseFrontMatterText('---\ndescription: |\n  line1\n  line2\nstatus: active\n---\n');
		expect(literal?.description).toBe('line1\nline2');
		expect(literal?.status).toBe('active');

		const folded = parseFrontMatterText('---\ndescription: >\n  line1\n  line2\n---\n');
		expect(folded?.description).toBe('line1 line2');
	});

	it('keeps a description written outside Obsidian (the regression)', () => {
		const text = '---\ntags:\n  - system/project\nstatus: "🟢 In Progress"\ndescription: Probe description from Obsidian\n---\n# P\n';
		expect(parseFrontMatterText(text)?.description).toBe('Probe description from Obsidian');
	});
});
