/**
 * Read the subset of the Abyss Tasks plugin data that TickTickSync needs.
 * Source of truth for project membership is `projects.membershipQuery`; the
 * inbox/capture settings are exposed for the GTD stage model.
 */
import type { App } from 'obsidian';

export interface AbyssInboxSettings {
	mode?: string;
	tag?: string;
	removeTagOnAssign?: boolean;
}

export interface AbyssPluginData {
	taskFilePath?: string;
	membershipQuery?: string;
	projectsFolder?: string;
	inbox?: AbyssInboxSettings;
}

const str = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v : undefined);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v as Record<string, unknown> : {});

export async function readAbyssPluginData(app: App): Promise<AbyssPluginData | undefined> {
	try {
		const raw = await app.vault.adapter.read('.obsidian/plugins/abyss-tasks/data.json');
		const data = rec(JSON.parse(raw));
		const projects = rec(data.projects);
		const inbox = rec(data.inbox);
		return {
			taskFilePath: str(data.taskFilePath),
			membershipQuery: str(projects.membershipQuery),
			projectsFolder: str(projects.createFolder),
			inbox: {
				mode: str(inbox.mode),
				tag: str(inbox.tag),
				removeTagOnAssign: typeof inbox.removeTagOnAssign === 'boolean' ? inbox.removeTagOnAssign : undefined,
			},
		};
	} catch {
		return undefined;
	}
}
