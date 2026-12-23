/**
 * UX-SET-PROJECT-LAYERS (#243) — project identity vs filter tags vs GTD stage.
 * Copy / visibility contract only; no sync-semantics asserts.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import {
	GTD_STAGE_HEADING,
	GTD_STAGE_HELP,
	PROJECT_MAPPING_HELP,
	PROJECT_MAPPING_LABEL,
	PROJECT_SCHEME_HELP,
	PROJECT_SCHEME_LABEL,
	SOURCE_FILTER_TAGS_HELP,
	SOURCE_FILTER_TAGS_LABEL,
} from '@/ui/settings/settingsUxNames';

const SETTINGS_SVELTE_ROOT = join(__dirname, '../ui/settings');

describe('UX-SET-PROJECT-LAYERS (#243)', () => {
	it('source filter tags are labeled as a filter layer, not project identity', () => {
		expect(SOURCE_FILTER_TAGS_LABEL.toLowerCase()).toMatch(/source filter tags|note\/|proj\//);
		const help = SOURCE_FILTER_TAGS_HELP.toLowerCase();
		expect(help).toMatch(/note\//);
		expect(help).toMatch(/proj\//);
		expect(help).toMatch(/project scheme|parent/);
		expect(help).toMatch(/not project identity|does not replace parent/);
	});

	it('project scheme names parent identity and distinguishes projectTaskTags from proj/', () => {
		expect(PROJECT_SCHEME_LABEL.toLowerCase()).toBe('project scheme');
		const help = PROJECT_SCHEME_HELP.toLowerCase();
		expect(help).toMatch(/parent task/);
		expect(help).toMatch(/projecttasktags/);
		expect(help).toMatch(/proj\/<slug>/);
		expect(help).toMatch(/not a second project identity/);
	});

	it('GTD stage is separated from project identity', () => {
		const heading = GTD_STAGE_HEADING.toLowerCase();
		expect(heading).toMatch(/gtd stage/);
		expect(heading).toMatch(/not project/);
		const help = GTD_STAGE_HELP.toLowerCase();
		expect(help).toMatch(/list|tag/);
		expect(help).toMatch(/separate|not project|parent/);
	});

	it('legacy project mapping stays documented for notes outside the scheme', () => {
		expect(PROJECT_MAPPING_LABEL.toLowerCase()).toMatch(/default list|project mapping/);
		const help = PROJECT_MAPPING_HELP.toLowerCase();
		expect(help).toMatch(/default ticktick list/);
		expect(help).toMatch(/project-scheme notes use their parent task/);
		expect(help).toMatch(/other scoped notes/);
	});

	it('NotesSettings uses source-filter and project-mapping copy everywhere (no legacy label)', () => {
		const src = readFileSync(join(SETTINGS_SVELTE_ROOT, 'svelte/NotesSettings.svelte'), 'utf8');
		expect(src).toContain('SOURCE_FILTER_TAGS_LABEL');
		expect(src).toContain('SOURCE_FILTER_TAGS_HELP');
		expect(src).toContain('PROJECT_MAPPING_LABEL');
		expect(src).toContain('PROJECT_MAPPING_HELP');
		expect(src).not.toContain('Note / project context tags');
		expect(src).not.toContain('Project mapping (legacy)');
	});

	it('GtdSection separates project scheme from GTD stage and uses the new copy', () => {
		const src = readFileSync(join(SETTINGS_SVELTE_ROOT, 'svelte/sections/GtdSection.svelte'), 'utf8');
		expect(src).toContain('PROJECT_SCHEME_LABEL');
		expect(src).toContain('PROJECT_SCHEME_HELP');
		expect(src).toContain('GTD_STAGE_HEADING');
		expect(src).toContain('GTD_STAGE_HELP');
		expect(src).toContain('tts-gtd-stage-heading');
	});
});
