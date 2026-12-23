/**
 * One-time "project = tag" migration: gather → dry-run modal → backup → apply.
 * Idempotent; the flag is set only when every planned task was written.
 */
import { Notice } from 'obsidian';
import type { PluginContext } from '@/pluginContext';
import type { ITask } from '@/api/types/Task';
import { getSettings, updateSettings } from '@/settings';
import { defaultStorePorts } from '@/repositories/defaults';
import {
	applyProjectAsTagMigration,
	planProjectAsTagMigration,
	type MigrationNote,
	type MigrationPlan,
} from '@/projectAsTagMigration';
import { ProjectAsTagMigrationModal } from '@/modals/ProjectAsTagMigrationModal';
import log from '@/utils/logger';

export const PROJECT_AS_TAG_MIGRATION_VERSION = 1;

/** Normalize the full `batch/check/0` dump (`getTaskDetails` returns syncTaskBean, not an array). */
export function tasksFromFullDump(raw: unknown): ITask[] {
	if (Array.isArray(raw)) return raw as ITask[];
	const update = (raw as { update?: unknown } | null | undefined)?.update;
	return Array.isArray(update) ? update as ITask[] : [];
}

export async function runProjectAsTagMigration(plugin: PluginContext): Promise<void> {
	const settings = getSettings();
	if (!settings.projectSchemeEnabled) {
		new Notice('Project scheme is off. Enable it in settings before migrating.');
		return;
	}
	if (plugin.syncRunning) {
		new Notice('A Synchronize is running. Wait for it to finish, then run the migration.');
		return;
	}
	const api = plugin.tickTickRestAPI;
	if (!api) {
		new Notice('TickTick is not connected.');
		return;
	}

	await plugin.projectScheme.ensurePushContext();
	const [notes, tasks, projects] = await Promise.all([
		plugin.projectScheme.migrationNotes(),
		// Full dump from checkpoint 0. `GetActiveTasks()` follows the sync cursor (delta),
		// so after a Synchronize the planner would silently see only recently changed tasks.
		api.getAllTasks().then(tasksFromFullDump),
		defaultStorePorts.projects.getAllProjects(),
	]);

	const plan = planProjectAsTagMigration({
		notes,
		tasks,
		projects,
		statusListMappings: settings.statusListMappings,
		statusMappings: settings.statusMappings,
		tagListMappings: settings.tagListMappings,
	});

	if (!plan.tasks.length) {
		if (plan.warnings.length) log.warn('Project migration warnings:', plan.warnings);
		if (settings.projectAsTagMigrationVersion >= PROJECT_AS_TAG_MIGRATION_VERSION) {
			new Notice(`Projects already migrated — nothing to change.${plan.warnings.length ? ` ${plan.warnings.length} warning(s); see the console.` : ''}`, 8000);
		} else {
			new Notice('Nothing to migrate: no linked project notes or legacy stage/inbox tags. Migration version left unchanged.', 10000);
		}
		return;
	}

	const confirmed = await new ProjectAsTagMigrationModal(plugin.app, plan).showModal();
	if (!confirmed) return;

	let backup: string;
	try {
		backup = await writeBackup(plugin, plan, tasks, notes);
	} catch (error) {
		log.error('Project migration backup failed; nothing was changed', error);
		new Notice('Migration aborted: could not write the backup file.', 8000);
		return;
	}

	const byId = new Map(tasks.map(t => [t.id, t]));
	const result = await applyProjectAsTagMigration(
		plan,
		byId,
		api,
		t => plugin.taskRepository.upsertTask(t),
	);

	if (result.failed.length) {
		log.warn('Project migration failures:', result.failed);
		new Notice(
			`Migration: ${result.applied} updated, ${result.failed.length} failed. `
			+ 'Fix the failures and run the command again (the flag stays off).',
			12000,
		);
		return;
	}

	await markDone(plugin);
	new Notice(
		`Project migration: ${result.applied} task(s) updated. Backup: ${backup}. `
		+ 'Run Synchronize to rewrite the notes.',
		12000,
	);
	log.info(`Project migration applied: ${result.applied} task(s); backup ${backup}`);
}

async function markDone(plugin: PluginContext): Promise<void> {
	updateSettings({ projectAsTagMigrationVersion: PROJECT_AS_TAG_MIGRATION_VERSION }, { persist: false });
	await plugin.saveSettings();
}

async function writeBackup(
	plugin: PluginContext,
	plan: MigrationPlan,
	tasks: ITask[],
	notes: MigrationNote[],
): Promise<string> {
	const dir = '.tickticksync/backups';
	const stamp = new Date().toISOString().replace(/[:.]/g, '-');
	const path = `${dir}/project-as-tag-${stamp}.json`;
	const affected = plan.tasks
		.map(entry => tasks.find(t => t.id === entry.taskId))
		.filter((t): t is ITask => !!t);
	const payload = JSON.stringify({
		version: PROJECT_AS_TAG_MIGRATION_VERSION,
		at: new Date().toISOString(),
		plan,
		notes,
		tasks: affected,
	}, null, 2);
	try {
		await plugin.app.vault.adapter.mkdir(dir);
	} catch {
		// already exists
	}
	// A new file, not a whole-note overwrite (TP-NO-WHOLE-NOTE-WRITE).
	await plugin.app.vault.create(path, payload);
	return path;
}
