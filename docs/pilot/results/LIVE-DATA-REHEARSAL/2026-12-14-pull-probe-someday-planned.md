# Pull probe — someDay + Planned (2026-12-14)

## Setup

- `syncedLists: ["nextAction","someDay","Planned"]`
- `newTasksFile: ""` → list stubs enabled
- `TickTickTasksFilePath: "90 Rehearsal"` → `someDay.md`, `Planned.md`
- `projectSchemeEnabled:false`, `syncNotebook:false`, `syncScopeFolders:["90 Rehearsal/"]`
- DB reset, `checkPoint:0`

## Result

| Metric | Value |
|---|---|
| TT active / completed | 132 / 1960 (unchanged) |
| TT creates / deletes | 0 / 0 |
| Files touched | **only `someDay.md`, `Planned.md`** |
| Pulled lines | **18** (9 someDay + 9 Planned) |
| Linked tasks not duplicated | SAMPLE `~` and SAMPLE `=` (one per list) |
| `nextAction.md` | unchanged (2 lines) |
| SAMPLE markers | unchanged (11) |

Preserved in pulled lines: stage symbol (`~` / `=`), tags (`#educationHealthHungry`, `#obsidian #course #WIP`, …), dates (`📅`), priority (`🔼`), recurrence (`🔁 every weekday`), and child nesting (`Selectel - JavaScript course` with 4 `lesson` children).

## Findings

1. **Empty-title task**: `Planned` has a child task with an empty title; it was pulled as `- [=]  #ticktick %%[ticktick_id:: …]%%` (an empty checkbox line). This is a pull edge case to fix or skip (`BUG-PULL-EMPTY-TITLE`).
2. **Only two list files touched**; no `SAMPLE.md`/`nextAction.md` rewrite.
3. 18 `obs->tt:update` records are status-equal no-ops; no tag/status delta observed.
4. Linked tasks are recognized across files: the two SAMPLE tasks in someDay/Planned were not re-created in list files.

## Current state

- `90 Rehearsal`: `SAMPLE.md` (11 markers), `nextAction.md` (2), `someDay.md` (9), `Planned.md` (9 + empty-title line).
- TT: 132 active / 1960 completed; 0 deletes.
- Local DB: 132 cached tasks; checkpoint advanced.
- `95 Parked`: 7 project notes still outside scope.

## Next

- Inbox (63 active) is next, but first check how many Inbox tasks carry `note/<slug>` / `proj/<slug>` context tags: those route to notes outside `90 Rehearsal` and can create files there.
- Then restore `projects-unused` + project scheme.
- Decide on `BUG-PULL-EMPTY-TITLE` and whether to keep `note/<slug>` tags.
