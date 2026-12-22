/**
 * ARCH-3 (#379) — single sync phase sequencer and run lifecycle owner.
 *
 * Phase order:
 *   prepare
 *   -> locked API section: projects, register, deletionGuard, push, pull, rematch,
 *      vaultReconcile, subtasks
 *   -> syncFiles (its pass owns one LOCK_TASKS acquisition for phase 1+2)
 *
 * Hand-offs stay explicit on `SyncRunContext` (`projects`, `guardedPull`,
 * `locallyEdited`, `skipOrphanVaultLineDeletes`, pending markers, `pullInFlight`).
 * Phase modules receive only `SyncPhaseDeps` and never construct services.
 */
import type { IProject } from '@/api/types/Project';
import type { PluginContext } from '@/pluginContext';
import type { TickTickService } from '@/services/index';
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import type { SyncActivityIndicator, SyncTrigger } from '@/services/SyncActivityIndicator';
import type { NotifierPort, SettingsPort } from '@/ports';
import type { StorePorts } from '@/repositories/defaults';
import {
	createSyncRunContext,
	withSyncRunContext,
	type SyncRunContext,
} from '@/sync/SyncRunContext';
import type { SyncPhaseDeps } from '@/sync/phases/types';
import { runPreparePhase } from '@/sync/phases/preparePhase';
import { runProjectsPhase } from '@/sync/phases/projectsPhase';
import { runRegisterPhase } from '@/sync/phases/registerPhase';
import { runDeletionGuardPhase } from '@/sync/phases/deletionGuardPhase';
import { runPushPhase } from '@/sync/phases/pushPhase';
import { runPullPhase } from '@/sync/phases/pullPhase';
import { runRematchPhase } from '@/sync/phases/rematchPhase';
import { runVaultReconcilePhase } from '@/sync/phases/vaultReconcilePhase';
import { runSubtasksPhase } from '@/sync/phases/subtasksPhase';
import { runSyncFilesPhase } from '@/sync/phases/syncFilesPhase';
import { beginFileRun, editorsForFile } from '@/sync/vault-io';
import { finishSyncPerf, formatSyncPerf, formatSyncPerfShort, observeSyncApi, startSyncPerf, timePhase } from '@/sync/perf';
import { clearGuardRun } from '@/sync/massDeleteGuard';
import { releaseDeferredReactiveTriggers } from '@/sync/reactiveDispatcher';
import { idsPresentInVault } from '@/utils/vaultIdScan';
import { pluginWriteMtimes } from '@/utils/editedSince';
import { doWithLock } from '@/utils/locks';
import type { SyncRunResult } from '@/sync/result';
import log from '@/utils/logger';

export const LOCK_TASKS = 'LOCK_TASKS';

export type SyncPhaseId =
	| 'prepare'
	| 'projects'
	| 'register'
	| 'deletionGuard'
	| 'push'
	| 'pull'
	| 'rematch'
	| 'vaultReconcile'
	| 'subtasks'
	| 'syncFiles';

export const SYNC_PHASE_ORDER: readonly SyncPhaseId[] = [
	'prepare',
	'projects',
	'register',
	'deletionGuard',
	'push',
	'pull',
	'rematch',
	'vaultReconcile',
	'subtasks',
	'syncFiles',
];

/** Phases that run inside the locked TickTick API section. */
export const LOCKED_SYNC_PHASES: readonly SyncPhaseId[] = [
	'projects',
	'register',
	'deletionGuard',
	'push',
	'pull',
	'rematch',
	'vaultReconcile',
	'subtasks',
];

export interface SyncPhaseResultMap {
	prepare: void;
	projects: IProject[] | undefined;
	register: void;
	deletionGuard: void;
	push: void;
	pull: void;
	rematch: void;
	vaultReconcile: void;
	subtasks: void;
	syncFiles: void;
}

export interface SyncPhaseTable {
	prepare: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['prepare']>;
	projects: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['projects']>;
	register: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['register']>;
	deletionGuard: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['deletionGuard']>;
	push: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['push']>;
	pull: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['pull']>;
	rematch: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['rematch']>;
	vaultReconcile: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['vaultReconcile']>;
	subtasks: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['subtasks']>;
	syncFiles: (deps: SyncPhaseDeps) => Promise<SyncPhaseResultMap['syncFiles']>;
}

export const DEFAULT_SYNC_PHASES: SyncPhaseTable = {
	prepare: runPreparePhase,
	projects: runProjectsPhase,
	register: runRegisterPhase,
	deletionGuard: runDeletionGuardPhase,
	push: runPushPhase,
	pull: runPullPhase,
	rematch: runRematchPhase,
	vaultReconcile: runVaultReconcilePhase,
	subtasks: runSubtasksPhase,
	syncFiles: runSyncFilesPhase,
};

export interface SyncPhaseEvent {
	phase: SyncPhaseId;
	status: 'start' | 'end' | 'error';
	result?: unknown;
	error?: string;
}

export interface SyncOrchestratorOptions {
	plugin: PluginContext;
	service: TickTickService;
	ui: SyncActivityIndicator;
	settings: SettingsPort;
	notifier: NotifierPort;
	stores: StorePorts;
	fullSync: boolean;
	trigger: SyncTrigger;
	/** Test overrides: phase table, lock/time wrappers and event observer. */
	phases?: Partial<SyncPhaseTable>;
	lock?: <T>(fn: () => Promise<T>) => Promise<T>;
	time?: <T>(name: string, fn: () => Promise<T>) => Promise<T>;
	onEvent?: (event: SyncPhaseEvent) => void;
	/** Test override for the run context; production creates one per run. */
	context?: SyncRunContext;
	/** Test override for API lookup; production reads `plugin.tickTickRestAPI`. */
	api?: () => TickTickRestAPI | undefined;
}

