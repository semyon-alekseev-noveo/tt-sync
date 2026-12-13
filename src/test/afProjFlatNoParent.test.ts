/**
 * AF-PROJ-FLAT-NO-PARENT: a project task without a TickTick parent must stay
 * at indent 0 in the project note.
 *
 * Live finding 2026-12-13: the note ended up with tab-only "ghost" child lines
 * after the last task (repair added one more every pass), and a TT-born flat
 * task appended after them was re-read as a child (`\t- [!] ...`).
 */
import { describe, expect, it } from 'vitest';
import { App, TFile } from 'obsidian';
import { repairProjectNoteTasks } from '@/projectScheme';
import { getSettings } from '@/settings';
import { NewFileMap } from '@/services/NewFileMap';

const isTask = (l: string) => /^\t*- \[[ xX!]\]/.test(l);
const id = (l: string) => l.match(/ticktick_id:: ([0-9a-f]+)/)?.[1] ?? null;

describe('AF-PROJ-FLAT-NO-PARENT: repair keeps project tasks flat', () => {
	it('does not turn the trailing empty line into an indented ghost child', () => {
		const lines = [
			'## Active Zone',
			'- [!] P1 AZ task %%[ticktick_id:: aaaaaaaaaaaaaaaaaaaaaaaa]%%',
			'',
		];
		const out = repairProjectNoteTasks(lines, 'pppppppppppppppppppppppp', isTask, id);
		expect(out.filter(l => /^\s+$/.test(l) && l.length > 0)).toEqual([]);
	});

	it('is idempotent: a second pass does not add more ghost lines', () => {
		const lines = [
			'## Active Zone',
			'- [!] P1 AZ task %%[ticktick_id:: aaaaaaaaaaaaaaaaaaaaaaaa]%%',
			'',
		];
		const once = repairProjectNoteTasks(lines, 'pppppppppppppppppppppppp', isTask, id);
		const twice = repairProjectNoteTasks(once, 'pppppppppppppppppppppppp', isTask, id);
		expect(twice).toEqual(once);
	});

	it('does not grow a legacy whitespace-only line on the next pass', () => {
		const lines = [
			'## Active Zone',
			'- [!] P1 AZ task %%[ticktick_id:: aaaaaaaaaaaaaaaaaaaaaaaa]%%',
			'\t',
			'',
		];
		const out = repairProjectNoteTasks(lines, 'pppppppppppppppppppppppp', isTask, id);
		expect(out.filter(l => l === '\t')).toHaveLength(1);
	});
});

const taskParserStub = {
	isMarkdownTask: (line: string) => /^\s*-\s*\[[ xX!?~=-]\]/.test(line),
	getTickTickId: (line: string) => line.match(/%%\[ticktick_id::\s*(\S+?)\]%%/)?.[1] ?? null,
	hasTickTickId: (line: string) => /%%\[ticktick_id::/.test(line),
	getLineItemId: () => null,
	getNumTabs: (line: string) => (line.match(/^\t*/)?.[0] ?? '').length,
	getTabs: (line: string) => line.match(/^\t*/)?.[0] ?? '',
};

function makeFileMap(content: string): NewFileMap {
	Object.assign(getSettings(), { abyssTasksFormat: true });
	return new NewFileMap(
		{ metadataCache: { getFileCache: () => ({ listItems: [] }) } } as unknown as App,
		{
			taskParser: taskParserStub,
			projectScheme: { isParentId: () => false },
			fileOperation: { readFileContent: async () => content },
		} as never,
		({ path: '10 Projects/P.md' } as unknown) as TFile,
	);
}

describe('AF-PROJ-FLAT-NO-PARENT: insertion', () => {
	it('adds a flat task before trailing blank lines, never after an indented blank', async () => {
		const AZ = '- [!] P1 AZ task %%[ticktick_id:: aaaaaaaaaaaaaaaaaaaaaaaa]%%';
		const NEW = '- [!] P1 TT-BORN TASK %%[ticktick_id:: bbbbbbbbbbbbbbbbbbbbbbbb]%%';
		const before = ['## Active Zone', AZ, '\t', '\t', ''].join('\n');
		const fileMap = makeFileMap(before);
		await fileMap.init(before);

		fileMap.addTask(
			{ id: 'bbbbbbbbbbbbbbbbbbbbbbbb', parentId: '', title: 'P1 TT-BORN TASK', tags: ['project/p'] } as never,
			NEW,
		);

		const lines = fileMap.getFileLines().split('\n');
		const newLine = lines.find(l => l.includes('bbbbbbbbbbbbbbbbbbbbbbbb'));
		expect(newLine).toBe(NEW);
		expect(lines.indexOf(NEW)).toBe(2);
	});
});
