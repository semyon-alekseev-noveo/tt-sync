# Pull probe — Inbox (2026-12-14)

## Setup

- `syncedLists: ["Inbox","nextAction","someDay","Planned"]`
- `newTasksFile: ""` (list stubs enabled; `Inbox.md` stub was created but not used)
- `TickTickTasksFilePath: "90 Rehearsal"`, Abyss capture `90 Rehearsal/abyss-active.md`
- `projectSchemeEnabled:false`, `syncNotebook:false`, `syncScopeFolders:["90 Rehearsal/"]`
- DB reset, `checkPoint:0`

## Result

| Metric | Value |
|---|---|
| TT active / completed | 132 / 1960 (unchanged) |
| TT creates / deletes | 0 / 0 |
| Files touched | **only `90 Rehearsal/abyss-active.md`** |
| Pulled lines | **57** (Inbox TEXT tasks) |
| NOTE-kind skipped | 6 (no `00 Inbox` files) |
| SAMPLE Inbox tasks duplicated | **no** (8 linked in `SAMPLE.md`) |
| `Inbox.md` stub | created empty by project cache (0 lines, unused) |
| Tags in TT | unchanged (105) |

Pull placement: Inbox tasks with `defaultProjectId` and no context tag go to the Abyss capture file (`90 Rehearsal/abyss-active.md`), not `Inbox.md`. Descriptions are preserved as Abyss child blocks; dates remain on task lines.

## Findings

1. **Sensitive content**: several pulled task descriptions contain credentials (Wi-Fi/router passwords). The pull writes them verbatim into the vault capture file. Decide whether the capture file is an acceptable place for this or whether such tasks should be excluded/redacted.
2. **BUG-PULL-EMPTY-TITLE** remains: an empty-title child task is rendered as an empty checkbox line.
3. `Inbox.md` is an empty stub created by `saveProjectsToCache` when stubs are enabled; Inbox pull bypasses it. Delete it if the GTD model does not use per-list stubs.
4. Pull is idempotent for linked tasks: the 8 SAMPLE Inbox tasks were not duplicated.
