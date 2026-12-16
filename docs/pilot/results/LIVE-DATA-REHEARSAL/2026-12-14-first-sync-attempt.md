# First Synchronize attempt — scope leak and rollback (2026-12-14)

## What was run

Manual `scheduledSynchronization(false, 'manual')` with:
- `syncEnabled:false` (manual sync still allowed)
- `syncScopeFolders: ["90 Rehearsal/"]`
- `abyssTasksFormat:true`, `projectSchemeEnabled:true`
- `TickTickTasksFilePath: "30 Tasks"`, `projectsFolder: "10 Projects"`

## What happened

The sync **did not** stay inside `90 Rehearsal/`. By design, `implicitScopeFolders()` always adds:
- the tasks folder (`30 Tasks/`),
- the projects folder (`10 Projects/`) when project scheme is enabled,
- `newTasksFile` (empty here).

`syncScopeFolders` is additive, not restrictive. As a result the sync processed **216 files** and created:
- **701 TT tasks** (563 active + 131 completed + others),
- **794 vault lines/markers**,
- **20 project notes** in `10 Projects/`.

Interrupted at `active=684 / completed=2091` by disabling the plugin.

## Rollback

1. Redo undo (`sync-mxmrujt7-0-axrd`): **869 OK, 20 CONFLICT**. Vault files restored; conflicts were 5 sync-created files + `DON-257.md`.
2. Deleted the 701 created TT tasks via `batch/task` (15 chunks of 50, 0 errors) → back to **121 active / 1960 completed**.
3. Deleted 5 sync-created files (`abyss-active.md` + 4 generated project notes).
4. Restored `30 Tasks/301 Noveo_tasks/DON-257.md` from its earliest redo `before` (the undo line-remove conflicted because the sync had nested/edited the block).
5. Cleared trash (the 701 deleted tasks).
6. Tags: removed 80 orphan `note/*` tags (TTS residue; the restored 10-15 data uses 0 `note/*` tags) and the 165 tags created by this sync. **104 legitimate tags remain**, all tags used by restored tasks exist (case-insensitive).
7. Local DB reset; project cache rebuilt: 25 projects (24 + system Inbox), 0 local tasks, `checkPoint:0`.

## Final state after rollback

| Check | Value |
|---|---|
| TT active / completed / trash | 121 / 1960 / 0 |
| TT lists | 24 + system Inbox |
| Tags | 104 (legitimate; no orphan `note/*`) |
| Vault `ticktick_id` markers | 0 |
| Vault frontmatter `ticktick_id` | 0 |
| `90 Rehearsal` vs pre-sync snapshot | identical |
| `10 Projects` top-level | only `119 Дача дом ремонт.md` |
| Local DB | 25 projects, 0 tasks, checkPoint 0 |
| `syncEnabled` | false |

## Bugs / findings

1. **BUG-REDO-UNDO-CREATE**: `planUndo`/`invert` requires `e.taskId` truthy for `kind:'task'` creates, but create records have `taskId: ""` (id is in the commit `after.id`). Result: no `tt-delete` actions for created tasks; rollback had to delete 701 tasks manually.
2. **BUG-UNDO-LINE-REMOVE**: sync-added lines carry extra tags/markers, so `line-remove` fails with “line edited since” even though the line contains the created task id. Undo should recognize the id and remove/restore the line.
3. **BUG-CLASSIC-LINE-NEST**: in `DON-257.md` the sync nested the rest of the list under a task and duplicated lines (132 → 142 lines). Needs a repro test; this is a classic-format file, not Abyss format.
4. **Scope is by design**: `settings.ts` documents “The tasks folder, the projects folder and newTasksFile are always in scope.” The rehearsal plan’s “only 90 Rehearsal” assumption needs a config isolation, not a scope fix.

## Recommended next step

Fix the undo bugs first (DEV_FLOW: case → failing test → fix), then run an **isolated** first sync:
- `TickTickTasksFilePath: "90 Rehearsal"` (tasks folder inside the rehearsal area),
- `projectSchemeEnabled:false` (no implicit `10 Projects`),
- move `90 Rehearsal/projects-unused/` to a folder outside scope (e.g. `95 Parked/`),
- keep `syncScopeFolders:["90 Rehearsal/"]`, `abyssTasksFormat:true`.

That makes the first sync exactly `90 Rehearsal/SAMPLE.md` (11 lines). Project scheme and `30 Tasks` come after the small push/pull is proven.
