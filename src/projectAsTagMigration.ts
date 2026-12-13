/**
 * One-time migration to the GTD "project = tag" model (PROJECT-AS-TAG-PLAN §7).
 *
 * Legacy state:
 *  - project tasks are subtasks of the marker (`parentId = marker id`), hidden in
 *    the Projects list;
 *  - stage lives in `status/*` tags and/or list-mapped `gtd/*` tags;
 *  - Inbox tasks may carry an `inbox` tag (Inbox is a list, not a tag).
 *
 * Target state: project tasks are flat, carry `project/<slug>` and live on a
 * stage list. The planner is pure; apply is a thin loop over the plan.
 */
import type { ITask } from '@/api/types/Task';
import type { IStatusMapping } from '@/statusMapping';
import { isStatusTag } from '@/statusMapping';
import type { IStatusListMapping } from '@/statusListMapping';
import { isTerminalStatusChar, listForStatusChar } from '@/statusListMapping';
import type { ITagListMapping } from '@/listMapping';
import { isListTag, listForTags } from '@/listMapping';

export interface MigrationLine {
	id: string;
	/** Checkbox char from the vault line (`!`, `?`, `=`, `~`, ` ` …). */
	char?: string;
}

export interface MigrationNote {
	path: string;
	markerId: string;
	tag: string;
	lines: MigrationLine[];
}

export interface MigrationTask {
	id: string;
	title?: string;
	parentId?: string;
	projectId: string;
	tags?: string[];
}

export interface MigrationProject {
	id: string;
	name: string;
}

export interface TaskMigration {
	taskId: string;
	title: string;
	reasons: string[];
	detachFrom?: string;
	addTags: string[];
	removeTags: string[];
	moveTo?: { id: string; name: string };
}

export interface MigrationPlan {
	tasks: TaskMigration[];
	warnings: string[];
	/** Tasks that need at least one write (always true for an entry in `tasks`). */
	changed: number;
}

export interface MigrationInput {
	notes: MigrationNote[];
	tasks: MigrationTask[];
	projects: MigrationProject[];
	statusListMappings?: IStatusListMapping[];
	statusMappings?: IStatusMapping[];
	tagListMappings?: ITagListMapping[];
}