export class SyncOrchestrator {
	private readonly ctx: SyncRunContext;
	private readonly phases: SyncPhaseTable;
	private readonly lock: <T>(fn: () => Promise<T>) => Promise<T>;
	private readonly time: <T>(name: string, fn: () => Promise<T>) => Promise<T>;

	constructor(private readonly options: SyncOrchestratorOptions) {
		this.ctx = options.context ?? createSyncRunContext({
			trigger: options.trigger,
			fullSync: options.fullSync,
		});
		this.phases = { ...DEFAULT_SYNC_PHASES, ...options.phases };
		this.lock = options.lock ?? ((fn) => doWithLock(LOCK_TASKS, fn));
		this.time = options.time ?? timePhase;
	}

	get context(): SyncRunContext {
		return this.ctx;
	}

	/** Execute only the phase sequence (used by integration tests and `run`). */
	async runPhases(): Promise<void> {
		const { plugin, service, ui, settings, notifier, stores } = this.options;
		const baseDeps: SyncPhaseDeps = {
			plugin,
			service,
			ui,
			ctx: this.ctx,
			settings,
			notifier,
			stores,
		};
		return withSyncRunContext(this.ctx, async () => {
			await this.exec('prepare', baseDeps);
			await this.lock(async () => {
				const api = this.options.api ? this.options.api() : plugin.tickTickRestAPI;
				if (!api) return;
				const lockedDeps: SyncPhaseDeps = { ...baseDeps, tickApi: api };
				for (const phase of LOCKED_SYNC_PHASES) {
					await this.exec(phase, lockedDeps);
				}
			});
			// runSyncFilesPass times `syncFiles` + `vaultDeletion` under its own LOCK_TASKS.
			await this.exec('syncFiles', baseDeps, false);
		});
	}

	/** Full Synchronize lifecycle: perf/UI/file-run setup, phases, cleanup. */
	async run(): Promise<SyncRunResult> {
		const { plugin, ui, stores, fullSync, trigger } = this.options;
		const startTime = performance.now();
		const perfRun = startSyncPerf({ trigger, fullSync });
		ui.beginFull(trigger);
		let endFiles: () => void = () => undefined;
		let endApi: () => void = () => undefined;
		let syncOk = true;
		let errorMessage = '';
		clearGuardRun();
		const ctx = this.ctx;
		await ctx.reconcilePendingMarkers((ids) => idsPresentInVault(plugin.app, ids));
		log.debug(`TickTickSync run ${ctx.syncId} (${trigger}, fullSync=${fullSync})`);
		try {
			endFiles = beginFileRun(plugin.app.vault, {
				editorOpen: (path) => editorsForFile(plugin.app, path).length > 0,
			});
			endApi = observeSyncApi(plugin.tickTickRestAPI);
			log.debug(`TickTick scheduled synchronization task started at ${new Date().toLocaleString()}`);
			plugin.syncRunning = true;
			await this.runPhases();
		} catch (error) {
			syncOk = false;
			errorMessage = error instanceof Error ? error.message : String(error);
			ui.setFullStep('Sync failed', errorMessage);
			log.error('Error on synchronization: ', error);
		} finally {
			ctx.resetLifecycle();
			clearGuardRun();
			endApi();
			endFiles();
			const report = finishSyncPerf(perfRun, syncOk);
			log.info(`[perf] ${formatSyncPerf(report)}`);
			ui.endFull(syncOk, formatSyncPerfShort(report));
			plugin.taskCache?.clear();
			try {
				await stores.meta.updateSyncMeta({ pluginWriteMtimes: pluginWriteMtimes() });
			} catch (e) {
				log.warn('plugin write map save failed', e);
			}
			plugin.syncRunning = false;
			releaseDeferredReactiveTriggers();
			try {
				await (plugin as unknown as { applyExternalSettings?: () => Promise<void> }).applyExternalSettings?.();
			} catch (e) {
				log.error('Applying external settings failed', e);
			}
			const endTime = performance.now();
			log.debug(
				`TickTick scheduled synchronization task completed at ${new Date().toLocaleString()}, took ${(endTime - startTime).toFixed(2)} ms`,
			);
		}
		return syncOk ? { ok: true } : { ok: false, error: errorMessage || 'Sync failed' };
	}

	private async exec<K extends SyncPhaseId>(
		phase: K,
		deps: SyncPhaseDeps,
		timed = true,
	): Promise<SyncPhaseResultMap[K]> {
		this.options.onEvent?.({ phase, status: 'start' });
		try {
			const run = () => this.phases[phase](deps) as Promise<SyncPhaseResultMap[K]>;
			const result = timed ? await this.time(phase, run) : await run();
			if (phase === 'projects' && result !== undefined) {
				this.ctx.projects = result as IProject[] | undefined;
			}
			this.options.onEvent?.({ phase, status: 'end', result });
			return result;
		} catch (error) {
			this.options.onEvent?.({
				phase,
				status: 'error',
				error: error instanceof Error ? error.message : String(error),
			});
			throw error;
		}
	}
}
