# AF-PROJ-SUBTASK-ROUTE — TT-born subtask of a project task routes to its project note

## Problem

A subtask created in TickTick under a project task has:

- `parentId` = the project task (a root task carrying `project/<slug>`), **not** the project marker;
- no `project/<slug>` tag of its own (TickTick does not inherit tags).

On pull, routing checked only the task's own tags and `noteForParent(parentId)` (marker ids),
so the subtask fell through to the stage-list file or the Abyss capture file instead of the
project note. An Obsidian-born subtask was unaffected (its line already exists, `actualFile` wins).

## Fix

`ProjectSchemeService.noteForTask(task, byId?)` walks the `parentId` chain when given a lookup
map: own project tag → `parentId` marker → parent's project tag → … until a project note is
found (cycle-guarded). The lookup is built in the pull router:

- `VaultSyncCoordinator.syncVaultWithDatabase()` — map of non-deleted local tasks (`db.tasks`);
- `syncModule.syncTickTickToObsidian()` — map of cached + pulled tasks (legacy path kept in sync).

No tag is added to the child; TT subtask `parentId` and the nested checkpoint stay intact.
`persistToFile` still nests it under the parent line via `parentId` (the parent is not a marker).

## Tests

- `afProjTagModel.test.ts` — `AF-PROJ-SUBTASK-ROUTE`: direct parent task, grandchild chain,
  legacy marker chain, cycle termination, old behaviour without a map.
- `synchronizationInner.integration.test.ts` — `AF-PROJ-SUBTASK-ROUTE`: a pull with a project
  task (`project/p`) + TT-born child (`parentId`, no tags) writes the child to
  `10 Projects/P.md`; asserts the routing map passed to `noteForTask` contains the parent.

Full suite: **1127 passed / 159 files**; `check:cycles` OK; `check:sizes` OK; `build` OK.

## Live check (pilot Thinkpad-tts-test)

Deployed the new build to `tickticksync-abyss` and called the real service on real data
(no vault/TT mutations):

| Object | Value |
|---|---|
| `сабтаска1` (`6b1ffe8e…`) tags | `obsidian`, `note/project-scheme-probe` |
| `probe next action` (`6b1fa6d6…`) tags | `obsidian`, `project/project-scheme-probe` |
| `noteForTask(child)` (old) | `undefined` |
| `noteForTask(child, byId)` (new) | `10 Projects/PROJECT-SCHEME-PROBE.md` |

## Operational note

A new TickTick task only enters the vault when its list is in `syncedLists` (or it matches
`SyncTag`). The pilot currently has `syncedLists: ["ProjectsTest"]`, so a subtask born in the
`nextAction` list is not imported until the stage lists (`nextAction`, `waitingFor`, `Planned`,
`someDay`, `Inbox`) are added to `syncedLists` — the same rule as any other new TickTick task.
Linked tasks (already in the vault) are unaffected.
