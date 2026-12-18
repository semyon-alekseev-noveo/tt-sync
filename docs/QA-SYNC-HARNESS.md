# QA-2 stateful sync integration harness

Source: issue #386 / `docs/ARCHITECTURE-TEST-REVIEW-2026-12-18.md` §3–§4.

The harness runs the **real** multi-phase sync (`TickTickService.synchronizationInner`,
`VaultSyncCoordinator`, `TaskModificationDetector`, `TaskDeletionHandler`, `FileOperation`,
`TaskParser`, Dexie + fake-indexeddb) against an in-memory Obsidian vault and a stateful
Fake TickTick provider. No network, no live TickTick account, no Obsidian runtime.

## Files

| Path | Role |
|---|---|
| `src/test/harness/clock.ts` | Deterministic monotonic clock (`HARNESS_EPOCH_MS`, fake `Date` only; timers stay real). |
| `src/test/harness/fakeVault.ts` | In-memory files (`MemFile`), metadata cache, workspace, adapter, plugin/user write ledgers, write-failure injection. |
| `src/test/harness/fakeTickTick.ts` | Stateful TickTick provider + `TickTickRestAPI`-shaped facade: delta cursor, active snapshot, deletes, comments, deterministic IDs/etags, call/mutation ledgers, fault/hook injection. |
| `src/test/harness/syncWorld.ts` | Wires a complete `SyncWorld` (plugin context, real services, seeded project, reset helpers), `sync()`, note/task helpers, invariant checker, `dispose()`. |
| `src/test/syncHarness.*.test.ts` | Domain suites: lifecycle, cursors, guards, comments, faults. |

## Basic usage

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/utils/logger', () => ({
	default: { debug: vi.fn(), warn: vi.fn(), error: vi.fn(), info: vi.fn(), trace: vi.fn() },
}));

import { createSyncWorld, type SyncWorld } from './harness/syncWorld';

