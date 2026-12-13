import { describe, expect, it } from 'vitest';
import { planProjectMarker, projectSlug, projectTagForPath, isProjectTag } from '@/projectScheme';
import { ProjectSchemeService } from '@/services/ProjectSchemeService';

const PATH = '10 Projects/TTS-PILOT- Phase C test.md';
const TAG = 'project/tts-pilot-phase-c-test';

describe('AF-PROJ-TAG-MODEL', () => {
	it('AF-PROJ-MARKER: project slug/tag helpers', () => {
		expect(projectSlug(PATH)).toBe('tts-pilot-phase-c-test');
		expect(projectTagForPath(PATH)).toBe(TAG);
		expect(isProjectTag(TAG)).toBe(true);
		expect(isProjectTag('project-status/wip')).toBe(false);
	});

	it('AF-PROJ-MARKER: marker gets the project tag and keeps existing tags', () => {
		const plan = planProjectMarker({ path: PATH, tags: ['project', 'obsidian'], status: undefined });
		expect(plan.tags).toContain(TAG);
		expect(plan.tags).toContain('project');
		expect(plan.tags).toContain('obsidian');
		expect(plan.changed).toBe(true);
	});

	it('AF-PROJ-STATUS-TAG: status name becomes a marker tag; done does not', () => {
		const wip = planProjectMarker({ path: PATH, tags: [TAG], status: 'wip' });
		expect(wip.tags).toContain('project-status/wip');
		const done = planProjectMarker({ path: PATH, tags: [TAG], status: 'done' });
		expect(done.tags.some(t => t.startsWith('project-status/'))).toBe(false);
	});

	it('AF-PROJ-DESC: 3-way description (Obsidian wins unless only TickTick changed)', () => {
		const first = planProjectMarker({ path: PATH, tags: [TAG], desc: '', description: 'goal' });
		expect(first.desc).toBe('goal');
		expect(first.writeDescription).toBeUndefined();

		const noteChanged = planProjectMarker({ path: PATH, tags: [TAG], desc: 'old', description: 'new', lastDescription: 'old' });
		expect(noteChanged.desc).toBe('new');
		expect(noteChanged.writeDescription).toBeUndefined();

		const ttChanged = planProjectMarker({ path: PATH, tags: [TAG], desc: 'new', description: 'old', lastDescription: 'old' });
		expect(ttChanged.desc).toBe('new');
		expect(ttChanged.writeDescription).toBe('new');

		const conflict = planProjectMarker({ path: PATH, tags: [TAG], desc: 'tt', description: 'note', lastDescription: 'x' });
		expect(conflict.desc).toBe('note');
		expect(conflict.writeDescription).toBeUndefined();
	});
});

describe('AF-PROJ-TAG-PULL', () => {
	it('routes by project tag first, then by legacy parent id', () => {
		const svc = new ProjectSchemeService({} as never, {} as never);
		(svc as unknown as { slugToPath: Map<string, string> }).slugToPath = new Map([['p', '10 Projects/P.md']]);
		(svc as unknown as { parents: Map<string, string> }).parents = new Map([['PARENT', '10 Projects/Legacy.md']]);

		expect(svc.noteForTask({ tags: ['project/p'] })).toBe('10 Projects/P.md');
		expect(svc.noteForTask({ tags: ['other'], parentId: 'PARENT' })).toBe('10 Projects/Legacy.md');
		expect(svc.noteForTask({ tags: ['other'] })).toBeUndefined();
	});
});
