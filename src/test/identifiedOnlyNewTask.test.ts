/**
 * TP-NEW-TASK-NOT-5S: debounced open-note push (`identifiedOnly`) must not
 * create a task from a half-typed new checkbox; it only scans marked lines.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSettings } from '@/settings';
import { TaskParser } from '@/taskParser';

vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock('@/db/projects', () => ({
	getAllProjects: vi.fn().mockResolvedValue([{ id: 'in', name: 'TTS-Inbox' }]),
}));

import { TFile } from 'obsidian';
import { TaskModificationDetector } from '@/services/TaskModificationDetector';

function mockTFile(path: string): TFile {
	const f = { path } as TFile;
	Object.setPrototypeOf(f, TFile.prototype);
	return f;
}

describe('TP-NEW-TASK-NOT-5S identifiedOnly file scan', () => {
	const taskId = 'abcdefabcdefabcdefabcdef';
	const filepath = '00 Inbox/open-note.md';

	beforeEach(() => {
		Object.assign(getSettings() as Record<string, unknown>, {
			syncNotes: true,
			abyssTasksFormat: true,
			syncScopeFolders: ['00 Inbox/'],
			syncedLists: ['TTS-Inbox'],
			SyncTag: '',
			tagListMappings: [],
			tagMappings: [],
		});
	});

	it('skips an unmarked new checkbox but still scans a marked line', async () => {
		const newLine = '- [ ] Brand new unchecked checkbox';
		const markedLine = `- [ ] Existing task %%[ticktick_id:: ${taskId}]%%`;
		const fileContent = [newLine, markedLine, ''].join('\n');
		const parser = new TaskParser({} as never, {} as never);
		parser.plugin = {
			taskParser: parser,
			fileMetadataService: { getFilepathForTask: async () => filepath },
			app: { vault: { getName: () => 'V', getAbstractFileByPath: () => mockTFile(filepath) } },
			projectScheme: {
				ensurePushContext: vi.fn(),
				isParentTask: () => false,
				isParentId: () => false,
				enabled: () => false,
			},
			taskRepository: {
				loadTaskById: vi.fn(),
				loadLocalTaskById: vi.fn(),
				upsertTask: vi.fn(),
			},
			tickTickRestAPI: { updateTask: vi.fn(), getTaskById: vi.fn() },
			fileTaskQueries: { getDefaultProjectIdForFilepath: async () => 'in' },
		} as unknown as typeof parser.plugin;

		const plugin = {
			taskParser: parser,
			projectScheme: parser.plugin.projectScheme,
			taskRepository: parser.plugin.taskRepository,
			tickTickRestAPI: parser.plugin.tickTickRestAPI,
			fileMetadataService: parser.plugin.fileMetadataService,
			fileOperation: { readFileContent: async () => fileContent },
			fileTaskQueries: parser.plugin.fileTaskQueries,
			saveSettings: vi.fn(),
		};
		const tfile = mockTFile(filepath);
		const app = {
			metadataCache: { getFileCache: () => ({ listItems: [] }) },
			vault: {
				getAbstractFileByPath: () => tfile,
				read: async () => fileContent,
				cachedRead: async () => fileContent,
			},
		};
		const detector = new TaskModificationDetector(app as never, plugin as never);
		const scanLine = vi.spyOn(detector, 'checkLineForModifications').mockResolvedValue(false as never);

		await detector.checkFileForModifications(filepath, undefined, { identifiedOnly: true });

		expect(scanLine).toHaveBeenCalledTimes(1);
		expect(scanLine.mock.calls[0][1]).toBe(markedLine);
		expect(scanLine.mock.calls[0][2]).toBe(1);
	});
});
