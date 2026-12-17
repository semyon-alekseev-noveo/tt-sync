# Full sync updates, deleted-marker detach, and scope expansion probe (2026-12-17)

Pilot **Thinkpad-tts-test**, plugin build with `fix/fullsync-updates-marker-detach`
deployed to the pilot plugin folder.

## 1. Deleted project marker: stale frontmatter

Owner questioned why `ticktick_id` remained on project notes after the marker was
deleted in TickTick. PROJECT-AS-TAG-PLAN said marker deletion was unsupported and
project notes are never deleted, so `ProjectSchemeService.run` only skipped a
soft-deleted marker and left the note untouched.

Fix: when `getTaskById` returns a marker with `deleted: 1`, detach the note:
remove frontmatter `ticktick_id` and set `ticktick_detached: true`. Detached notes
are skipped by `ProjectSchemeService` (not re-created as markers, not pushed as a
live project) while the note file/user content is kept. Live result:

- `10 Projects/дом-подключение-посудомойки.md` and `10 Projects/Гоша - школа.md`:
  `ticktick_id` removed, `ticktick_detached: true` added.
- Repeat Synchronize: journal unchanged (no re-creation, no further frontmatter writes).

Deliberately **not** deleting the note file (user-authored content; earlier
invariant). Configurable auto-delete remains a separate product decision.

## 2. Full sync dropped completed/abandoned updates from previous delta

Confirmed live: `getUpdatedTasks(0)` returns active tasks only (all 135 rows had
status 0; a task completed in TickTick was absent from the snapshot), while the
previous delta from the last cursor contained the same task with `status: 2`.

Fix (`src/sync/pullDelta.ts`): on full sync, in addition to merging previous-delta
`delete[]`, merge previous-delta `update[]` for task ids missing from the snapshot.
Snapshot wins for active ids; delete ids win over updates. `snapshotCount` is carried
so the empty-snapshot mass-delete guard counts active snapshot tasks only.

Live probe: created `ZZFULLSYNC-UPDATE-PROBE2-20261217` in `90 Rehearsal/`, synced,
completed it in TickTick via MCP, ran **full sync only** → the vault line became
`- [x] … ✅ 2026-12-17` immediately; cursors advanced to the snapshot checkpoint.
Tests: `pullDelta.test.ts` and `BUG-FULLSYNC-UPDATE-CURSOR` in
`synchronizationInner.integration.test.ts`.

## 3. Scope expansion test

Settings before: `syncScopeFolders: ["90 Rehearsal/"]`, six GTD `syncedLists`.

### Stage 1 — `00 Inbox/` + `10 Projects/` (clean, kept)

- Sync `{ok:true}` ~19.5 s: 38 lines → 38 new Inbox tasks in TickTick
  (`135 → 173` active), 38 markers in `00 Inbox/`, no structural changes after
  normalizing added markers/tags; `10 Projects/` unchanged.
- Repeat sync no-op (journal 256 → 256).

### Stage 2 — `30 Tasks/` (failed, rolled back)

Snapshot before: `/home/sam/obsidian/_snapshots/pilot-pre-30tasks-20261217-113346.tgz`.
Sync `{ok:true}` ~325 s created 678 tasks (Inbox active `173 → 723`), marked 678
lines; 30 duplicate-title lines skipped. Discovered bugs:

- **`DON-257.md`**: +10 lines — nested bullets duplicated as tab-indented lines and
  completed steps 6–10 duplicated without markers; repeat sync modified the file again.
- **`SF-4326.md`**: 5 ordered-list items (`1. [x] …`) converted into `- [ ] 1. [x] …`
  tasks.
- **`DIGIT-increase-gitlab-server-ram.md`**: empty `- [ ]` became `- [ ] - [ ]` with
  marker and created a task.
- Minor normalizations in 5 files: trailing spaces removed, date/priority tokens
  reordered (`✅` vs `📅` in `restore_minio_cluster_on_k8s01.md`, …).
- Remaining 30 unmarked checkbox lines are duplicate-title skips (expected per guard).

Rollback: restored `30 Tasks/` and `90 Rehearsal/` from snapshot, restored scope to
`["00 Inbox/", "10 Projects/", "90 Rehearsal/"]`, deleted all 678 created TickTick
tasks (4 active laggards removed via MCP after API delete), hard-deleted 678+9 stale
local rows, ran Synchronize → no-op (`{ok:true}` ~6.7 s, journal unchanged).
Final pilot state: TT active **173** (Inbox **128**), `30 Tasks` 698 checkboxes / 0
markers, `90 Rehearsal` 89 markers, `00 Inbox` 38 markers, `10 Projects` 24 line
markers (plus 16 linked notes). Snapshots kept in `~/obsidian/_snapshots/`;
`data.json` backups `data.json.bak-pre-scope-*`.

30 Tasks remains **out of scope** until parser/normalizer bugs are fixed.
