# Planner / executor pattern (ARCH-6, #374)

Sync decisions are separated from effects so they can be tested without
Obsidian, vault or API mocks and reused by a CLI or another provider.

## Pattern

- **Planner** (`src/sync/planners/**`): pure function from plain inputs to a
  typed `SyncCommand[]` (notice, create/update/delete/close/open task,
  move project/parent, detach, write, reload). No `new Notice`, no `getSettings`,
  no `TFile`/vault access, no API calls.
- **Executor** (`src/sync/planners/executor.ts`): walks commands and performs
  I/O/UI through injected ports (`NotifierPort`, vault/API/repository callbacks).
  Existing sync modules keep their ordering and user-visible messages.
- **Command union**: `src/sync/planners/commands.ts`.
- **Guard**: `src/test/plannerBoundary.test.ts` rejects side-effect imports and
  calls in `src/sync/planners/**`.
- **Tests**: `src/test/syncPlanners.test.ts` imports only pure planners and a
  fake `NotifierPort`/command host — no `vi.mock('obsidian')`.

## Migrated slices

- `sync/vault-push/taskModification/push.ts`: modification notice, project
  move, parent change, status close/open, recurring roll.
- `sync/vault-push/taskModification/newTasks.ts`: create/reattach, skipped
  create, error notices.
- `sync/vault-push/taskModification/scan.ts`: vault-only detach write + notice.
- `sync/phases/syncFilesPass.ts`: duplicate line / duplicate-resolution / task
  not-found notices.
- `services/TaskOperationsService.ts`: close/reopen/backup notices.
- `services/checkDatabase.ts`: cleanup, orphan add/delete, detached markers,
  Rebind failure and completion notices.

## Adding a new effect

1. Add a typed command in `commands.ts` if none exists.
2. Return it from a pure planner in `planners/*.ts`.
3. Handle it in `executor.ts` (or pass a host callback from the caller).
4. Add a planner test with plain inputs and a fake host; never mock Obsidian.
5. Keep the existing notice text/timeout and execution order in the executor.
