/**
 * AF-PROJECT-QUERY — Abyss `projects.membershipQuery` evaluator.
 *
 * TTS must use the same membership rule as Abyss instead of its own
 * folder + `system/project` convention; otherwise a note is a project in one
 * system and an ordinary note in the other.
 */
import { describe, expect, it } from 'vitest';
import { compileProjectQuery, projectQueryRequirements } from '@/projectQuery';

const evalQuery = (query: string, input: Parameters<NonNullable<ReturnType<typeof compileProjectQuery>>>[0]) => {
	const fn = compileProjectQuery(query);
	expect(fn).toBeTypeOf('function');
	return fn!(input);
};

describe('AF-PROJECT-QUERY', () => {
	const kitchen = { path: '10 Projects/Kitchen.md', tags: ['system/project', 'system/moc'], frontmatter: {} };

	it('matches the pilot query: #tag and path prefix', () => {
		expect(evalQuery('#system/project and "10 Projects/"', kitchen)).toBe(true);
		expect(evalQuery('#system/project and "10 Projects/"', { path: '00 Inbox/x.md', tags: ['system/project'] })).toBe(false);
		expect(evalQuery('#system/project and "10 Projects/"', { path: '10 Projects/x.md', tags: [] })).toBe(false);
	});

	it('matches a tag or a child tag, case-insensitively', () => {
		expect(evalQuery('#system/project', { path: 'a.md', tags: ['System/Project'] })).toBe(true);
		expect(evalQuery('#system/project', { path: 'a.md', tags: ['system/project/active'] })).toBe(true);
		expect(evalQuery('#system/project', { path: 'a.md', tags: ['system/projection'] })).toBe(false);
	});

	it('supports key=value frontmatter and quoted values', () => {
		expect(evalQuery('status=active', { path: 'a.md', tags: [], frontmatter: { status: 'active' } })).toBe(true);
		expect(evalQuery('status="active"', { path: 'a.md', tags: [], frontmatter: { status: 'active' } })).toBe(true);
		expect(evalQuery('status=active', { path: 'a.md', tags: [], frontmatter: { status: 'done' } })).toBe(false);
	});

	it('supports glob paths', () => {
		expect(evalQuery('"10 Projects/**"', { path: '10 Projects/sub/Kitchen.md', tags: [] })).toBe(true);
		expect(evalQuery('"10 Projects/*.md"', { path: '10 Projects/Kitchen.md', tags: [] })).toBe(true);
		expect(evalQuery('"10 Projects/*.md"', { path: '10 Projects/sub/Kitchen.md', tags: [] })).toBe(false);
	});

	it('supports not / or / parentheses', () => {
		expect(evalQuery('not #inbox', { path: 'a.md', tags: ['project'] })).toBe(true);
		expect(evalQuery('#inbox or #project', { path: 'a.md', tags: ['project'] })).toBe(true);
		expect(evalQuery('(#inbox or #project) and "10 Projects/"', { path: '10 Projects/a.md', tags: ['project'] })).toBe(true);
		expect(evalQuery('(#inbox or #project) and "10 Projects/"', { path: '20 Notes/a.md', tags: ['project'] })).toBe(false);
	});

	it('returns undefined for empty or broken queries (caller falls back)', () => {
		expect(compileProjectQuery('')).toBeUndefined();
		expect(compileProjectQuery('   ')).toBeUndefined();
		expect(compileProjectQuery('#a and')).toBeUndefined();
		expect(compileProjectQuery('(#a')).toBeUndefined();
	});

	it('derives what a newly created project note must carry', () => {
		expect(projectQueryRequirements('#system/project and "10 Projects/"')).toEqual({
			tags: ['system/project'], prefixes: ['10 Projects/'], frontmatter: {}, guaranteed: true,
		});
		expect(projectQueryRequirements('#project')).toMatchObject({ tags: ['project'], guaranteed: true });
		expect(projectQueryRequirements('status=active and #area/work')).toMatchObject({
			tags: ['area/work'], frontmatter: { status: 'active' }, guaranteed: true,
		});
	});

	it('flags queries it cannot guarantee by editing a note', () => {
		expect(projectQueryRequirements('#a or #b')?.guaranteed).toBe(false);
		expect(projectQueryRequirements('not #inbox')?.guaranteed).toBe(false);
		expect(projectQueryRequirements('"10 Projects/**"')?.guaranteed).toBe(false);
		expect(projectQueryRequirements('')).toBeUndefined();
	});
});
