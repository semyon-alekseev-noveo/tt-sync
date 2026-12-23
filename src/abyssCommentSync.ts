import type { ITaskComment } from '@/api/types/TaskComment';
import type { TickTickRestAPI } from '@/services/TicktickRestAPI';
import {
	COMMENTS_HEADER,
	abyssDescriptionToNote,
	abyssLinesToNote,
	commentBodyWithoutStamp,
	commentFingerprint,
	extractAbyssCommentThreads,
	type AbyssCommentThread,
	normalizedCommentKey,
	stripLegacyCommentsBlock,
} from '@/abyssFormat';
import type { TaskCommentMap } from '@/repositories/types';
import { commentMapId } from '@/commentMapId';
import { defaultStorePorts } from '@/repositories/defaults';
import { getSettings } from '@/settings';
import { deriveCapabilities } from '@/settingsCapabilities';
import {
	commentSetsEquivalentByNormalizedKey,
	normalizedKeysFromVaultLines,
	planCommentSync,
	remoteCommentKeysAheadOfVault,
	vaultHasDuplicateCommentKeys,
} from '@/sync/comments';
import { deletionConfirmMode } from '@/sync/massDeleteGuard';
import log from '@/utils/logger';

/** True when vault and TickTick comment sets differ by normalized content keys. */
export function apiCommentsDifferFromVault(taskLines: string[] | undefined, remote: { title?: string }[]): boolean {
	return !commentSetsEquivalentByNormalizedKey(taskLines ?? [], remote);
}

export function useAbyssCommentsApi(): boolean {
	return deriveCapabilities(getSettings()).abyssCommentsViaApi;
}

function mapFingerprintForThread(thread: AbyssCommentThread): string {
	return normalizedCommentKey(thread.body) || thread.fingerprint;
}

function mapFingerprintForRemoteTitle(title: string): string {
	return normalizedCommentKey(title) || commentFingerprint(title);
}

/** True when a Dexie map still matches a vault comment thread (stamp vs plain TT title). */
export function vaultStillHasMappedComment(
	map: { fingerprint: string; body: string },
	threads: AbyssCommentThread[],
): boolean {
	const mapKey = normalizedCommentKey(map.body) || map.fingerprint;
	for (const t of threads) {
		if (mapFingerprintForThread(t) === mapKey) return true;
		if (commentFingerprint(t.body) === commentFingerprint(map.body)) return true;
		const plain = commentBodyWithoutStamp(t.body);
		if (map.body && (plain === map.body || normalizedCommentKey(plain) === mapKey)) return true;
	}
	return false;
}

export function formatApiCommentAsAbyssLines(comment: ITaskComment, indent: string): string[] {
	const body = (comment.title ?? '').replace(/\r/g, '');
	const lines = body.split('\n');
	const stamp = comment.createdTime ? formatVaultCommentStamp(comment.createdTime) : '';
	const plainFirst = commentBodyWithoutStamp(lines[0] ?? '');
	const bullet = plainFirst
		? (stamp ? `${stamp}: ${plainFirst}` : plainFirst)
		: stamp;
	const out = [`${indent}- ${bullet}`];
	for (let i = 1; i < lines.length; i++) {
		out.push(`${indent}  ${lines[i]}`);
	}
	return out;
}

