# ARCH-3 sync orchestrator and phase contracts

Source: issue #379 / `docs/ARCHITECTURE-TEST-REVIEW-2026-12-18.md` §1–§2, §4.

`SyncOrchestrator` (`src/sync/SyncOrchestrator.ts`) is the only phase sequencer and
run-lifecycle owner for `synchronizationInner`. `TickTickService.synchronizationInner`
constructs it and returns `orchestrator.run()`.

## Phase order

```
prepare
  -> LOCK_TASKS {
       projects, register, deletionGuard, push, pull,
       rematch, vaultReconcile, subtasks
     }
  -> syncFiles  (runSyncFilesPass owns one LOCK_TASKS for phase 1 + 2)
```

- `prepare` runs outside the API lock.
- The eight locked phases run only when `plugin.tickTickRestAPI` exists; they receive
  `tickApi` on `SyncPhaseDeps`.
- `syncFiles` runs after the API lock is released; its pass times `syncFiles` and
  `vaultDeletion` separately under one `LOCK_TASKS` acquisition (`#66`).
- Perf timings: `prepare` + the eight locked phases are wrapped in `timePhase`;
  `syncFiles` is timed inside `runSyncFilesPass`.

## Contracts and hand-offs

`SyncPhaseDeps` (`src/sync/phases/types.ts`) is the only input phase modules receive:
`plugin`, `service`, `ui`, `ctx`, injected `settings`/`notifier` ports, `stores`
repository ports, and optional `tickApi` inside the locked section. Phases never
construct services.

`SyncPhaseTable` maps each phase id to its typed result
(`SyncPhaseResultMap`: `projects` returns `IProject[] | undefined`, all others `void`).
`SyncOrchestrator.runPhases()` accepts `phases`, `lock`, `time`, `api`, `context` and
`onEvent` overrides for isolated tests.

Allowed mutable hand-offs live on `SyncRunContext`:

| Field | Produced by | Consumed by |
|---|---|---|
| `skipOrphanVaultLineDeletes` | `prepare` | `push`, `syncFiles` |
| `projects` | `projects` | `deletionGuard`, `pull` |
| `guardedPull` | `deletionGuard` | `pull`, `rematch` |
| `pushSinceMs` | `deletionGuard` | `push` |
| `locallyEdited` | `push` | `rematch`, `subtasks`, `syncFiles` |
| `pullInFlight` | `pull` (`syncTickTickWithDexie`) | pull reentrancy guard |
| pending markers | `registerPendingMarker` | `TaskDeletionHandler`, vault deletion |

Pending markers are stored per `SyncRunContext` (`registerPendingMarker`,
`isPendingMarker`, `pendingMarkerCount`, `clearPendingMarkers`, `reconcilePendingMarkers`).
The orchestrator binds the active context with `withSyncRunContext`; legacy
`vault-io/pendingMarkerTaskIds` helpers delegate to it inside a run (fallback set for
standalone/reset use). `pullInFlight` replaces the old module-global `syncing` flag in
`src/sync/sync.ts`.

## Lifecycle

`SyncOrchestrator.run()` owns:

1. `startSyncPerf`, `ui.beginFull`, `clearGuardRun`, pending-marker reconcile.
2. `beginFileRun` + `observeSyncApi`, `plugin.syncRunning = true`, `runPhases()`.
3. Error capture (`Sync failed` step, log) and `finally`: `ctx.resetLifecycle()`,
   `clearGuardRun`, end API/file run, perf report, `ui.endFull`, `taskCache.clear`,
   meta `pluginWriteMtimes`, `syncRunning = false`, deferred reactive release,
   `applyExternalSettings`.

## Adding a phase or hook

1. Add the phase id to `SyncPhaseId` / `SyncPhaseResultMap` / `SyncPhaseTable` and the
   `DEFAULT_SYNC_PHASES` table; add it to `SYNC_PHASE_ORDER` and, if it calls TickTick,
   `LOCKED_SYNC_PHASES`.
2. Add a phase module under `src/sync/phases/` that takes `SyncPhaseDeps` and returns its
   typed result; put hand-offs on `SyncRunContext`, not module globals.
3. Add a hand-off test in `src/test/syncOrchestrator.test.ts` (order, lock membership,
   timing, context hand-off) and a focused phase unit test.
4. Do not add another sequencer or call `doWithLock(LOCK_TASKS, ...)` from a phase;
   lock ownership belongs to `SyncOrchestrator` (or `runSyncFilesPass` for its
   phase-1+2 pair).
5. Keep `SyncOrchestrator` free of service construction; inject `service`/`stores`/ports.
