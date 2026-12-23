# ARCH-2 Dexie boundary, repositories and UnitOfWork

Source: issue #378 / `docs/ARCHITECTURE-TEST-REVIEW-2026-12-18.md` §1–§2, §4.

Dexie is an implementation detail of `src/db/**` and `src/repositories/**`.
`src/sync/**` and `src/services/**` import repository ports and types, never `@/db/*`
directly (guard: `src/test/archDbBoundary.test.ts`).

## Repository map

| Port | Dexie adapter | Table(s) |
|---|---|---|
| `TaskRepositoryPort` | `src/repositories/TaskRepository.ts` | `tasks` |
| `FileRepositoryPort` | `src/repositories/FileRepository.ts` | `files` |
| `ProjectRepositoryPort` | `src/repositories/ProjectRepository.ts` | `projects`, `projectGroups` |
| `CommentMapRepositoryPort` | `src/repositories/CommentMapRepository.ts` | `taskCommentMaps` |
| `JournalRepositoryPort` | `src/repositories/JournalRepository.ts` | `journal` |
| `TagRepositoryPort` | `src/repositories/TagRepository.ts` | `tags` |
| `SyncMetaPort` | `src/repositories/SyncMetaRepository.ts` | `meta` |
| `FileTaskQueriesPort` | `src/repositories/FileTaskQueries.ts` | file ↔ task queries |
| `UnitOfWorkPort` | `src/repositories/UnitOfWork.ts` | explicit multi-table transactions |

`src/repositories/types.ts` re-exports the row types (`LocalTask`, `SyncMeta`,
`TaskCommentMap`, `JournalEntry`, `LocalFile`, …) so callers do not import `@/db/schema`.
`src/repositories/defaults.ts` provides `defaultStorePorts` for legacy call sites;
functions with injectable dependencies accept `StorePorts` (or a narrower port) so tests can
pass fakes. `src/repositories/bootstrap.ts` exposes `initializeStore()` (`initDB`).

## UnitOfWork

`UnitOfWorkPort.run(tables, fn)` wraps `db.transaction('rw', tables, fn)`:

```ts
await stores.uow.run(['tasks', 'files'], async () => {
  await stores.tasks.bulkPutLocalTasks(rows);
  await stores.files.upsertFile(path, projectId);
});
```

Use it when a write touches more than one table (task + file metadata, task + comment maps,
journal/meta). A thrown error rolls back every listed table (covered by
`src/test/dbUnitOfWork.test.ts`). Keep non-Dexie side effects (API calls, notices, vault
writes) outside the transaction.

## Dual-store invariant (`tasks.file` ↔ `files`)

- `tasks.file` is the task's current vault path; `files.path` is the metadata row.
- Every non-empty `tasks.file` should have a matching `files` row when the file exists in
  the vault; renames/moves update both in the same UnitOfWork (`FolderSyncService`,
  `TaskDeletionHandler`, `VaultSyncCoordinator`).
- `tasks.file = ''` means a TickTick-only task (not in the vault).
- `src/sync/dualStoreDrift.ts` (`assessDualStoreDrift`) reports drift on the file pass;
  `src/test/syncHarness.guards.test.ts` and the QA-2 harness assert no duplicates/resurrection.
- File metadata writes go through `FileRepositoryPort`; project moves/repoints go through
  `TaskRepositoryPort.updateLocalTask` inside a UnitOfWork.

## Adding a table or field

1. Add the schema version/store and TypeScript row type in `src/db/schema.ts` and
   `src/db/dexie.ts`; add/update migration logic in `src/db/migrations.ts` and an upgrade
   test.
2. Add the field to the row type re-exported by `src/repositories/types.ts` if consumers
   need it.
3. Add/extend a port in `src/repositories/ports/*` and its Dexie adapter in
   `src/repositories/*`; register the adapter in `src/repositories/defaults.ts`.
4. Use the port from sync/services; add the table name to `StoreTable` when a transaction
   must cover it.
5. Run the boundary guard; if a legacy file still imports `@/db/*`, add it to
   `docs/db-boundary.allowlist.json` only as a documented temporary entry — the allowlist
   may only shrink.

## Migrated slice (2026-12-23)

- `commentMapId` (pure id helper) lives in `src/commentMapId.ts`; `@/db/taskCommentMaps`
  re-exports it for existing tests.
- `abyssCommentSync` reads/writes maps through `defaultStorePorts.comments`.
- `repositories/bootstrap.ts` exposes `migrateLegacyDataJson` and `clearLocalSyncStore`
  for `settingsDataMigrate` / settings Reset.
- `projectAsTagMigrationRun`, `convertToTask`, `convertToLine` use
  `defaultStorePorts.projects.getAllProjects()`.
- Modal/settings type-only consumers import row types from `@/repositories/types`.
- Follow-up: `main.ts` uses `initializeStore` (bootstrap) + row types from
  `@/repositories/types`; `FoundDuplicateTasksModal` uses `plugin.taskRepository` and
  `defaultStorePorts.files`; `DefaultProjectModal` uses file/project store ports;
  `fileOperation` uses `defaultStorePorts.comments` / `.projects`.
- `docs/db-boundary.allowlist.json` is now **empty** for TS modules (guard scans `.ts`).
  Svelte settings files still import `@/db/*` directly and are outside the guard.
