# Pull probe — nextAction (2026-12-14)

## Goal

Verify TT→vault placement and link detection with the smallest real list, without touching SAMPLE.md or other data.

## Setup

- `syncedLists: ["nextAction"]` (3 active tasks: 2 real + the SAMPLE `!` task already linked in `SAMPLE.md`)
- `newTasksFile: ""` → list stubs enabled
- `TickTickTasksFilePath: "90 Rehearsal"` → list file `90 Rehearsal/nextAction.md`
- `projectSchemeEnabled: false`, `syncNotebook: false`, `syncScopeFolders: ["90 Rehearsal/"]`
- local DB reset, `checkPoint:0`

## Result

`90 Rehearsal/nextAction.md` after sync:

```
- [!] Одежда - составить канвас гардероба Гоше #ticktick %%[ticktick_id:: 6b1f68c18f08e60fe150fa2c]%%
- [!] Изучить инструкцию на датчик движения #ticktick %%[ticktick_id:: 6b1f68c18f08e60fe150fa2d]%%
```

| Check | Value |
|---|---|
| TT active / completed | 132 / 1960 (unchanged) |
| TT creates / deletes | 0 / 0 |
| Files touched by sync | **only `90 Rehearsal/nextAction.md`** |
| Pulled lines | 2 |
| SAMPLE `!` task duplicated? | **no** (already linked in `SAMPLE.md`) |
| SAMPLE markers | still 11 |
| `#ticktick` in TT tags | not added (vault marker only; TT tags unchanged) |
| Journal | 2 `tt->obs:create`, 1 file update, 2 no-op `obs->tt:update` |

The two `obs->tt:update` records have equal before/after status and no tag delta; TT tasks have no tags after the pull.

## Conclusions

1. List-stub placement works: a pulled task without a file mapping goes to `<TickTickTasksFilePath>/<List>.md`.
2. Linked tasks are not duplicated: the third `nextAction` task already had a marker in `SAMPLE.md`, so no new line was created.
3. The `#ticktick` token on pulled lines is the sync marker, not a TT tag; `stopInjectingTickTickTag` still holds.
4. Incremental pull is safe for a small list with `syncNotebook:false`.

## Next candidates

- Add one more list (`someDay` 10, `Planned` 10) to test incremental `syncedLists`; then Inbox (63) last, because it can route tasks into context notes.
- Restore `projects-unused` + project scheme only after list-pull placement is fully understood.
