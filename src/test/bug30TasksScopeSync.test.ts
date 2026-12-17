/**
 * Regression tests from the 30 Tasks/ pilot scope probe (2026-12-17):
 * - ordered list `1. [x]` must not be treated as a checkbox task;
 * - empty `- [ ]` must be blank, not a task titled `- [ ]`;
 * - shallow nested bullets must not be duplicated by generated Abyss comments;
 * - checkFileForNewTasks must track line shifts after a preceding write.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => {
	class TFile {
		path: string;
		name: string;
		basename: string;
		constructor(path = '') {
			this.path = path;
			this.name = path.split('/').pop() ?? path;
			this.basename = this.name.replace(/\.md$/, '');
		}
	}
	class TFolder {}
	class Notice {
		constructor(..._a: unknown[]) {}
	}
	return { TFile, TFolder, Notice };
});

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

import { TFile } from 'obsidian';
import { mergeAbyssBlock } from '@/abyssFormat';
import { TaskParser } from '@/taskParser';
import { getSettings, updateSettings } from '@/settings';
import { TaskModificationDetector } from '@/services/TaskModificationDetector';
import { NewFileMap } from '@/services/NewFileMap';

const saved = { ...getSettings() };

describe('30 Tasks scope sync regressions', () => {
	beforeAll(() => {
		updateSettings({
			abyssTasksFormat: true,
			syncScopeFolders: ['30 Tasks/'],
			stopInjectingTickTickTag: true,
			syncNoteContextTags: false,
			tagMappings: [],
			tagListMappings: [],
			statusMappings: [],
			statusListMappings: [],
		}, { persist: false });
	});
	afterAll(() => updateSettings(saved, { persist: false }));

	const parser = () => {
		const p = new TaskParser({} as never, {} as never);
		p.plugin = {
			taskParser: p,
			dateMan: {
				parseDates: () => ({}),
				stripDatesFromLine: (s: string) => s,
				formatDateToISO: () => '',
				addDatesToLine: (s: string) => s,
			},
			app: { vault: { getName: () => 'V' } },
		} as never;
		return p;
	};

	it('ordered list items with [x] are not task lines', () => {
		const p = parser();
		expect(p.isMarkdownTask('1. [x] **MR 3** text')).toBe(false);
		expect(p.isMarkdownTask('- [ ] normal task')).toBe(true);
		expect(p.isLineTrackedForSync('1. [x] **MR 3** text', '30 Tasks/a.md')).toBe(false);
	});

	it('empty - [ ] is blank and not tracked', () => {
		const p = parser();
		expect(p.getTaskContentFromLineText('- [ ]').trim()).toBe('');
		expect(p.isLineTrackedForSync('- [ ]', '30 Tasks/a.md')).toBe(false);
		expect(p.isLineTrackedForSync('- [ ]   ', '30 Tasks/a.md')).toBe(false);
		expect(p.isLineTrackedForSync('- [ ] real task', '30 Tasks/a.md')).toBe(true);
	});

	it('mergeAbyssBlock keeps shallow nested bullets and drops generated duplicates', () => {
		const task = '- [x] **0. Host** %%[ticktick_id:: 6b236687c9bb24cab58ed83e]%%';
		const gen = [
			task,
			'\t- Ubuntu 24.04.5',
			'\t- Public IPv4',
		].join('\n');
		const oldChild = ['  - Ubuntu 24.04.5', '  - Public IPv4'];
		const out = mergeAbyssBlock(gen, oldChild).split('\n');
		expect(out).toEqual([task, '  - Ubuntu 24.04.5', '  - Public IPv4']);
		// idempotent on the second merge
		expect(mergeAbyssBlock(out.join('\n'), out.slice(1))).toBe(out.join('\n'));
	});

	it('checkFileForNewTasks tracks line shift after an earlier write inserts lines', async () => {
		const content = ['- [ ] first', '- [ ] second', '- [ ] third', ''].join('\n');
		const file = new TFile('30 Tasks/probe.md');
		const app = {
			metadataCache: { getFileCache: () => ({ listItems: [] }) },
			vault: { getAbstractFileByPath: () => file, cachedRead: async () => content, read: async () => content },
			workspace: { getLeavesOfType: () => [] },
		};
		const plugin = {
			app,
			fileOperation: { readFileContent: async () => content },
			fileMetadataService: { getFileMetadata: async () => undefined },
			taskParser: parser(),
		} as never;
		const detector = new TaskModificationDetector(app as never, plugin as never);
		const calls: Array<{ line: number; text: string }> = [];
		detector.addNewTask = vi.fn(async (lineTxt, line, _editor, _cursor, fileMap: NewFileMap) => {
			calls.push({ line: line ?? -1, text: lineTxt });
			if (calls.length === 1) {
				// simulate writing a task plus one generated child line
				fileMap.replaceLines(line ?? 0, 1, `${lineTxt}\n\t- > generated`);
			}
		});
		await detector.checkFileForNewTasks('30 Tasks/probe.md');
		expect(calls.filter(c => c.text)).toEqual([
			{ line: 0, text: '- [ ] first' },
			{ line: 2, text: '- [ ] second' },
			{ line: 3, text: '- [ ] third' },
		]);
	});
});