describe('my invariant', () => {
	let world: SyncWorld;
	beforeEach(async () => { world = await createSyncWorld(); });
	afterEach(async () => { await world.dispose(); });

	it('does not duplicate a task', async () => {
		await world.addNote('notes/tasks.md', '- [ ] buy milk\n');
		expect(await world.sync()).toEqual({ ok: true }); // default: delta, manual
		const id = world.tt.activeTasks()[0].id;
		expect(world.markerCount(id)).toBe(1);
		expect(world.tt.mutationCount()).toBeGreaterThan(0);
		await world.assertInvariants();
		world.tt.clearLedgers();
		expect(await world.sync()).toEqual({ ok: true });
		expect(world.tt.writeCalls()).toEqual([]);
	});
});
```

`createSyncWorld(opts)` accepts `settings` (merged over the harness defaults), `startMs`,
and `project` (default `{ id: 'proj-1', name: 'TTS-Inbox' }`). Defaults use the Abyss/GTD
contract: `abyssTasksFormat: true`, `syncNotes: true`, `syncScopeFolders: ['notes/']`,
`syncedLists: ['proj-1']`, `stopInjectingTickTickTag: true`, comments API on,
`onTickTickDeletion: 'cancel'`, deletion guard on. Override per test when covering another mode.

## World API (cheat sheet)

- `world.sync({ fullSync?: boolean, trigger?: 'manual' | 'scheduled' | 'startup' })`
  calls `synchronizationInner` and returns `{ ok, error? }`.
- `await world.addNote(path, text, { projectId? })` seeds a note **and** its `files` row.
- `world.editNote(path, text)` / `world.removeNote(path)` model user saves (mtime bumps).
- `world.seedTask({ id?, title, status, repeatTaskId, parentId, tags, ... })` seeds a
  TickTick task without touching Dexie/vault; `world.addProject(...)` registers a list.
- `world.tt.activeTasks()`, `.task(id)`, `.commentsFor(id)`, `.isDeleted(id)`,
  `.calls`, `.callsFor(method)`, `.writeCalls()`, `.mutations`, `.clearLedgers()`.
- `world.tt.remoteUpdateTask(id, patch)`, `.remoteCompleteTask(id)`,
  `.remoteReopenTask(id)`, `.remoteDeleteTask(id)`, `.seedComment(taskId, title)`,
  `.remoteDeleteComment(taskId, commentId)` simulate TickTick app-side changes outside
  the API ledger (the equivalent of “changed while Obsidian was closed”).
- `world.vault.text(path)`, `.files`, `.writes` (plugin writes), `.userEdits`,
  `.adapterFiles` (e.g. deletion reports), `.allText()`, `.filesContaining(needle)`.
- `world.vaultMarkers()`, `world.markerCount(id)`, `world.vaultLinesFor(id)`,
  `world.liveRows()`, `await world.assertInvariants()`.

Run one sync per logical step; the clock advances deterministically on every mutation and
plugin vault write, so mtimes, delta timestamps, cursors and comments are reproducible.
Do not use `vi.useFakeTimers` yourself — `HarnessClock` owns the fake `Date` and
`dispose()` restores real timers and the previous settings.

## Fake TickTick semantics

- Any server-side mutation advances the logical clock and rewrites `modifiedTime`/`etag`.
- `getUpdatedTasks(since)`:
  - `since <= 0` → active-task snapshot (`status !== 2 && status !== -1`, no deletes), like `batch/check/0`.
  - `since > 0` → tasks with `modifiedTime > since` (includes completed/abandoned updates)
    plus deletion events newer than `since`.
  - Advances `checkpoint` to the server clock only after a readable delta; failed calls do not.
- `updateTask`/`createTask` return full server-shaped tasks; comment methods mirror
  `TicktickRestAPI` fail-open results (`null` / `false` on injected errors).
- Deterministic IDs: tasks `face…`, comments `c0de…`; etags `etag-N`.
- `FileOperation.synchronizeToVault` keeps the real `synchronizeToFile` path (hashes,
  afterWrite, comment reconciliation) but skips only the 1-second settle sleep.

## Fault injection / hooks

```ts
world.tt.failNext('getUpdatedTasks', { status: 500 });          // next call once
world.tt.failOnNextCall('getUpdatedTasks', 2, { status: 429 }); // 2nd call from now
world.tt.failOnCall('updateTask', 2, { status: 500 });          // absolute call index
world.vault.failNextWrite({ kind: 'process', error: new Error('disk') });
const off = world.tt.hook('getUpdatedTasks', async (call) => { /* external edit mid-sync */ });
```

Relevant write methods for `writeCalls()`: `updateTask`, `createTask`, `deleteTask`,
`moveTaskProject`, `moveTaskParent`, `CloseTask`, `OpenTask`, `addTaskComment`,
`updateTaskComment`, `deleteTaskComment`, `updateProject`, plus `CreateTags`. Comment
methods fail open and return `null`/`false` while recording the call. Vault write failure
aborts the sync fail-closed (`VaultSyncCoordinator.syncToVault`), so stale lines are not
re-pushed as local edits on the same pass; the next sync reconciles from Dexie.

## Invariants checked by `assertInvariants()`

1. No duplicate `%%[ticktick_id:: <id>]%%` marker anywhere in the vault.
2. All markers live in markdown files.
3. No duplicate Dexie `taskId` row (`db.tasks`).

The queued tests also assert: quiet sync performs zero writes / zero API mutations and
only lifecycle journal entries (`sync:start`, `pull:complete`, `sync:end` — no conflicts or
errors); remote delete detaches the marker and keeps checklist text without
resurrection; vault-removal deletion is confirmed once and stays converged; completed
recurring occurrences (`repeatTaskId`) are not imported; full-sync previous-delta merge
applies both deletes and completed updates and advances both cursors monotonically; delta
cursors are strictly monotonic and fall back to `lastFullSync`; mass-delete and empty-TT
guard holds preserve vault lines, Dexie rows and cursor; comments converge both ways, are
not re-POSTed after a TT delete, and are not mass-deleted on a failed GET; API 500/429 and
partial full-sync failure leave the cursor unchanged and retry the same delta cleanly.

The negative check deliberately duplicates a vault marker and a Dexie row and requires
`assertInvariants()` to fail — a green run proves the checker is not vacuous.

## When adding a regression test

Use this harness for multi-step / cross-phase behavior. Keep single-function and
source-string tests where they are; keep files split by domain (do not grow the 43 KB
`src/test/synchronizationInner.integration.test.ts`, see QA-5 #384). Seed state via
`addNote` and real syncs rather than hand-writing Dexie rows / hashes; when a case needs a
pre-existing state, run setup syncs and then `world.tt.clearLedgers()` / record
`world.vault.writes.length` before the assertion window. Always `await world.dispose()`.