const norm = (t: string) => t.replace(/^#/, '').trim().toLowerCase();
const same = (a: string, b: string) => norm(a) === norm(b);

/** Legacy `status/next` / `status-next` stage names → a list by the usual GTD names. */
const LEGACY_STAGE_NAMES: Record<string, RegExp> = {
	next: /^next/i,
	waiting: /^wait/i,
	planned: /^planned/i,
	someday: /^some\s*day/i,
};

function legacyStatusList(suffix: string, projects: MigrationProject[]): MigrationProject | undefined {
	const re = LEGACY_STAGE_NAMES[suffix];
	return re ? projects.find(p => re.test(p.name.trim())) : undefined;
}

function stageListForChar(char: string | undefined, input: MigrationInput): MigrationProject | undefined {
	if (char === undefined || isTerminalStatusChar(char)) return undefined;
	const id = listForStatusChar(char, input.statusListMappings, input.projects);
	return id ? input.projects.find(p => p.id === id) : undefined;
}

/**
 * Build the migration plan. Idempotent: on already-migrated tasks it returns no entries.
 * Marker tasks themselves are never touched.
 */
export function planProjectAsTagMigration(input: MigrationInput): MigrationPlan {
	const noteByMarker = new Map(input.notes.map(n => [n.markerId, n]));
	const lineByTask = new Map<string, MigrationLine>();
	for (const note of input.notes) for (const line of note.lines) lineByTask.set(line.id, line);

	const tasks: TaskMigration[] = [];
	const warnings: string[] = [];

	for (const task of input.tasks) {
		if (noteByMarker.has(task.id)) continue; // the marker: ProjectScheme owns it
		const tags = task.tags ?? [];
		const reasons: string[] = [];
		const add = new Map<string, string>();
		const remove = new Map<string, string>();
		let detachFrom: string | undefined;
		let moveTo: MigrationProject | undefined;

		const addTag = (tag: string) => { if (!tags.some(t => same(t, tag))) add.set(norm(tag), tag); };
		const removeTag = (tag: string) => remove.set(norm(tag), tag);

		// A. legacy project child → flat + project tag (+ stage list from the vault symbol)
		const note = task.parentId ? noteByMarker.get(task.parentId) : undefined;
		if (note) {
			detachFrom = note.markerId;
			reasons.push('project-child');
			addTag(note.tag);
			const line = lineByTask.get(task.id);
			if (line) {
				const list = stageListForChar(line.char, input);
				if (list) { moveTo = list; reasons.push(`project-child:${line.char}`); }
				else if (line.char === undefined) warnings.push(`${task.id}: no checkbox char in ${note.path}; list unchanged`);
			} else {
				warnings.push(`${task.id}: legacy project child has no line in ${note.path}; stage unknown, list unchanged`);
			}
		}

		// B1. legacy `status/*` stage tags → list, tag removed (`/` and `-` stay)
		for (const tag of tags) {
			const m = norm(tag).match(/^status[-/](.+)$/);
			if (!m) continue;
			if (isStatusTag(tag, input.statusMappings)) continue; // status/in-progress, status/cancelled
			const suffix = m[1];
			const list = legacyStatusList(suffix, input.projects);
			if (!list) {
				if (LEGACY_STAGE_NAMES[suffix]) {
					warnings.push(`${task.id}: ${tag} has no matching list; tag left in place`);
				}
				continue;
			}
			removeTag(tag);
			reasons.push(`stage-tag:${tag}`);
			if (!moveTo) moveTo = list;
			else if (moveTo.id !== list.id) warnings.push(`${task.id}: ${tag} wants ${list.name}, keeping ${moveTo.name}`);
		}

		// B2. list-mapped stage tags (legacy gtd/* / type/*) → list, tag removed
		for (const tag of tags) {
			if (!isListTag(tag, input.tagListMappings)) continue;
			const id = listForTags([tag], input.tagListMappings, input.projects, task.projectId);
			const list = id ? input.projects.find(p => p.id === id) : undefined;
			removeTag(tag);
			reasons.push(`stage-tag:${tag}`);
			if (list && !moveTo) moveTo = list;
			else if (list && moveTo && moveTo.id !== list.id) warnings.push(`${task.id}: ${tag} wants ${list.name}, keeping ${moveTo.name}`);
		}

		// C. `inbox` is the default list, not a tag
		for (const tag of tags) {
			if (norm(tag) === 'inbox') {
				removeTag(tag);
				reasons.push('inbox-tag');
			}
		}

		const addTags = [...add.values()];
		const removeTags = [...remove.values()].filter(t => !add.has(norm(t)));
		const listMoves = !!moveTo && moveTo.id !== task.projectId;
		if (!addTags.length && !removeTags.length && !detachFrom && !listMoves) continue;

		tasks.push({
			taskId: task.id,
			title: task.title || task.id,
			reasons,
			...(detachFrom ? { detachFrom } : {}),
			addTags,
			removeTags,
			...(listMoves && moveTo ? { moveTo: { id: moveTo.id, name: moveTo.name } } : {}),
		});
	}

	return { tasks, warnings, changed: tasks.length };
}

/** Minimal TickTick surface used by apply (kept structural so tests can fake it). */
export interface MigrationApi {
	moveTaskParent(taskId: string, oldParentId: string, newParentId: string, projectId: string): Promise<void>;
	moveTaskProject(task: ITask, fromProject: string, toProject: string): Promise<boolean>;
	updateTask(task: ITask): Promise<ITask | null>;
	getTaskById(id: string, projectId?: string): Promise<ITask | null>;
}

export interface ApplyResult {
	applied: number;
	failed: { taskId: string; error: string }[];
}

/**
 * Apply a plan. Each task is written once where possible:
 * detach (`parentMove`), optional list move (`projectMove` + update), tag update.
 * Fresh server rows are upserted so the next sync starts from the migrated state.
 */
export async function applyProjectAsTagMigration(
	plan: MigrationPlan,
	tasksById: Map<string, ITask>,
	api: MigrationApi,
	upsertTask: (task: ITask) => Promise<void>,
): Promise<ApplyResult> {
	const result: ApplyResult = { applied: 0, failed: [] };
	for (const entry of plan.tasks) {
		const task = tasksById.get(entry.taskId);
		if (!task) {
			result.failed.push({ taskId: entry.taskId, error: 'task not found in the fetched list' });
			continue;
		}
		try {
			const fromProject = task.projectId;
			if (entry.detachFrom) {
				await api.moveTaskParent(entry.taskId, entry.detachFrom, '', fromProject);
			}
			const remove = new Set(entry.removeTags.map(norm));
			const nextTags = [...(task.tags ?? []).filter(t => !remove.has(norm(t))), ...entry.addTags];
			const next = {
				...task,
				parentId: entry.detachFrom ? '' : task.parentId,
				tags: nextTags,
				...(entry.moveTo ? { projectId: entry.moveTo.id } : {}),
			} as ITask;

			let fresh: ITask | null = null;
			if (entry.moveTo && entry.moveTo.id !== fromProject) {
				const ok = await api.moveTaskProject(next, fromProject, entry.moveTo.id);
				if (!ok) throw new Error(`move ${fromProject} → ${entry.moveTo.id} failed`);
				fresh = await api.getTaskById(entry.taskId, entry.moveTo.id);
			} else {
				fresh = await api.updateTask(next);
			}
			if (!fresh) throw new Error('TickTick returned no task after the update');
			await upsertTask(fresh);
			result.applied++;
		} catch (error) {
			result.failed.push({ taskId: entry.taskId, error: error instanceof Error ? error.message : String(error) });
		}
	}
	return result;
}
