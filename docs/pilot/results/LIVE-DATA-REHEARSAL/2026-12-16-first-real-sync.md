# First real Synchronize on live pilot data (2026-12-16)

Pilot **Thinkpad-tts-test** (copy of main vault), real TickTick data imported from
`TickTick-backup-2026-10-15.csv`. Plugin: `feat/project-as-tag-migration`
`4f83e48` + marker idempotency fix (see below), deployed to the pilot plugin folder.

## Pre-flight / rollback points

| Artifact | Path |
|---|---|
| Pilot snapshot | `~/obsidian/_snapshots/pilot-pre-first-real-sync-20261216-084327.tgz` |
| TickTick CSV export | `~/Downloads/TickTick-pre-real-sync-20261216-0845.csv` (2159 lines) |
| TickTick JSON state | `~/Downloads/TickTick-pre-sync-state-20261216.json` |
| Previous `main.js` | `~/Downloads/tt-real-migration-20261215/main.js.bak-pre-marker-idempotence-20261216` |

Settings: `projectSchemeEnabled:true`, `projectsListName:"Projects"`,
`syncScopeFolders:["90 Rehearsal/"]`, `syncedLists:["Inbox","nextAction","Planned","Projects","someDay","KB"]`,
`syncNotebook:false`, `checkPoint:0`, local Dexie empty.

Pre-sync TickTick: **133 active**, 7 lists with tasks; `Projects` had 10 legacy markers
and 18 legacy children (`parentId` = marker); 16 tasks were `kind:NOTE`
(6 Inbox + 3 KB notes, skipped by design because `syncNotebook:false`) and 7 were in
`HappyBirthdays` (not in `syncedLists`).

## Sync 1 — `{ok:true}`, 84 s

- Local Dexie: `0 → 142` (133 old + 6 completed checkboxes + 3 new active checkboxes).
- Vault: `645 → 655` markdown files.
- TickTick: `133 → 140` active; **+10 completed** tasks were created as well (0 deletes).
- `10 Projects`:
  - **10 new notes** created for the 10 legacy markers (`ticktick_id` = old marker id);
    all 18 legacy children were written into their project notes.
  - **8 existing project notes** got `ticktick_id`, tag `obsidian`, and their marker task
    in `Projects` (4 active markers + 4 completed markers because the note `status` is `done`).
  - 2 notes (`home-change-water-filters`, `дом-подключение-посудомойки`) also had their
    checkboxes created in TickTick: 6 completed tasks from checked items and 3 active
    tasks `1`, `2`, `3` from the template placeholders (owner will clean up by hand).
- `90 Rehearsal/*`: no file changes — all 133 old tasks were already mapped to existing lines
  (`abyss-active.md` 58, `SAMPLE.md` 11, `someDay.md` 9, `Planned.md` 9, `nextAction.md` 2).
- 26 local tasks intentionally have no vault line: 10 legacy markers (now notes),
  9 `kind:NOTE` tasks, 7 `HappyBirthdays` tasks.

## Sync 2 — `{ok:true}`, 119 s (one late normalization pass)

No creates/deletes, 152 journal entries:

- 14 project markers got `project/<slug>` + `project-status/<status>` tags (legacy markers
  had only `project`/`obsidian`).
- 18 legacy children were flattened to the project-as-tag model:
  `Projects` list → `Inbox`, `parentId` cleared, `project/<slug>` + `obsidian` tags added.
- 9 lines in the 2 affected project notes flattened from tab-indented to root-level.
- Existing tasks in `90 Rehearsal` notes received `obsidian` + `note/<note>` tags
  (`syncNoteContextTags:true`).
- Local Dexie: `142 → 146` (the 4 active project markers were added as TT tasks).

## Idempotency bug found and fixed

Sync 3 and sync 4 repeated 13–14 marker tag updates on every run: `planProjectMarker`
in `src/projectScheme.ts` compared tag arrays by order, while TickTick returns tags in
a different order than sent. Fix: compare normalized tag sets (`AF-PROJ-MARKER-IDEMPOTENT`
test in `src/test/afProjTagModel.test.ts`). Fix deployed to the pilot.

## Sync 5 (after fix) — `{ok:true}`, 6 s, **no-op**

- Journal: **0 new entries** (no task updates, creates, moves or file/line writes).
- Vault: **no checksum changes** in `10 Projects` / `90 Rehearsal`.
- Local Dexie: 146 (unchanged).

## Validation

- `npx vitest run` → 160 files, **1131 passed**.
- `npm run check:cycles` → OK; `npm run check:sizes` → OK; `npm run build` → OK.

## Verdict / next

- First real data sync completed without task or file deletions.
- Full-project deletion/flattening happened as designed for the tag model; owner can delete
  in TickTick whatever duplicates the vault (new markers duplicating legacy markers,
  template `1/2/3` checkboxes, completed checkbox tasks from `home-change-water-filters`).
- Remaining: owner cleanup in TickTick, then widen scope (`30 Tasks` → rest of vault → full
  `syncedLists`) and repeat on the main vault.
