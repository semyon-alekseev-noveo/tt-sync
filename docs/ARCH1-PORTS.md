# ARCH-1 settings/notifier ports

Source: issue #377 / `docs/ARCHITECTURE-TEST-REVIEW-2026-12-18.md` §1–§2, §4.

Sync phases and services depend on two narrow ports instead of the global
`@/settings` module and Obsidian `Notice`:

- `SettingsPort` (`src/ports/settings.ts`): `get(key)`, `snapshot()`, `patch(partial, { persist? })`.
- `NotifierPort` (`src/ports/notifier.ts`): `info(message, duration?)`, `warn(...)`, `error(...)`.

Real adapters (`obsidianSettingsPort`, `obsidianNotifier`) live at the edge in `src/ports/`.
Tests inject fakes without mocking Obsidian.

## Wired today

- `SyncPhaseDeps` (`src/sync/phases/types.ts`) carries `settings` and `notifier`;
  `TickTickService.synchronizationInner` and `syncFiles` pass the real adapters.
- `runSyncFilesPass` takes the same two ports on `SyncFilesPassDeps`.
- `prepareDeletionGuard` takes `{ settings, notifier }` from the deletion-guard phase.
- Migrated sync modules: all `src/sync/phases/**`, `deletionGuardRun`, `confirmRematch`,
  `fmtOffWarn`, `journal`, `syncEnabled`, `sync`, `pull`, `persistTasksToFile`, `taskSort`,
  `vaultWrite`, `taskModification/detect`, `taskModification/newTasks`, `taskModification/push`,
  `taskModification/scan`, `reactiveDispatcher`, `vault-pull/vaultLineBehind`.
- `TaskModificationDetector` accepts optional `settings` / `notifier` ports (default adapters)
  for the detector mixins. `sync/**` allowlist is empty; 6 services still remain.
- Migrated services: `SyncActivityIndicator`, `writeTrace`, `EventHandlerService`,
  `FolderMigrationService`, `FolderSyncService`, `TaskDeletionHandler`,
  `TaskOperationsService`, `NewFileMap`, `ProjectSyncService`,
  `ProjectSchemeService`, `VaultSyncCoordinator`, `TickTickRestAPI`, `TickTickService`,
  `SyncMan`, `runCheckDatabase` (host-injected).
- `docs/ports.allowlist.json` is now **empty**; constructors take optional ports with real
  adapters as defaults, so existing call sites/tests keep working.
- Functions that are called from many legacy call sites accept an optional port argument
  whose default is the real adapter (`commitVaultText(..., notifier)`,
  `applyConfirmRematch(..., notifier)`, `sortTasksByLevel(..., notifier)`,
  `persistToFile(..., settings)`, `traceWrite(..., settings)`, `logSyncEvent(..., settings)`).

## Adding a setting or notice dependency

1. In a sync phase, read `deps.settings.get('field')` / `deps.settings.snapshot()` and call
   `deps.settings.patch(...)`; notify with `deps.notifier.info/warn/error(...)`.
2. In a service/module with a narrow deps object, add a `settings: SettingsPort` or
   `notifier: NotifierPort` field and pass the real adapter from the composition edge
   (`services/index.ts`, `main.ts`) — do not import `@/settings` or construct `new Notice`.
3. If many legacy callers share the function, add an optional port parameter defaulting to
   `obsidianSettingsPort` / `obsidianNotifier`; new callers should pass an explicit port.
4. Add/extend a unit test with a fake port (see `src/test/archPorts.test.ts`) so the path
   does not need Obsidian mocks.
5. Update `docs/ports.allowlist.json` **only by removing** migrated files. The guard test
   `src/test/archPorts.test.ts` scans `src/sync/**` and `src/services/**` and fails on both
   unlisted direct `getSettings`/`updateSettings`/`new Notice` usage and stale allowlist
   entries.
