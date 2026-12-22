/** Vault/TickTick pull options produced by the deletion guard (ARCH-3 #379). */
import type { ITask } from '@/api/types/Task';
import type { PlannedDeletion } from '@/sync/massDeleteGuard';

export interface GuardedPull {
	applyDeletions: boolean;
	advanceCheckpoint: boolean;
	prefetched?: { update: ITask[]; delete: string[] };
	restoreCheckpoint?: number;
	/** BUG-208-REMATCH: write these Dexie tasks back into vault lines (no TT delete). */
	rematch?: PlannedDeletion[];
}
