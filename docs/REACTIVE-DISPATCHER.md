# ARCH-4 reactive sync dispatcher

Source: issue #375 / `docs/ARCHITECTURE-TEST-REVIEW-2026-12-18.md` §1–§2, §4.

Every reactive Obsidian event enters through one place:

```
event source -> dispatch(trigger, payload) -> gate -> defer queue (if syncRunning) -> handler
```

`src/sync/reactiveDispatcher.ts` owns the trigger registry, the gate, and the defer queue.
`src/services/EventHandlerService.ts` owns the Obsidian event registrations and the
handler map. Handlers no longer check the kill switch, token, or push scope themselves.

## Gate order

`ReactiveSyncDispatcher.gate()` evaluates, in order:

1. **token** — `spec.requiresToken` and `getSettings().token`;
2. **kill switch** — `reconcileSyncEnabledFromDisk(() => host.loadData())`, the **only**
   production call site of that helper. Memory `syncEnabled: false` blocks without a disk
   read; memory `true` + disk `false` adopts disk and blocks (`BUG-SYNC-OFF-REACTIVE-CREATE`);
3. **push scope** — when `spec.scope` is true and the payload has a `filepath`, it must
   pass `isPathInPushScope`;
4. **running Synchronize** — if `host.syncRunning`, the trigger is queued in the defer map
   (deduped by `trigger:path`) and `synchronizationInner`'s `finally` replays it through the
   same gate after clearing `syncRunning`.

A blocked trigger returns `false` from `dispatch()` and never calls its handler.

## Registered triggers

| Trigger | Source | Scope gate | Notes |
|---|---|---|---|
| `editor-change` | `workspace.on('editor-change')` | no | Records `noteEditorActivity` (2 s typing defer) and resets the 5 s active-file debounce. Scope is enforced when the push actually runs. |
| `vault-modify` | `vault.on('modify')` (markdown) | yes | Abyss/background writers get the 1.2 s `ABYSS_VAULT_MODIFY_PUSH_MS` debounce; non-active files also run `fullTextNewTaskCheck`. |
| `active-file-push` | debounced scheduler, coordinator/vault-pull internal deferrals | yes | Runs `planActiveFilePush` and `pushSettledActiveFile`. |
| `line-settled` | arrow/page `keyup` and `click` | no | Calls `checkModuleClass()` then `lineNumberCheck()`; the detector keeps its own scope guard. |
| `checkbox-click` | `click` on a checkbox | yes | Calls `checkModuleClass()` then `checkboxEventhandler`. |
| `file-create` | `vault.on('create')` (markdown) | no | Registers file metadata for the whole vault, not just push scope. |
| `file-delete` | `vault.on('delete')` | no | `deletedFileCheck` + settings save. |
| `file-rename` | `vault.on('rename')` | no | `renamedFileCheck` + settings save. |

`scope: false` is intentional for triggers that only record activity/metadata or whose
downstream handler (detector / `active-file-push`) already owns the scope guard.

## Timing

- Active-file debounce: `ACTIVE_FILE_PUSH_DEBOUNCE_MS = 5000` (scheduler in `EventHandlerService`).
- Abyss/vault.modify debounce: `ABYSS_VAULT_MODIFY_PUSH_MS = 1200`.
- Typing defer for vault writes: `TYPING_DEFER_MS = 2000` (`src/services/editorActivity.ts`).
- A push that comes due during a running Synchronize is deferred and replayed when the sync
  ends, not dropped (`planActiveFilePush().retryAfterSync` remains as an edge guard).

Internal callers (vault pull / `VaultSyncCoordinator`) use
`deferReactiveTrigger('active-file-push', { filepath, source: 'vault-internal' })` and
`releaseDeferredReactiveTriggers()` from the sync `finally`. Without an active dispatcher
(e.g. service-only tests) these are no-ops.

## Adding a new trigger

1. Add the name to `ReactiveTrigger` and an entry to `REACTIVE_TRIGGERS` with `label`,
   `requiresToken`, `scope`, and `whileSyncRunning: 'defer'`.
2. Add its handler to `buildHandlers()` in `src/services/EventHandlerService.ts`
   (`ReactiveHandlers` is a full `Record`, so TypeScript rejects a missing handler; the
   dispatcher constructor also calls `assertReactiveHandlers` at runtime).
3. Dispatch it from the event source with `this.dispatcher.dispatch('<trigger>', payload)`.
4. Do not add a kill-switch, token, or scope check in the handler — the gate owns those.
5. `src/test/reactiveDispatcher.test.ts` is the guard:
   - the trigger matrix iterates `REACTIVE_TRIGGERS` and covers memory `syncEnabled:false`,
     disk flip, out-of-scope, `syncRunning` deferral, and missing token;
   - the source guard requires every registered trigger to have both a handler key and a
     `dispatch('<trigger>'` call in `EventHandlerService`, and rejects unknown dispatches;
   - `reconcileSyncEnabledFromDisk` must have exactly one production call site
     (`src/sync/reactiveDispatcher.ts`).
