import { describe, expect, it, vi } from 'vitest';
import { TaskParser } from '@/taskParser';
import { getSettings } from '@/settings';

vi.mock('@/db/projects', () => ({ getAllProjects: vi.fn().mockResolvedValue([{ id: 'na', name: 'nextAction' }, { id: 'pr', name: 'Projects' }]) }));
vi.mock('@/utils/logger', () => ({ default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() } }));

function mk(resolve: unknown, cached: unknown, noteForParent: (id: string) => string | undefined = () => undefined) {
	const p = new TaskParser({} as unknown, {} as unknown);
	p.plugin = { taskParser: p, fileMetadataService: { getFilepathForTask: () => 'x.md' },
		fileTaskQueries: { getDefaultProjectIdForFilepath: async () => 'inbox' },
		taskRepository: { loadTaskById: async () => cached },
		projectScheme: { enabled: () => true, resolveForFile: () => resolve, isParentId: (id: string) => id === 'PARENT', noteForParent, tagForPath: () => 'project/p' },
		dateMan: { parseDates: () => ({}), stripDatesFromLine: (s: string) => s, formatDateToISO: () => '', addDatesToLine: (s: string) => s },
		app: { vault: { getName: () => 'V' } } } as unknown as typeof p.plugin;
	return p;
}
const ID = 'abcdefabcdefabcdefabcdef';
const LINE = `- [ ] step #type/next #ticktick %%[ticktick_id:: ${ID}]%%`;
const fm = { getTaskItems: () => [], getTaskRecord: () => ({ task: LINE, parentId: '', taskLines: [] }) };

describe('project tasks are flat + tag-linked', () => {
	Object.assign((getSettings as unknown as () => Record<string, unknown>)(), { noteDelimiter: '', fileLinksInTickTick: 'noLink',
		stopInjectingTickTickTag: true, abyssTasksFormat: true, syncNotes: false, tagMappings: [],
		tagListMappings: [{ tag: 'type/next', list: 'nextAction' }] });

	/** Run with the status→list table active (it is SoT over tagListMappings). */
	async function withStatusList<T>(fn: () => Promise<T>): Promise<T> {
		const s = getSettings() as unknown as Record<string, unknown>;
		const prev = s.statusListMappings;
		s.statusListMappings = [{ char: '!', list: 'nextAction', listId: 'na' }];
		try { return await fn(); } finally { s.statusListMappings = prev; }
	}

	it('AF-PROJ-TAG-PUSH + AF-PROJ-FLAT-NO-PARENT: project tag, no parentId, stage list', async () => {
		const t = await mk({ parentId: 'PARENT', listId: 'pr', tag: 'project/p', notePath: 'p.md' }, undefined)
			.convertLineToTask(LINE, 0, 'p.md', fm as never, null);
		expect(t.parentId).toBe('');
		expect(t.projectId).toBe('na');
		expect(t.tags).toContain('project/p');
	});

	it('AF-PROJ-TAG-PUSH: line moved to a non-project file keeps its project tag (legacy fallback)', async () => {
		const t = await mk(undefined, { parentId: 'PARENT', projectId: 'pr' }, () => 'p.md')
			.convertLineToTask(LINE, 0, 'inbox.md', fm as never, null);
		expect(t.parentId).toBe('');
		expect(t.projectId).toBe('na');
		expect(t.tags).toContain('project/p');
	});

	it('non-project task: tag decides list', async () => {
		const t = await mk(undefined, { parentId: '' }).convertLineToTask(LINE, 0, 'inbox.md', fm as never, null);
		expect([t.parentId, t.projectId]).toEqual(['', 'na']);
	});

	it('AF-PROJ-NO-FLAT-DUPLICATE: a project tag on the line is not flattened', async () => {
		const line = `- [ ] step #project/p #ticktick %%[ticktick_id:: ${ID}]%%`;
		const t = await mk({ parentId: 'PARENT', listId: 'pr', tag: 'project/p', notePath: 'p.md' }, undefined)
			.convertLineToTask(line, 0, 'p.md', fm as never, null);
		expect(t.tags).toContain('project/p');
		expect(t.tags).not.toContain('project-p');
	});

	it('AF-STAGE-LIST-ROOT: a root checkbox symbol selects the list without a project', async () => {
		const line = `- [!] next #ticktick %%[ticktick_id:: ${ID}]%%`;
		const t = await withStatusList(() =>
			mk(undefined, { parentId: '' }).convertLineToTask(line, 0, 'inbox.md', fm as never, null));
		expect(t.projectId).toBe('na');
		expect(t.tags).not.toContain('status/next');
	});

	it('AF-PROJ-MOVE-TASK: a line moved into a project note gets the tag, keeps its stage list', async () => {
		const line = `- [!] moved #ticktick %%[ticktick_id:: ${ID}]%%`;
		const t = await withStatusList(() =>
			mk({ parentId: 'PARENT', listId: 'pr', tag: 'project/p', notePath: 'p.md' }, { parentId: '', projectId: 'na' })
				.convertLineToTask(line, 0, 'p.md', fm as never, null));
		expect(t.parentId).toBe('');
		expect(t.tags).toContain('project/p');
		expect(t.projectId).toBe('na');
	});
});
