import type { SyncPhaseDeps } from '@/sync/phases/types';
import { clearPreMergeNoteBase } from '@/sync/preMergeNoteBase';
import { shouldSkipOrphanVaultLineDelete } from '@/sync/massDeleteGuard';
import log from '@/utils/logger';

export async function runPreparePhase(deps: SyncPhaseDeps): Promise<void> {
	const { plugin, ui, ctx, settings } = deps;
	ui.setFullStep('Preparing…');
	// BUG-RESET-CACHE-DELETE: capture empty/reset *before* pull fills Dexie.
	const dexieTaskCount = await plugin.taskRepository.getTaskCount();
	const checkPoint = settings.get('checkPoint') ?? 0;
	ctx.skipOrphanVaultLineDeletes = shouldSkipOrphanVaultLineDelete({
		dexieTaskCount,
		checkPoint,
	});
	if (ctx.skipOrphanVaultLineDeletes) {
		log.info(
			'BUG-RESET-CACHE-DELETE: bootstrap skip orphan vault-line removes',
			`dexie=${dexieTaskCount}`,
			`checkPoint=${checkPoint}`,
		);
	}
	clearPreMergeNoteBase();
	await plugin.applyExternalSettings();
	await plugin.checkSettingsMigration();
	await plugin.taskCache?.fill();
}
