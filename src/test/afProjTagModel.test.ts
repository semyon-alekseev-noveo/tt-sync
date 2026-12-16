import { describe, expect, it } from 'vitest';
import { planProjectMarker, projectSlug, projectTagForPath, projectTagsByPath, statusSlug, orphanMarkerIds, isProjectTag } from '@/projectScheme';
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

	it('AF-PROJ-SLUG-COLLISION: duplicate basenames get deterministic distinct tags', () => {
		const a = '10 Projects/Foo.md';
		const b = '10 Projects/Archive/Foo.md';
		const map = projectTagsByPath([a, b]);
		expect(map.get(a)).toMatch(/^project\/foo-[a-z0-9]{1,6}$/);
		expect(map.get(b)).toMatch(/^project\/foo-[a-z0-9]{1,6}$/);
		expect(map.get(a)).not.toBe(map.get(b));
		expect(projectTagsByPath([a]).get(a)).toBe('project/foo');
	});

	it('AF-PROJ-STATUS-TAG: sanitizes unknown status names', () => {
		expect(statusSlug('wip')).toBe('wip');
		expect(statusSlug('🟡 Paused')).toBe('paused');
		expect(statusSlug('in progress')).toBe('in-progress');
		expect(statusSlug('done')).toBeUndefined();
		const plan = planProjectMarker({ path: PATH, tags: [TAG], status: '🟡 Paused' });
		expect(plan.tags).toContain('project-status/paused');
	});

	it('AF-PROJ-ORPHAN: warns only for previously paired markers', () => {
		const parents = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
		expect(orphanMarkerIds(parents, new Set(['b']), { a: {}, c: {} })).toEqual(['a', 'c']);
		expect(orphanMarkerIds(parents, new Set(['a', 'b', 'c']), { a: {} })).toEqual([]);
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

		const multiline = planProjectMarker({ path: PATH, tags: [TAG], desc: '', description: 'line1\nline2' });
		expect(multiline.desc).toBe('line1\nline2');
	});

	it('AF-PROJ-MARKER: accepts a collision-safe tag override', () => {
		const plan = planProjectMarker({ path: PATH, tag: 'project/custom', tags: [], status: undefined });
		expect(plan.tags).toContain('project/custom');
	});

	it('AF-PROJ-MARKER-IDEMPOTENT: tag order from TickTick is not a change', () => {
		const plan = planProjectMarker({
			path: PATH,
			tags: [TAG, 'project-status/wip', 'project', 'obsidian'],
			status: 'wip',
		});
		expect(plan.changed).toBe(false);

		const removed = planProjectMarker({
			path: PATH,
			tags: [TAG, 'project-status/wip', 'project', 'obsidian'],
			status: 'done',
		});
		expect(removed.changed).toBe(true);
	});
});

describe('AF-PROJ-TAG-PULL', () => {
	it('routes by project tag first, then by legacy parent id', () => {
		const svc = new ProjectSchemeService({} as never, {} as never);
		(svc as unknown as { tagToPath: Map<string, string> }).tagToPath = new Map([['p', '10 Projects/P.md']]);
		(svc as unknown as { parents: Map<string, string> }).parents = new Map([['PARENT', '10 Projects/Legacy.md']]);

		expect(svc.noteForTask({ tags: ['project/p'] })).toBe('10 Projects/P.md');
		expect(svc.noteForTask({ tags: ['other'], parentId: 'PARENT' })).toBe('10 Projects/Legacy.md');
		expect(svc.noteForTask({ tags: ['other'] })).toBeUndefined();
	});

	it('AF-PROJ-SUBTASK-ROUTE: walks parentId to a project task or legacy marker', () => {
		const svc = new ProjectSchemeService({} as never, {} as never);
		(svc as unknown as { tagToPath: Map<string, string> }).tagToPath = new Map([['p', '10 Projects/P.md']]);
		(svc as unknown as { parents: Map<string, string> }).parents = new Map([['MARKER', '10 Projects/Legacy.md']]);
		const byId = new Map<string, { tags?: string[]; parentId?: string }>([
			['P_TASK', { tags: ['obsidian', 'project/p'], parentId: '' }],
			['LEGACY_PARENT', { tags: [], parentId: 'MARKER' }],
			['CYCLE_A', { tags: [], parentId: 'CYCLE_B' }],
			['CYCLE_B', { tags: [], parentId: 'CYCLE_A' }],
		]);

		// TT-born subtask: no tag of its own, project lives on the parent task.
		expect(svc.noteForTask({ tags: [], parentId: 'P_TASK' }, byId)).toBe('10 Projects/P.md');
		// Grandchild: walks two levels.
		expect(svc.noteForTask({ tags: [], parentId: 'CHILD' }, new Map([
			...byId,
			['CHILD', { tags: [], parentId: 'P_TASK' }],
		]))).toBe('10 Projects/P.md');
		// Legacy chain: task -> parent -> marker.
		expect(svc.noteForTask({ tags: [], parentId: 'LEGACY_PARENT' }, byId)).toBe('10 Projects/Legacy.md');
		// Cycles terminate.
		expect(svc.noteForTask({ tags: [], parentId: 'CYCLE_A' }, byId)).toBeUndefined();
		// Without a lookup the old behaviour is unchanged.
		expect(svc.noteForTask({ tags: [], parentId: 'P_TASK' })).toBeUndefined();
	});

	it('AF-PROJ-NO-NOTE-MIRROR: finds the project note for a flat task by its tag', () => {
		const svc = new ProjectSchemeService({} as never, {} as never);
		(svc as unknown as { tagToPath: Map<string, string> }).tagToPath = new Map([['p', '10 Projects/P.md']]);
		(svc as unknown as { parents: Map<string, string> }).parents = new Map([['PARENT', '10 Projects/Legacy.md']]);

		expect(svc.noteForContext({ tags: ['obsidian', 'project/p'] })).toBe('10 Projects/P.md');
		expect(svc.noteForContext({ parentId: 'PARENT', tags: ['project/p'] })).toBe('10 Projects/Legacy.md');
		expect(svc.noteForContext({ tags: ['obsidian'] })).toBeUndefined();
	});
});
