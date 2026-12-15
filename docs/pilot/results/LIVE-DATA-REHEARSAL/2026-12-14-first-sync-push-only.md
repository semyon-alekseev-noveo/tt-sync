# First Synchronize — push-only success (2026-12-14)

## Result

The first controlled Synchronize created exactly the 11 SAMPLE.md tasks and touched only `90 Rehearsal/SAMPLE.md`.

| Metric | Before | After |
|---|---|---|
| TT active | 121 | **132** (+11) |
| TT completed | 1960 | 1960 |
| TT trash | 0 | 0 |
| Vault marker files | 0 | **1** (`90 Rehearsal/SAMPLE.md`, 11 markers) |
| Files touched by sync | — | **only `SAMPLE.md`** |
| `deleteTask` calls | — | **0** |
| `00 Inbox` notebook files | 0 | 0 |
| `30 Tasks` markers | 0 | 0 |
| `10 Projects` top-level | 119 only | 119 only |

## Stage mapping verified

| SAMPLE symbol | TT list |
|---|---|
| `!` | `nextAction` (`6b1f68c18f08e60fe150fa0a`) |
| `=` | `Planned` (`6b1f68c18f08e60fe150fa0b`) |
| `~` | `someDay` (`6b1f68c18f08e60fe150fa0d`) |
| ` ` (8 lines) | system Inbox (`inbox130382745`) |

SAMPLE.md lines keep their text/symbols; the sync appended `#obsidian #note/sample` and `%%[ticktick_id:: …]%%`, one marker per line. A `note/sample` tag was created in TT (expected from the note context; decide later whether to keep it).

## Isolation config used

| Setting | Value |
|---|---|
| `TickTickTasksFilePath` | `90 Rehearsal` |
| `newTasksFile` | `90 Rehearsal/SAMPLE.md` (also disables list stubs) |
| `syncScopeFolders` | `["90 Rehearsal/"]` |
| `projectSchemeEnabled` | `false` |
| `syncedLists` | `[]` (pull off) |
| `syncNotebook` | `false` |
| `syncEnabled` | `false` |
| `checkPoint` | reset to 0 before the run |
| `90 Rehearsal/projects-unused/` | temporarily in `95 Parked/` (outside scope) |

## Why the earlier attempts leaked

1. **Push scope is additive.** `implicitScopeFolders()` always adds the tasks folder, the projects folder (when project scheme is on) and `newTasksFile`; `syncScopeFolders` cannot exclude them. With `TickTickTasksFilePath:"30 Tasks"` and project scheme on, the sync processed `30 Tasks/` and `10 Projects/`.
2. **Pull is separate from push scope.** `syncScopeFolders` restricts vault→TT only. TT→vault follows `syncedLists` (and Notebook), not the push scope. With `syncedLists` containing six lists, the first attempt pulled 105 orphan TT tasks into notes.
3. **Notebook is separate.** `syncNotebook:true` + `notebookFolder:"00 Inbox"` pulled 9 `kind: NOTE` items (including a password note) into `00 Inbox/`. Set `syncNotebook:false` for the first pass.

## Undo fix proven live

- The new `tt-delete` inversion deleted all created tasks automatically:
  - attempt 2: **18 tt-delete**;
  - attempt 3 (rejected because of Notebook): **11 tt-delete** + **9 created files deleted**.
- Undo of the rejected run: **31 OK, 0 CONFLICT**, TT back to 121/1960, SAMPLE back to its original 11 lines, 0 markers, 0 notebook files.
- The only remaining artifact from the rejected run was the `note/sample` tag, removed with `DELETE /tag?name=…`.

## Current state

- TT: 132 active / 1960 completed, truncation 0, 105 tags (104 baseline + `note/sample`).
- Vault: only `SAMPLE.md` has markers (11); `95 Parked` holds 7 project notes; `10 Projects` has only `119`.
- Local DB: 25 projects, 132 cached tasks, checkPoint advanced by the successful run.
- `syncEnabled:false`; no automatic sync.

## Next

1. Commit the undo fix + tests + TEST_PLAN (live-run proven).
2. Pull phase: enable one list at a time (`syncedLists`) with a safe capture target, **not** `SAMPLE.md`; keep `syncNotebook:false`. Validate how pulled tasks are placed before enabling the rest.
3. Restore `projects-unused` and project scheme only after pull placement is understood.
4. Decide whether `note/<slug>` tags stay in the GTD model or are stripped on push.