function formatVaultCommentStamp(iso: string): string {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return '';
	const pad = (n: number) => String(n).padStart(2, '0');
	return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function migrateLegacyCommentsInContent(content: string): { description: string; legacyBodies: string[] } {
	const stripped = stripLegacyCommentsBlock(content);
	const idx = content.indexOf(COMMENTS_HEADER);
	if (idx < 0) return { description: stripped, legacyBodies: [] };
	const block = content.slice(idx + COMMENTS_HEADER.length).trim();
	const legacyBodies = block ? block.split('\n').map(l => l.trim()).filter(Boolean) : [];
	return { description: stripped, legacyBodies };
}

export type AbyssCommentSyncOptions = {
	/** User removed all Abyss comment bullets (line hash changed, Dexie maps still present). */
	obsidianRemovedCommentBullets?: boolean;
	/**
	 * Dexie / delta `commentCount` for this task. When known and idle-safe
	 * (`canSkipAbyssCommentNetwork`), `syncAbyssCommentsToTickTick` skips GET.
	 */
	remoteCommentCount?: number;
};

/** Dexie maps that came from vault pushes (not TT-only `remote` origin). */
export function vaultHadSyncedCommentBullets(maps: readonly TaskCommentMap[]): boolean {
	return maps.some(m => m.origin !== 'remote');
}

/**
 * TP-IDLE-ZERO-SWEEP / #62 slice 2+4: skip Comments API when safe.
 *
 * - Empty vault threads + empty maps → nothing to push/GET (slice 4; quiet
 *   `syncFiles` was GETting every task without Abyss bullets).
 * - Matched Dexie/`commentCount` + maps bijectively cover threads (slice 2).
 * Unknown count with vault threads still must GET (vault-ahead / remote drift).
 */
export function canSkipAbyssCommentNetwork(
	taskLines: string[],
	maps: readonly TaskCommentMap[],
	remoteCommentCount: number | undefined,
	opts?: AbyssCommentSyncOptions,
): boolean {
	if (opts?.obsidianRemovedCommentBullets) return false;
	if (vaultHasDuplicateCommentKeys(taskLines)) return false;
	const threads = extractAbyssCommentThreads(taskLines);
	// Slice 4 idle rule, tightened by BUG-COMMENT-TT-ONLY-WRITE-SKIP (#348 follow-up):
	// an empty vault is idle only when TickTick has no comments (`commentCount === 0`)
	// or the count is unknown (quiet sweep). A known positive count means TT-only
	// comments exist; skipping here drops them before `_apiComments` reaches the write.
	if (threads.length === 0 && maps.length === 0) {
		return !(typeof remoteCommentCount === 'number' && remoteCommentCount > 0);
	}
	if (typeof remoteCommentCount !== 'number') return false;
	if (threads.length !== remoteCommentCount) return false;
	if (maps.length !== threads.length) return false;
	for (const t of threads) {
		if (!maps.some(m => vaultStillHasMappedComment(m, [t]))) return false;
	}
	for (const m of maps) {
		if (!vaultStillHasMappedComment(m, threads)) return false;
	}
	return true;
}

/**
 * Wipe only when the push path saw a line-hash change that cleared Abyss bullets
 * (BUG-COMMENT-EMPTY-VAULT-WIPE). Maps alone must not imply user intent — a stale
 * empty vault read must not delete TickTick comments.
 */
function shouldWipeRemoteCommentsForEmptyVault(
	threads: AbyssCommentThread[],
	maps: readonly TaskCommentMap[],
	opts?: AbyssCommentSyncOptions,
): boolean {
	if (threads.length > 0 || maps.length === 0) return false;
	return opts?.obsidianRemovedCommentBullets === true;
}

function isVaultOriginCommentMap(m: TaskCommentMap): boolean {
	return m.origin !== 'remote';
}

/** PUT when the method exists. Null means the caller should delete+add. */
async function tryUpdateTaskComment(
	api: TickTickRestAPI,
	projectId: string,
	taskId: string,
	commentId: string,
	title: string,
): Promise<ITaskComment | null> {
	const update = api.updateTaskComment;
	if (typeof update !== 'function') return null;
	try {
		const updated = await update.call(api, projectId, taskId, commentId, title);
		return updated?.id ? updated : null;
	} catch {
		log.warn('GAP-COMMENT-EDIT: comment update failed; falling back to delete+add', taskId);
		return null;
	}
}

async function retargetCommentMap(
	taskId: string,
	projectId: string,
	previous: TaskCommentMap,
	thread: AbyssCommentThread,
	ticktickCommentId: string,
): Promise<void> {
	const fp = mapFingerprintForThread(thread);
	const nextId = commentMapId(taskId, fp);
	if (previous.id !== nextId) await defaultStorePorts.comments.deleteCommentMap(previous.id);
	await defaultStorePorts.comments.upsertCommentMap({
		id: nextId,
		taskId,
		projectId,
		fingerprint: fp,
		ticktickCommentId,
		body: thread.body,
		origin: 'vault',
	});
}

/**
 * Push Abyss comment threads to TickTick Comments API; descriptions stay in task `content` via parser.
 */
export async function syncAbyssCommentsToTickTick(
	api: TickTickRestAPI | undefined,
	taskId: string,
	projectId: string,
	taskLines: string[],
	legacyContent?: string,
	opts?: AbyssCommentSyncOptions,
): Promise<boolean> {
	if (!api || !useAbyssCommentsApi() || !taskId || !projectId) return false;

	const threads = extractAbyssCommentThreads(taskLines);
	let maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);

	// TP-IDLE-ZERO-SWEEP: matched commentCount + covering maps → no getTaskComments.
	if (canSkipAbyssCommentNetwork(taskLines, maps, opts?.remoteCommentCount, opts)) {
		return false;
	}

	if (shouldWipeRemoteCommentsForEmptyVault(threads, maps, opts) && deletionConfirmMode() !== 'skip') {
		const remote = await api.getTaskComments(projectId, taskId);
		// BUG-COMMENT-GET-FAIL-OPEN: unknown remote state → no deletes.
		if (remote === null) {
			log.warn('Abyss comment wipe skipped: getTaskComments returned unknown state', taskId);
			return false;
		}
		const vaultOriginIds = new Set(
			maps.filter(isVaultOriginCommentMap).map(m => m.ticktickCommentId).filter(Boolean),
		);
		let changed = false;
		// BUG-COMMENT-EMPTY-VAULT-WIPE: delete only vault-pushed comments; keep TT-only.
		for (const c of remote) {
			if (!vaultOriginIds.has(c.id)) continue;
			if (await api.deleteTaskComment(projectId, taskId, c.id)) changed = true;
		}
		maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);
		for (const m of maps) {
			if (!isVaultOriginCommentMap(m)) continue;
			await defaultStorePorts.comments.deleteCommentMap(m.id);
			changed = true;
		}
		return changed;
	}
	const mapByFp = new Map(maps.map(m => [m.fingerprint, m]));

	let changed = false;

	if (legacyContent?.includes(COMMENTS_HEADER)) {
		const { legacyBodies } = migrateLegacyCommentsInContent(legacyContent);
		for (const line of legacyBodies) {
			const body = line.replace(/^\s*-\s*/, '');
			const fp = mapFingerprintForRemoteTitle(body);
			if (!mapByFp.has(fp) && body) {
				const created = await api.addTaskComment(projectId, taskId, body);
				if (created?.id) {
					await defaultStorePorts.comments.upsertCommentMap({
						id: commentMapId(taskId, fp),
						taskId,
						projectId,
						fingerprint: fp,
						ticktickCommentId: created.id,
						body,
						origin: 'vault',
					});
					changed = true;
				}
			}
		}
	}

	let remote = await api.getTaskComments(projectId, taskId);
	// BUG-COMMENT-GET-FAIL-OPEN: failed GET must not look like "no comments" → vaultOnly re-create.
	if (remote === null) {
		log.warn('Abyss comment push skipped: getTaskComments returned unknown state', taskId);
		return changed;
	}
	const remoteIds = new Set(remote.map(c => c.id));
	maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);

	const tickTickCommentTitle = (body: string) => {
		const plain = commentBodyWithoutStamp(body);
		return (plain || body).trim();
	};

	/** Prefer plain TT titles over vault-stamped twins when collapsing duplicates. */
	const preferRemoteComment = (a: { title?: string }, b: { title?: string }): number => {
		const aStamped = commentBodyWithoutStamp(a.title ?? '') !== (a.title ?? '').trim();
		const bStamped = commentBodyWithoutStamp(b.title ?? '') !== (b.title ?? '').trim();
		if (aStamped !== bStamped) return aStamped ? 1 : -1;
		return 0;
	};

	// BUG-COMMENT-DUP-STAMP: collapse stamped+plain (or race) pairs before planning push.
	if (remote.length > 1 && deletionConfirmMode() !== 'skip') {
		const byKey = new Map<string, typeof remote>();
		for (const c of remote) {
			const key = normalizedCommentKey(c.title ?? '');
			if (!key) continue;
			const group = byKey.get(key) ?? [];
			group.push(c);
			byKey.set(key, group);
		}
		let deduped = false;
		for (const group of byKey.values()) {
			if (group.length < 2) continue;
			const keep = [...group].sort(preferRemoteComment)[0];
			for (const extra of group) {
				if (extra.id === keep.id) continue;
				if (await api.deleteTaskComment(projectId, taskId, extra.id)) {
					changed = true;
					deduped = true;
				}
				const map = maps.find(m => m.ticktickCommentId === extra.id);
				if (map) await defaultStorePorts.comments.deleteCommentMap(map.id);
			}
		}
		if (deduped) {
			const refreshed = await api.getTaskComments(projectId, taskId);
			if (refreshed === null) {
				log.warn('Abyss comment push skipped after dedupe: getTaskComments unknown', taskId);
				return changed;
			}
			remote = refreshed;
			maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);
		}
	}

	const plan = planCommentSync(taskLines, remote, maps);

	for (const r of plan.remoteOnly) {
		const fp = mapFingerprintForRemoteTitle(r.comment.title ?? '');
		await defaultStorePorts.comments.upsertCommentMap({
			id: commentMapId(taskId, fp),
			taskId,
			projectId,
			fingerprint: fp,
			ticktickCommentId: r.comment.id,
			body: r.comment.title ?? '',
			origin: 'remote',
		});
		// Map-only bookkeeping must not count as a vault→TT push (pilot test-11-12 /
		// BUG-COMMENT-DISK-READ): do not set `changed` here.
	}

	const remoteKeysPresent = new Set(
		remote.map(c => normalizedCommentKey(c.title ?? '')).filter(k => k.length > 0),
	);

	const mapForVaultThread = (t: AbyssCommentThread) => {
		const key = normalizedCommentKey(t.body);
		const fp = mapFingerprintForThread(t);
		return maps.find(m => {
			const mk = normalizedCommentKey(m.body);
			return mk === key || m.fingerprint === fp || m.fingerprint === commentFingerprint(t.body);
		});
	};
	// BUG-COMMENT-DELETE-REPOST / TP-COMMENT-TT-DELETE: count mapped ids absent from live GET.
	// One mapped miss → wait for pull (do not POST). Several → STALE-MAPS re-push OK.
	const vaultThreadsForMiss = extractAbyssCommentThreads(taskLines);
	const mappedIdsGone = vaultThreadsForMiss.filter(t => {
		const m = mapForVaultThread(t);
		return !!(m?.ticktickCommentId && !remoteIds.has(m.ticktickCommentId));
	}).length;

	// GAP-COMMENT-EDIT: one vault bullet replaced one vault-origin comment → PUT that id.
	// Two replacements in one sync stay ambiguous (do not guess which id). Remote-origin
	// maps are TickTick-only and must not be overwritten (BUG-COMMENT-TT-AHEAD-NO-DELETE).
	let editedVault: (typeof plan.vaultOnly)[number] | undefined;
	if (
		plan.vaultOnly.length === 1
		&& plan.mapWithoutVault.length === 1
		&& deletionConfirmMode() !== 'skip'
	) {
		const onlyVault = plan.vaultOnly[0];
		const orphan = plan.mapWithoutVault[0];
		const commentId = orphan?.remote?.comment.id;
		const previous = orphan?.map;
		if (onlyVault && previous && commentId && previous.origin !== 'remote') {
			const title = tickTickCommentTitle(onlyVault.thread.body);
			const updated = await tryUpdateTaskComment(api, projectId, taskId, commentId, title);
			if (updated?.id) {
				await retargetCommentMap(taskId, projectId, previous, onlyVault.thread, updated.id);
				editedVault = onlyVault;
				changed = true;
			}
		}
	}

	for (const v of plan.vaultOnly) {
		if (v === editedVault) continue;
		const thread = v.thread;
		const fp = mapFingerprintForThread(thread);
		const key = normalizedCommentKey(thread.body);
		// Race / twin: key already on TickTick — map it, do not POST again.
		if (key && remoteKeysPresent.has(key)) {
			const existing = remote.find(c => normalizedCommentKey(c.title ?? '') === key);
			if (existing?.id) {
				await defaultStorePorts.comments.upsertCommentMap({
					id: commentMapId(taskId, fp),
					taskId,
					projectId,
					fingerprint: fp,
					ticktickCommentId: existing.id,
					body: thread.body,
					origin: 'vault',
				});
			}
			continue;
		}
		const mapped = mapForVaultThread(thread);
		if (mapped?.ticktickCommentId && !remoteIds.has(mapped.ticktickCommentId) && mappedIdsGone <= 1) {
			continue;
		}
		const created = await api.addTaskComment(projectId, taskId, tickTickCommentTitle(thread.body));
		if (created?.id) {
			await defaultStorePorts.comments.upsertCommentMap({
				id: commentMapId(taskId, fp),
				taskId,
				projectId,
				fingerprint: fp,
				ticktickCommentId: created.id,
				body: thread.body,
				origin: 'vault',
			});
			if (key) remoteKeysPresent.add(key);
			changed = true;
		}
	}

	for (const link of plan.linked) {
		if (!link.vault || !link.remote) continue;
		const vaultBody = link.vault.thread.body;
		const remoteTitle = link.remote.comment.title ?? '';
		const keysMatch = normalizedCommentKey(vaultBody) === normalizedCommentKey(remoteTitle)
			|| vaultBody === remoteTitle;
		if (keysMatch) {
			// #104 / TP-COMMENT-TT-DELETE: API-seeded comment + matching vault bullet is
			// linked by key with no Dexie row. Persist the TickTick id so a later delete is
			// a single mapped miss (do not POST). Map-only bookkeeping must not set `changed`
			// — a true return looks like a vault→TT push and skips the behindComments strip.
			if (!link.map?.ticktickCommentId && link.remote.comment.id) {
				const fp = mapFingerprintForThread(link.vault.thread);
				await defaultStorePorts.comments.upsertCommentMap({
					id: commentMapId(taskId, fp),
					taskId,
					projectId,
					fingerprint: fp,
					ticktickCommentId: link.remote.comment.id,
					body: vaultBody,
					origin: 'remote',
				});
			}
			continue;
		}
		const existing = link.map;
		if (!existing) continue;
		if (deletionConfirmMode() === 'skip') continue;
		const title = tickTickCommentTitle(vaultBody);
		const updated = await tryUpdateTaskComment(
			api, projectId, taskId, existing.ticktickCommentId, title,
		);
		if (updated?.id) {
			await retargetCommentMap(taskId, projectId, existing, link.vault.thread, updated.id);
			changed = true;
			continue;
		}
		await api.deleteTaskComment(projectId, taskId, existing.ticktickCommentId);
		const created = await api.addTaskComment(projectId, taskId, title);
		if (created?.id) {
			const fp = mapFingerprintForThread(link.vault.thread);
			await defaultStorePorts.comments.deleteCommentMap(existing.id);
			await defaultStorePorts.comments.upsertCommentMap({
				id: commentMapId(taskId, fp),
				taskId,
				projectId,
				fingerprint: fp,
				ticktickCommentId: created.id,
				body: vaultBody,
				origin: 'vault',
			});
			changed = true;
		}
	}

	// Re-plan after creates so deletes use a fresh remote list (BUG-COMMENT-PUSH-STALE-REMOTE).
	const remoteAfterPush = await api.getTaskComments(projectId, taskId);
	if (remoteAfterPush === null) {
		log.warn('Abyss comment delete phase skipped: getTaskComments unknown after push', taskId);
		return changed;
	}
	remote = remoteAfterPush;
	remoteIds.clear();
	for (const c of remote) remoteIds.add(c.id);
	maps = await defaultStorePorts.comments.listCommentMapsForTask(taskId);
	const planAfterPush = planCommentSync(taskLines, remote, maps);

	const vaultKeys = new Set(normalizedKeysFromVaultLines(taskLines));
	// Never delete TickTick comments when GET returned an empty list — avoids mass wipe on
	// transient API failures or a partial vault read (BUG-COMMENT-NO-MASS-DELETE).
	// When TickTick has comment keys the vault lacks, pull must add bullets first (push runs
	// before pull); deleting here wiped TT-only comments (BUG-COMMENT-TT-AHEAD-NO-DELETE).
	if (
		remote.length > 0
		&& deletionConfirmMode() !== 'skip'
		&& !remoteCommentKeysAheadOfVault(taskLines, remote)
	) {
		for (const entry of planAfterPush.mapWithoutVault) {
			const m = entry.map;
			const r = entry.remote;
			if (!m || !r?.comment.id) continue;
			const mapKey = normalizedCommentKey(m.body) || normalizedCommentKey(m.fingerprint);
			if (mapKey && vaultKeys.has(mapKey)) continue;
			if (vaultStillHasMappedComment(m, threads)) continue;
			if (remoteIds.has(m.ticktickCommentId)) {
				await api.deleteTaskComment(projectId, taskId, m.ticktickCommentId);
			}
			await defaultStorePorts.comments.deleteCommentMap(m.id);
			changed = true;
		}
	}
	for (const m of planAfterPush.orphanMaps) {
		await defaultStorePorts.comments.deleteCommentMap(m.id);
		changed = true;
	}

	return changed;
}
