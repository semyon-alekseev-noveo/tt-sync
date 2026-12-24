### Iteration 2026-12-23 17:03 UTC

- Context: #78 PILOT-REDO-SOAK remained manual-only (redo journal + `Undo last sync` never soaked on the pilot vault).
- Target: verify write-ahead journaling, preview/apply undo (open and closed notes), and restore task version on `Thinkpad-tts-test`.
- Actions log: pilot plugin updated to build **2.0.107** (`abyss-mapping` @ `4ab8f92`, `dist/main.js` sha256 `1afb07f6…`); synced open (`abyss-active.md`) and closed (`Planned.md`) notes plus one local edit; observed pending journal records before file writes; preview→apply undo restored vault lines and TickTick titles; restore task version verified with note open and with note closed; recorded evidence in `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`; updated `TEST_PLAN.md`, `PO_STATUS.md`, `PROJECT_STATE.md`, `TODO.md`.
- Validation: pilot run only (no code/tests changed); pilot tasks/titles restored to baseline; minor finding: duplicate identical open-note `file`/`line` journal records in one sync (preview lists restore twice).
- Problems: duplicate open-note journal record follow-up candidate; `syncNoteContextTags=true` adds context tags to touched tasks.
- References: #78, `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`

### Iteration 2026-12-23 08:40 UTC

- Context: after all autonomous tech backlog items (#33/#86/#243/#357/#377/#378) closed, remaining product issues need PO answers; owner declined optional DeletionPolicy refactor.
- Target: record product decision briefs (#245/#185/#159) and close the optional ID-chain refactor.
- Actions log: new `docs/PRODUCT-DECISIONS-2026-12-23.md` with recommended defaults/questions/impact for #159, #185, #245; closed #218 (not planned) and #214 epic (phases 1–3 closed, optional phase 4 declined); removed them from optional lists in `PO_STATUS.md`/`PROJECT_STATE.md`.
- Validation: docs only; no code/tests changed.
- Problems: #185/#245/#159 await owner answers before implementation.
- References: #245, #185, #159, #218, #214

### Iteration 2026-12-23 08:15 UTC

- Context: #377 ARCH-1 follow-up — 6 services still read `getSettings`/`updateSettings` or constructed `Notice` directly.
- Target: finish the settings/notifier port migration so `docs/ports.allowlist.json` can be emptied.
- Actions log: `ProjectSchemeService`, `VaultSyncCoordinator`, `TickTickRestAPI`, `TickTickService`, `SyncMan` accept optional `SettingsPort`/`NotifierPort` (default adapters) and route reads/patches/notices through them; `runCheckDatabase` host accepts optional `settings`/`notifier` and passes them to planner notices; `TickTickService` forwards its ports to `SyncMan`, `SyncOrchestrator`, `runSyncFilesPass` and `runCheckDatabase`. Allowlist 6 → 0.
- Validation: `npx vitest run` → **197 files / 1306 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK; ARCH-1 guard green with empty allowlist.
- Problems: none for the TS guard; existing tsc union errors unchanged.
- References: #377, `docs/ARCH1-PORTS.md`

### Iteration 2026-12-23 07:55 UTC

- Context: #377 ARCH-1 follow-up — vault-push taskModification mixins still read settings directly; allowlist had 9 entries.
- Target: inject SettingsPort/NotifierPort on TaskModificationDetector and migrate its remaining mixins; no behavior change.
- Actions log: `TaskModificationDetector` accepts optional `settings`/`notifier` (defaults `obsidianSettingsPort`/`obsidianNotifier`); `newTasks`, `push`, `scan` read via `this.settings.snapshot()`. Allowlist shrinks 9 → 6 (all `sync/**` entries cleared; 6 services remain).
- Validation: `npx vitest run` → **197 files / 1306 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK; ARCH-1 guard green.
- Problems: services remain on the #377 allowlist.
- References: #377, `docs/ARCH1-PORTS.md`

### Iteration 2026-12-23 07:35 UTC

- Context: #378 ARCH-2 follow-up — 4 files remained on the Dexie boundary allowlist.
- Target: empty the allowlist without behavior change and close the boundary follow-up.
- Actions log: `FoundDuplicateTasksModal` uses `plugin.taskRepository` + `defaultStorePorts.files`; `DefaultProjectModal` uses file/project store ports; `fileOperation` uses `defaultStorePorts.comments`/`projects`; `main.ts` initializes via `initializeStore`/`DeviceInfo` from bootstrap/types. `docs/db-boundary.allowlist.json` is now empty.
- Validation: `npx vitest run` → **197 files / 1306 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK; ARCH-2 guard green with empty allowlist.
- Problems: none for TS modules; Svelte settings files still import `@/db/*` (not covered by the TS guard).
- References: #378, `docs/ARCH2-DB-BOUNDARY.md`

### Iteration 2026-12-23 07:10 UTC

- Context: #378 ARCH-2 Dexie boundary follow-up — 14 files still imported `@/db/*` outside `src/db`/`src/repositories`.
- Target: shrink `docs/db-boundary.allowlist.json` by routing simple consumers through repository ports/bootstrap; no behavior change.
- Actions log: moved pure `commentMapId` to `src/commentMapId.ts` (db re-exports it); `abyssCommentSync` uses `defaultStorePorts.comments`; `settingsDataMigrate` + `ResetSynchronization` use bootstrap wrappers `migrateLegacyDataJson` / `clearLocalSyncStore`; `projectAsTagMigrationRun`, `convertToTask`, `convertToLine` use `defaultStorePorts.projects.getAllProjects()`; modal/settings type-only imports now come from `@/repositories/types`. Allowlist shrinks 14 → 4 (`main.ts` bootstrap, `FoundDuplicateTasksModal`, `DefaultProjectModal`, `fileOperation`).
- Validation: `npx vitest run` → **197 files / 1306 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK; ARCH-2 guard green.
- Problems: residual allowlist entries 4; no runtime behavior change.
- References: #378, `docs/ARCH2-DB-BOUNDARY.md`

### Iteration 2026-12-23 06:15 UTC

- Context: #86 TECH-START-1 — plugin load awaited the startup full pull, and the register phase did an IDB get per markdown file.
- Target: defer startup sync so UI/events/commands register first; index the register scan with one files-table read.
- Actions log: `ensureVaultFilesRegistered` loads the files table once (`getAllFiles`) and registers only unseen paths; startup sync moved out of blocking `initializePlugin` into `main.startStartupSync` using new `src/sync/startupSync.ts` (same full sync, layout/Obsidian-Sync wait, delay, notices and kill-switch; login calls it after `initializePlugin`). Unit `startupSync.test.ts` + register-batch test in `TickTickService.test.ts`.
- Validation: `npx vitest run` → **196 files / 1302 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK.
- Problems: live startup wall-time on the pilot **not measured** in this iteration.
- References: #86

### Iteration 2026-12-23 06:05 UTC

- Context: #33 repo hygiene — no personal absolute paths in scripts, floating dependency ranges, unused runtime deps, upstream metadata/README links, archive docs in repo root.
- Target: finish the remaining #33 checklist items without changing sync behavior.
- Actions log: `scripts/simulate-plugin-reload.mjs` now requires `<data.json>` / `TTS_VAULT_DATA` (no `/home/sam/...` default; optional `TTS_VAULT_PRESET`); `vault-gtd-smoke.mjs` already had the same guard. `package.json` pins `obsidian ^1.13.1`, `esbuild ^0.28.1`, `vitest ^5.0.0`; drops unused `dependency-tree` and duplicate `@types/lowdb`; author/repository/bugs point to the fork; lockfile refreshed. README links to fork docs (BRAT install, CHANGELOG, DEV_FLOW, PROJECT-LAYERS) with upstream kept as reference. Moved `GTD_SYNC_CASES.md`, `GTD_SYNC_RESEARCH.md`, `TT_ABYSS_ROADMAP.md`, `SYNC_PROJECTS_AND_SUBTASKS.md` to `docs/archive/` and updated references/links. Version already matches manifest (`2.0.107`, item 6).
- Validation: `npx vitest run` → **196 files / 1301 tests passed**; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK; `node --check scripts/simulate-plugin-reload.mjs` OK.
- Problems: historical pilot reports under `docs/pilot/results/**` still quote machine-local paths as evidence; not rewritten.
- References: #33

### Iteration 2026-12-23 05:35 UTC

- Context: #243 owner review found project layers look like competing modes (parent scheme vs `proj/` tags vs GTD stage vs legacy project mapping).
- Target: clarify the layers in Settings copy and docs without changing sync semantics.
- Actions log: added project-layer copy constants to `settingsUxNames.ts`; `NotesSettings.svelte` now labels source filter tags (`note/` · `proj/`) as annotations beside Project scheme, and always shows project mapping with scheme-aware help; `GtdSection.svelte` names Project scheme identity (`projectTaskTags` vs `proj/<slug>`) and adds a visually separated “GTD stage — not project identity” heading; new `docs/PROJECT-LAYERS.md` + `DEV_FLOW.md` link; `UX-SET-PROJECT-LAYERS` case/TEST_PLAN rows; unit `uxSetProjectLayers.test.ts` (allowlisted contract test).
- Validation: `npx vitest run`; `npm run check:cycles`; `npm run check:sizes`; `npm run check:matrix`; `npm run build`.
- Problems: pilot visual check of the updated Settings copy **not run**.
- References: `docs/PROJECT-LAYERS.md`, #243

### Iteration 2026-12-23 03:35 UTC

- Context: AF-5 B pilot found a tag-only TickTick API edit (tags/etag change, `modifiedTime` unchanged) was pulled into Dexie but not the vault line, so the next push re-asserted the old tag (#357).
- Target: preserve remote tag-only edits in pull/reconcile without breaking local tag edits or idle syncs.
- Actions log: `pull.ts` keeps local `lineHash` when replacing a Dexie task; `vaultLineBehindTask` treats user-tag differences as behind and ignores plugin-managed source/inbox/context tags; harness `remoteTagOnlyEdit` helper; regression tests `bugTagApiOnlyRevert.test.ts` (pull, local-edit, delta-missing full-sync).
- Validation: `npx vitest run` → **195 files / 1295 tests passed**; `npm run test:coverage` thresholds passed; `check:cycles`, `check:sizes`, `check:matrix`, `npm run build` OK.
- Problems: live/pilot re-run of the tag-only API scenario **not run** in this iteration.
- References: #357, PR #402, `docs/pilot/results/TAG-MAPPING/2026-12-11-af5b.md`

### Iteration 2026-12-17 07:51 UTC

- Context: live checks on pilot for deletion, dated/timed tasks, and recurring tasks after 2.0.105. Deletion and datetime matrices passed; recurring completions in TickTick exposed completed-occurrence lines being added to the vault.
- Target: verify those three areas and fix recurring vault flooding without changing completion/date roll behavior.
- Actions log: `VaultSyncCoordinator.syncVaultWithDatabase` now skips `toAdd` for tasks failing `isOpenTaskEligibleForVaultImport` (completed/abandoned/repeatTaskId/Note); existing lines still update. Regression test `BUG-SYNC-SKIP-COMPLETED-IMPORT` in `synchronizationInner.integration.test.ts`. Live: delta/full delete, completed delete, vault-line modal choices (timeout / Don't delete / Delete) all pass; all-day/timed/start+due round-trips pass in Asia/Novosibirsk with no day shift; vault recurring completion rolls same id + detached done line, TT completion advances active line without adding completed occurrence after fix; rule edit and series delete pass. Probe notes/tasks cleaned; TT active 708, sync no-op. Report `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-deletion-datetime-recurring.md`.
- Validation: `npx vitest run` → **1145 passed / 162 files**; `check:cycles` OK; `check:sizes` OK; `npm run build` OK.
- Problems: completed recurrence instances remain in Dexie with `file:""` (not rendered in vault); benign date/trailing-space normalizations noted in 30 Tasks report remain.
- References: `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-deletion-datetime-recurring.md`

### Iteration 2026-12-17 06:50 UTC

- Context: `30 Tasks/` scope probe failed on ordered lists (`1. [x]` → `- [ ] 1. [x]`), empty checkboxes (`- [ ]` → `- [ ] - [ ]`), and duplicated/misindexed lines in `DON-257`; all rolled back.
- Target: fix parser/normalizer and re-verify `30 Tasks/` expansion on the pilot.
- Actions log: task regex only accepts unordered markers `-*+`; checkbox removal regexes allow EOL after `]`; `mergeAbyssBlock` keeps shallow nested bullets and drops generated comment twins; `checkFileForNewTasks` tracks line shifts from inserted lines. New `bug30TasksScopeSync.test.ts` (4 tests). Live: scratch probe and real `DON-257`/`SF-4326`/`DIGIT` copies matched originals after marker normalization; full `30 Tasks/` sync `{ok:true}` 287 s → 698 checkboxes unchanged, 663 markers (535 active + 128 completed), 35 duplicate/blank checkboxes skipped, 0 structural corruption; repeat sync no-op 16.9 s. Report `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-30tasks-parser-fixes.md`.
- Validation: `npx vitest run` → **1144 passed / 162 files**; `check:cycles` OK; `check:sizes` OK; `npm run build` OK.
- Problems: 4 benign formatting normalizations remain (trailing spaces, date emoji order); duplicate-title lines intentionally stay unmarked.
- References: `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-30tasks-parser-fixes.md`

### Iteration 2026-12-17 06:25 UTC

- Context: post-2.0.104 pilot checks — owner asked why deleted-marker project notes kept stale `ticktick_id`; full-sync completion updates were suspect; scope was expanded on the pilot.
- Target: detach deleted markers, apply completed/abandoned updates from the previous delta on full sync, and exercise wider `syncScopeFolders`.
- Actions log: `ProjectSchemeService.run` now clears frontmatter `ticktick_id` and sets `ticktick_detached: true` when a marker is soft-deleted (note kept; detached notes skipped by `projectNotes`/`resolveForFile`). `fetchPullDelta` merges previous-delta `update[]` for ids absent from the active snapshot (snapshot wins, deletes win), carries `snapshotCount` for the empty-snapshot guard, and tests cover `BUG-FULLSYNC-UPDATE-CURSOR`. Live: detached `дом-подключение-посудомойки.md` / `Гоша - школа.md` (repeat sync no-op); completed task pulled by full sync only became `[x]` immediately. Scope probe: `00 Inbox/` + `10 Projects/` clean (+38 Inbox tasks, no structural changes); `30 Tasks/` rolled back after finding duplicated/corrupted lines (`DON-257`), ordered `1. [x]` → checkboxes (`SF-4326`), empty `- [ ]` mutation, and minor normalization; 678 created TT tasks removed and pilot returned to 173 active, no-op sync. Report `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-fullsync-updates-detach-scope.md`.
- Validation: `npx vitest run` → **1140 passed / 161 files**; `check:cycles` OK; `check:sizes` OK; `npm run build` OK; pilot no-op after rollback.
- Problems: `30 Tasks/` line-sync bugs remain open (duplication on nested lists, ordered-list `[x]` conversion, empty checkbox mutation); STALE frontmatter for detached notes is now `ticktick_detached: true` (decision on deleting notes themselves still open).
- References: `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-17-fullsync-updates-detach-scope.md`

### Iteration 2026-12-16 04:28 UTC

- Context: owner deleted two project markers and their 3 tasks in TickTick and pressed Synchronize; the pilot vault didn't change. Manual Synchronize is a delta, but previous full syncs had advanced only `lastFullSync` (`lastDeltaSync` stayed `0`), so the first delta read the active snapshot with empty `delete[]` and moved the cursor past the deletions; `ProjectSchemeService` also treated a soft-deleted marker as live.
- Target: preserve remote `delete[]` across full→delta transitions and stop using deleted markers as live parents.
- Actions log: new `src/sync/pullDelta.ts` (delta cursor falls back to `lastFullSync`; full sync merges deduped `delete[]` from the previous cursor into the snapshot); `pull.ts` advances both `lastFullSync` and `lastDeltaSync` on full sync; `deletionGuardRun.ts` shares the helper; `ProjectSchemeService` skips `deleted:1` markers (project notes are never deleted). Tests: `pullDelta.test.ts`, `pull_field_mapping.test.ts`, `synchronizationInner.integration.test.ts` (`BUG-FULLSYNC-DELETE-CURSOR`), `tpIdleByIdZero.test.ts`.
- Validation: `npx vitest run` → **1137 passed / 161 files**; `check:cycles` 56 allowlisted; `check:sizes` OK; `npm run build` OK. Pilot recovery: reset `lastDeltaSync` to `lastFullSync`, manual sync detached the 3 deleted tasks in `10 Projects/дом-подключение-посудомойки.md` as `%%tt-detached%%`; repeat sync and full sync were no-ops with both cursors advanced. Report `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-16-delete-sync-fix.md`.
- Problems: project notes for deleted markers keep stale `ticktick_id` frontmatter (note deletion unsupported); owner duplicate cleanup in TickTick still pending.
- References: `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-16-delete-sync-fix.md`

### Iteration 2026-12-16 03:16 UTC

- Context: first real Synchronize on live pilot data (`Thinkpad-tts-test`, copy of the main vault, TickTick restored from `TickTick-backup-2026-10-15.csv`). The project-as-tag model was merged (#361, #362), and the real run exposed a non-idempotent marker tag update.
- Target: make project marker metadata writes idempotent and release the project-as-tag model on live data.
- Actions log: `planProjectMarker` now compares normalized project marker tag sets instead of array order (TickTick returns tags in a different order, which caused 13–14 marker updates on every sync); test `AF-PROJ-MARKER-IDEMPOTENT` in `src/test/afProjTagModel.test.ts`. Live run report `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-16-first-real-sync.md`: 133 active tasks unchanged before sync; sync 1 created 10 project notes for legacy markers, added `ticktick_id` to 8 existing project notes, flattened 18 legacy children, created 4 active + 4 completed markers and 6 completed + 3 active note checkboxes (`1`,`2`,`3` template placeholders), 0 task/file deletes; sync 2 normalized marker/note tags and flattened 9 lines; sync 5 after the fix was a no-op (0 journal entries, 0 vault checksum changes).
- Validation: `npx vitest run` → **1131 passed / 160 files**; `check:cycles` 56 allowlisted; `check:sizes` 0 exceptions; `npm run build` OK. Live pilot sync 5 no-op ~6 s; rollback snapshot/CSV/JSON kept in `~/obsidian/_snapshots/` and `~/Downloads/`.
- Problems: owner manual TickTick cleanup of duplicates (new markers vs legacy markers, template `1/2/3`, completed checkbox tasks) pending; widening sync scope (`30 Tasks` → rest of vault → full `syncedLists`) not run.
- References: `docs/pilot/results/LIVE-DATA-REHEARSAL/2026-12-16-first-real-sync.md`, #361, #362, #363

### Iteration 2026-12-13 09:45 UTC

- Context: the project-as-tag model is merged, but existing vaults still have legacy project children (hidden in the Projects list), https://github.com/semyon-alekseev-noveo/tt-sync/issues/357-style `status/*` tags, and `inbox` tags. The first live migration run also exposed two adjacent model bugs.
- Target: a one-time, idempotent, backed-up migration plus the mirror/duplicate fixes.
- Actions log: new `src/projectAsTagMigration.ts` (pure planner + thin apply), `ProjectAsTagMigrationModal` dry run, command **Migrate projects to tags (one-time)** (`tts-migrate-project-as-tag`), setting `projectAsTagMigrationVersion`, JSON backup in `.tickticksync/backups/`; `ProjectSchemeService.migrationNotes()` reads marker ids and vault checkbox symbols. Fixes found live: `noteForContext` + push wiring stop a flat project task from getting a redundant `note/<slug>` mirror, with `stripContextMirrorsFromLine` cleaning a stale vault mirror on push; `convertToTask` no longer flattens `project/<slug>` to `project-<slug>` (which produced a duplicate canonical tag).
- Validation: red → green on planner/apply units and the two regressions; `npx vitest run` → **1112 passed / 157 files**; `check:cycles` 56 allowlisted; `check:sizes` clean; `npm run build` OK. Pilot live: legacy child (`parentId` = marker, Projects list, `status/next` + `inbox`) → flat, `project/<slug>`, nextAction; root `status/waiting` + `inbox` → waitingFor, no tags; backup written; second run found nothing; after Synchronize the vault line was `- [!] … #obsidian #project/<slug>` with no mirror (`2026-12-13-migration-live.md`).
- Problems: real pre-existing project notes with legacy children were **not** exercised (their markers have no matching TickTick tasks); leftover test tags `project/live-migrate-20261213-0845`, `project-status/wip`.
- References: `docs/pilot/results/PROJECT-AS-TAG/2026-12-13-migration-live.md`, `TEST_PLAN.md` AF-PROJECT-MIGRATION, AF-PROJ-NO-NOTE-MIRROR, AF-PROJ-NO-FLAT-DUPLICATE

### Iteration 2026-12-13 08:35 UTC

- Context: the first live P1 run (project-as-tag) showed a new TT-born task with `project/<slug>` pulled at indent 0 (`parentId:null`), then re-read as a child (`\t- [!] …`) two seconds later. The journal also showed the project note gaining one `\t`-only line per repair pass.
- Target: flat project tasks stay at indent 0; repair must be idempotent.
- Root cause: `repairProjectNoteTasks` treated the note’s trailing empty line (or a legacy whitespace-only child) as a child and forced at least one tab on it — each pass added another ghost line; `NewFileMap.addTask` then appended the flat task **after** those indented blanks, and a list parser read it as a child.
- Actions log: `projectScheme.repairProjectNoteTasks` stops a task block at trailing blank lines (and preserves interior blanks), so repeats are idempotent; `NewFileMap.addTask` inserts before trailing whitespace-only lines; `persistToFile` clears `parentId` for any task carrying `project/<slug>` (tag = membership, flat by model). Case `AF-PROJ-FLAT-NO-PARENT` extended in `TEST_PLAN.md`; new unit `afProjFlatNoParent.test.ts`; catalog row updated.
- Validation: red → green on the repair ghost-line test; `npx vitest run` → **1097 passed / 156 files**; `check:cycles` 56 allowlisted; `check:sizes` clean; `npm run build` OK. Pilot re-run after the fix: **pass ×2** — a TT-born flat task with `project/<slug>` stayed at indent 0 through two consecutive Synchronizes (`parentId:null`), and the note gained no `\t`-only lines (`2026-12-13-flat-rerun.md`).
- Problems: two Synchronizes ≈ 95 s; leftover test tags `project/live-p1-flat2-20261213-0840`, `project-status/wip` (no tag-delete API).
- References: `docs/pilot/results/PROJECT-AS-TAG/2026-12-13-live.md`, `afProjFlatNoParent.test.ts`, AF-PROJ-FLAT-NO-PARENT

### Iteration 2026-12-13 05:26 UTC

- Context: owner locked the project-as-tag GTD model (project = marker task in the Projects list with `project/<slug>`; project tasks flat, linked by tag; stage = list; `#inbox` is not a tag) and asked for live probes before coding. Probes proved: (a) a tag-only update with an explicit `modifiedTime=now` is honored, without it the server keeps the old value (**#357**); (b) the API can move a subtask to another list and keep `parentId`, but the UI still renders it under the parent, so project tasks must be **flat**.
- Target: guards + the project-as-tag model — #357 fix, no `status/*` tag when the symbol selects a stage list, no `#inbox` tag, and project membership via `project/<slug>` (marker + flat tasks).
- Actions log: `src/api/index.ts` always stamps `modifiedTime=now` on update; `convertToTask` suppresses the status tag when `statusListMappings` resolves a list for the symbol; `convertToLine` no longer injects `#inbox` (legacy tags are stripped); `inboxStage.ts` reduced to the marker helpers; removed the unused `statusMappings` seed. Cases `AF-357-MODTIME`, `AF-STAGE-LIST-NO-STATUS-TAG`, `AF-INBOX-NO-TAG` added to `ABYSS_FIRST_CASES.md` + `TEST_PLAN.md`; future project-as-tag cases cataloged. New units `af357Modtime.test.ts`, guards in `syncSmoke.test.ts`; probe evidence `docs/pilot/results/PROJECT-AS-TAG/2026-12-13-probes.md`; plan `docs/pilot/PROJECT-AS-TAG-PLAN.md`. Project model: `ProjectSchemeService` resolves `project/<slug>` and routes pulls with `noteForTask`; `convertToTask` adds the tag, drops `parentId` for legacy project subtasks, and keeps the stage list; `syncModule`/`VaultSyncCoordinator` use the tag first; the marker gets `project/<slug>`, `project-status/<name>`, and a 3-way `description:` ↔ `desc` (`planProjectMarker`). Units `afProjTagModel.test.ts`; `projectParentKeep` and the query/push-context expectations updated to the tag contract.
- Validation: red → green for AF-357 (old `modifiedTime` kept), AF-STAGE-LIST (tag normalized `status-next`), and AF-PROJ-TAG-PUSH (tag omitted → fail); `npx vitest run` → **1089 passed / 155 files**; `check:cycles` 56 allowlisted; `check:sizes` clean; `npm run build` OK. Pilot live 2026-12-13: marker + `project/<slug>` + `project-status/wip`, flat tasks on `nextAction`/`waitingFor` with no `status/*`, description push+pull, status `wip→todo`, title/list pull — **pass ×1** (`docs/pilot/results/PROJECT-AS-TAG/2026-12-13-live.md`). #357 **×2** on the branch build: two tag-only plugin updates sent `modifiedTime=2000-…` and both stored the update time. AF-4/AF-7 canon updated to the flat/tag model; the redundant `note/<slug>` mirror is suppressed on tasks inside the project note.
- Problems: pilot pass is ×1; legacy project subtasks flatten on the next push and existing-project migration was **not exercised** (their `ticktick_id` tasks are missing in TT); `AF-PROJECT-QUERY-LIVE` remains not run.
- References: `docs/pilot/PROJECT-AS-TAG-PLAN.md`, `docs/pilot/results/PROJECT-AS-TAG/2026-12-13-probes.md`, #357

### Iteration 2026-12-11 10:20 UTC

- Context: Abyss and TTS had two different project definitions (Abyss: `projects.membershipQuery` over path/tags/frontmatter; TTS: `projectsFolder` + `system/project`, plus `project:` links). The owner chose: TTS reads `membershipQuery`; `project:` links are no longer followed.
- Target: one project resolver shared with Abyss.
- Actions log: new `src/projectQuery.ts` (and/or/not, parentheses, `#tag` + children, `key=value`, `folder/`, glob) and `src/abyssPluginData.ts`; `ProjectSchemeService` hydrates the query in `ensurePushContext`/`run`, uses it for `projectNotes`/`resolveForFile`/duplicate-line guard, and falls back to folder + `system/project` when Abyss data is absent. `resolveForFile` no longer follows `project:` (option a). Created/adopted notes are now checked against the query: `creationFolder()` takes a single path prefix from the query, `ensureNoteMatchesQuery()` adds the required tags/frontmatter, and unguaranteeable queries (`or`/`not`/glob) produce a warning instead of a silent miss. New units `projectQuery.test.ts`, `projectSchemeQuery.test.ts`; `isProjectParentDuplicateLine` accepts an optional project predicate.
- Validation: `npx vitest run` → **1075 passed / 152 files**; `check:cycles` / `check:sizes` clean. `npm run check` still has the same 35 pre-existing errors as the base tip.
- Problems: live pilot row `AF-PROJECT-QUERY-LIVE` **not run**; an Abyss query that uses `or`/`not`/glob cannot be guaranteed on a created note (warning is shown, the note is left as-is).
- References: `AF-PROJECT-QUERY`, `AF-PROJECT-CREATE-MATCH`, `projectQuery.test.ts`, `projectSchemeQuery.test.ts`

### Iteration 2026-12-11 09:40 UTC

- Context: owner asked to formalize AF-5 B (tag↔tag mapping) and to clean the pilot fixtures.
- Target: run and document the tag-mapping scenario; record the adjacent defect.
- Actions log: pilot fixtures (`00 Inbox/af6-*`, 6 TT tasks) removed and `tagMappings` restored to `[]`. AF-5 B on 2.0.102 — `area/work` → TT `work` (push), TT `office` → `#office` (pull), `#gtd/next` stripped with the list staying Inbox (stage guard): all **pass**. New evidence `docs/pilot/results/TAG-MAPPING/`; cases `AF-TAG-MAP-PUSH/PULL/STAGE-GUARD` added; `TEST_PLAN` section; spec §5 updated. Found `BUG-TAG-API-ONLY-REVERT` (**#357**): a tag-only REST edit does not bump `modifiedTime`, is not pulled, and is reverted by the next push.
- Validation: docs-only; behaviour observed live on the pilot; `npx vitest run` → **1065 / 150**.
- Problems: #357 open; tag-only **app** edits are expected to work (they bump `modifiedTime`) but were not re-proved separately.
- References: #357, `TAG-MAPPING/2026-12-11-af5b.md`, `TAG-MAPPING-AND-FMT-OFF.md`

### Iteration 2026-12-11 09:10 UTC

- Context: Step 8 is signed off, but `PROJECT_STATE.md` / `PO_STATUS.md` still said the gate was closed and pinned 2.0.100.
- Target: refresh the canonical status snapshot to 2.0.102 / gate signed off.
- Actions log: both status docs now record **2.0.102** (`e8a889b`, `main.js` `a06809fc…f5dd`), tip `1d67440`, suite **1065/150**, AF-6 pass, AF-5 B / DEL accepted not-run; release paragraphs for 2.0.101 and 2.0.102 added.
- Validation: docs-only; values cross-checked against the release assets and the gate evidence.
- Problems: none.
- References: `PROJECT_STATE.md`, `PO_STATUS.md`, `STEP8-LIVE-GATE/`, release 2.0.102

### Iteration 2026-12-11 08:50 UTC

- Context: owner directed the live AF-6 row to run on the pilot; 2.0.102 is the released build.
- Target: run the gate row and sign Step 8 off honestly.
- Actions log: gate fixture on `<pilot-vault>` with released **2.0.102** — D/E (title + one TT comment) and F (control): one Synchronize pulled both titles and both comments; F got no comment line. `2026-12-11-run.md` AF-6 → **pass**, gate → **signed off**; reproof file, INDEX and `ABYSS_FIRST_CASES` updated. AF-5 B (tag mode) and DEL remain `not run`.
- Validation: `main.js` sha256 `a06809fc…f5dd`; `npx vitest run` → **1065 passed / 150 files** (docs-only change after the release).
- Problems: AF-5 B still needs its own tag-mapping test; DEL was not exercised on live (accepted).
- References: release 2.0.102, `2026-12-11-af6-reproof.md`, #348, #353

### Iteration 2026-12-11 08:40 UTC

- Context: 2.0.102 is released (`e8a889b`, `main.js` sha256 `a06809fc…f5dd`), but the Step 8 docs still pinned 2.0.100.
- Target: point the live-gate runbook at 2.0.102 and record the AF-6 live result honestly.
- Actions log: runbook / click-by-step / detailed-test pins → **2.0.102** + `a06809fc…`; AF-6 re-proof evidence records pilot ×2 + control **pass** and live **blocked-owner** (the agent machine has only the pilot vault); INDEX + `ABYSS_FIRST_CASES` updated.
- Validation: docs-only; release assets checked (`2.0.102`, non-prerelease, `main.js` sha matches the build).
- Problems: the gate remains **unsigned** until the owner runs AF-6 on `<live-vault>`.
- References: release 2.0.102, #353, `2026-12-11-af6-reproof.md`, AF-6

### Iteration 2026-12-11 08:20 UTC

- Context: `abyss-mapping` carries the second half of the #348 comment fix (#353). 2.0.101 carries only the probe (#349), so AF-6 still fails on it.
- Target: release **2.0.102** from `abyss-mapping`.
- Actions log: bumped `manifest.json` / `package.json` / `package-lock.json` / `versions.json` to **2.0.102**. Release content: `BUG-COMMENT-TT-ONLY-WRITE-SKIP` — an empty vault with a known positive `remoteCommentCount` no longer skips the Comments GET, so TT-only comments reach the note; AF-6 pilot proof ×2 + control.
- Validation: `npx vitest run` → **1065 passed / 150 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions. Release workflow re-runs tests, version match, ancestor, no-retag.
- Problems: AF-6 live re-proof on `<live-vault>` still **pending**; the gate stays unsigned.
- References: #348, #353, `2026-12-11-af6-reproof.md`, release 2.0.102

### Iteration 2026-12-11 07:55 UTC

- Context: the AF-6 re-proof on 2.0.101 (pilot) still lost a TT-only comment. The #349 probe ran (`write-trace` `reason: "behindComments"`), but the write-side skip dropped the comment before `_apiComments` reached `convertTaskToLine`.
- Target: fix the write-side skip; prove AF-6 on the pilot.
- Actions log: `canSkipAbyssCommentNetwork` no longer reports idle for an empty vault when `remoteCommentCount` is a known positive number (`0` / unknown still skip, so TP-IDLE-ZERO is preserved). New `BUG-COMMENT-TT-ONLY-WRITE-SKIP` unit `bugCommentTtOnlyWriteSkip.test.ts`; tightened cases in `abyssCommentSync.test.ts`. Evidence `docs/pilot/results/STEP8-LIVE-GATE/2026-12-11-af6-reproof.md`: A/B (title + one TT comment) land both on the first Synchronize; C control (title only) gets no comment line.
- Validation: `npx vitest run` → **1065 passed / 150 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions. Pilot bundle sha256 `a06809fc…f5dd`.
- Problems: live re-proof still pending — AF-6 stays unsigned until 2.0.102 runs on `<live-vault>`. 2.0.101 was tagged before this fix was found.
- References: #348, `2026-12-11-af6-reproof.md`, `BUG-COMMENT-TT-ONLY-WRITE-SKIP`

### Iteration 2026-12-11 07:05 UTC

- Context: `abyss-mapping` carries the #348 comment-lag fix (#349), the UX-MODAL-COPY rewrite (#350) and the Step 8 evidence / tag-mapping docs (#351). 2.0.100 does not carry the comment fix, so AF-6 cannot be re-proved on it.
- Target: release **2.0.101** from `abyss-mapping`.
- Actions log: bumped `manifest.json` / `package.json` / `package-lock.json` / `versions.json` to **2.0.101**. Release content: BUG-COMMENT-TT-ONLY-LAG (#348) — probe TickTick comments when a behind task has a known/stale `commentCount`; UX-MODAL-COPY (#350) — plain-language deletion modals, real timeout seconds in the Notice; docs (#351) — Step 8 live-gate evidence, tag-mapping vs `abyssTasksFormat` OFF analysis.
- Validation: `npx vitest run` → **1062 passed / 149 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions. Release workflow re-runs tests, version match, ancestor, no-retag.
- Problems: live gate is **not signed off** — AF-6 must be re-proved on 2.0.101 (title + TickTick comment, one Synchronize); AF-5 B and DEL stay `not run`.
- References: #348, #349, #350, #351, `STEP8-LIVE-GATE/2026-12-11-run.md`, release 2.0.101

### Iteration 2026-12-11 06:40 UTC

- Context: the Step 8 live session ran on `<live-vault>` (2.0.100); the owner also asked to separate tag↔tag mapping from turning `abyssTasksFormat` off.
- Target: record the gate evidence and publish the tag-mapping / OFF analysis.
- Actions log: new `docs/pilot/results/STEP8-LIVE-GATE/` (INDEX + `2026-12-11-run.md`) — AF-1…AF-4, AF-7, AF-8, NOTE-L3b **pass**; AF-5 A **pass**; **AF-6 fail** (#348 → fix #349); AF-5 B and DEL `not run`; gate **not signed off**. New `docs/pilot/TAG-MAPPING-AND-FMT-OFF.md` — `tagMappings` is independent of the format flag; `tagListMappings` is tag→list, not tag↔tag; after R4/R5, OFF keeps symbols and line placement but loses `- >` bodies, API comments, stub suppression and stage-tag hygiene. `ABYSS_FIRST_CASES.md` result log updated.
- Validation: docs-only; claims cross-checked against `tagMapping.ts`, `convertToTask.ts`, `convertToLine.ts`, `listMapping.ts`, `statusListMapping.ts`, `settingsMigration.ts`. No code change.
- Problems: AF-6 stays fail until re-proved on 2.0.101; AF-5 B (tag mode) needs its own test; DEL not run on live (accepted).
- References: `STEP8-LIVE-GATE/2026-12-11-run.md`, `TAG-MAPPING-AND-FMT-OFF.md`, #348, #349, AF-4

### Iteration 2026-12-11 06:15 UTC

- Context: Step 8 live gate, AF-4 — the deletion modal behaved correctly, but the owner could not tell what the buttons do. Lead used internal codenames (`PullStripVault` / `PushDeleteTT` / `DetachMarker`), the destructive button said “Apply once” with no count, and a Russian fragment sat inside English copy.
- Target: plain-language copy for both deletion modals, the Settings glossary and the timeout Notice.
- Actions log: `massDeleteGuard.ts` — title now «Sync discrepancies — confirm deletions», lead has no codenames, destructive label is `Delete in TickTick` (modal renders `Delete N task(s) in TickTick`), Rebind → `Rebind vault lines (TickTick unchanged)`, skip → `Don’t delete anything`; new `guardReasonText` maps guard codes to human text (reports keep the code); new `deletionCountLabel`. `TaskDeletionModal` shows the count, moves `Reason:` into “Technical details”, initializes `result = false`, and the timeout Notice/footer now use `deletionPromptSeconds()` — previously the Notice always claimed 15 s while the timer could run to 180 s. `MassDeleteGuardModal` drops `setCta` on Rebind. `settingsUxCopy.ts` glossary and `TaskDeletionHandler` timeout Notice use the same labels.
- Validation: `npx vitest run` → **1062 passed / 149 files**; `npm run build` OK; `check:cycles` 56; `check:sizes` 0 exceptions.
- Problems: `npm run check` (`tsc --noEmit`) reports **35 pre-existing errors** on this tip (`scan.ts` / `ITask` drift, `TaskDeletionHandler` host types) — same count on `faa9da7` without this diff; CI does not run it. Pilot glance of the new copy **not run** — AF-4 copy stays unverified until the next pilot pass.
- References: `uxModalCopy.test.ts`, `massDeleteGuard.ts`, `TaskDeletionModal.ts`, `MassDeleteGuardModal.ts`, `settingsUxCopy.ts`, AF-4

### Iteration 2026-12-07 08:10 UTC

- Context: Step 8 live gate, AF-6 — a TT-side comment added with a title edit did not arrive on the first Synchronize (arrived later after a vault edit). Filed as **#348**.
- Target: probe comments when a behind task carries a known (possibly stale) `commentCount`.
- Actions log: new `shouldProbeTaskComments` in `src/sync/vault-pull/vaultLineBehind.ts`; probe if `behind && count known`, plus the original mismatch / unknown-with-vault-threads / duplicate-key cases. A behind line with an unknown count is a local edit and still skips the GET (TP-IDLE-ZERO preserved). Unit `bugCommentTtOnlyLag.test.ts` (5 cases).
- Validation: `npx vitest run` → **1057 passed / 148 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions.
- Problems: pilot prove **not run** yet — AF-6 stays fail until a title+comment fixture is re-run on the pilot. Pure comment-only TT edits with no task update may still wait for a sweep (recorded in #348).
- References: #348, `vaultLineBehind.ts`, `bugCommentTtOnlyLag.test.ts`

### Iteration 2026-12-06 15:30 UTC

- Context: Step 8 is the last milestone; the runbook is a table-first document, not a click-by-click guide.
- Target: an owner-operable checklist in Russian — where to click, what to add, what to verify.
- Actions log: new `docs/pilot/STEP8-CLICK-BY-STEP.md` — backup, 2.0.100 install + sha check, settings by tab (Access Control / Sync Control / Task Settings / Task & note format / Maintenance), how to run Synchronize and where to look in TickTick, pilot pre-flight (NOTE-L3b, CTX-D2), the 10 gate rows with exact steps, result file, stop conditions, rollback, sign-off. Also `docs/pilot/STEP8-LIVE-TEST-DETAILED.md` — a dedicated test note (`step8-gate.md`), exact lines with tabs, what is pushed per row, TickTick verification, cleanup. Linked from the runbook and click-by-step headers.
- Validation: docs-only; labels checked against `SettingsTabs.svelte`, `SyncControlSettings`, `ManualSyncOperations`, `GtdSection` and the 2.0.89 CTX-D2 evidence.
- Problems: DEL row kept `not run` unless the owner chooses to Reset live; `Undo last sync` still not soaked (#78).
- References: `STEP8-LIVE-GATE-RUNBOOK.md`, `STEP8-CLICK-BY-STEP.md`, #78

### Iteration 2026-12-06 15:10 UTC

- Context: owner confirmed the last FMT-OFF row.
- Target: record R2 pass and close the lane.
- Actions log: **R2 pass** (owner glance 2026-12-06, 2.0.100): the toggle label is «Abyss Tasks format — turning this off changes how lists and symbols sync» with the four-effect summary. TEST_PLAN/AF/INDEX/56 updated; status tip `1f1ec80`, R1/R2/R3 all pass. The FMT-OFF lane is fully closed; only Step 8 remains.
- Validation: owner observation; no code change. Open issues 9.
- Problems: none.
- References: #201, `56-fmt-off-warn-prove.md`

### Iteration 2026-12-06 14:45 UTC

- Context: owner glance at Settings on the pilot (2.0.100).
- Target: record R3 and close #332.
- Actions log: **R3 pass** — with `abyssTasksFormat` OFF the status → list table is visible, titled «(inactive)», and read-only; back ON it is editable. #332 closed (completed). TEST_PLAN/AF/INDEX/56 updated; status: open issues **9**. **R2 remains pending** (the report described the R3 table; the toggle label + four-effect copy still needs a one-line confirmation). Pilot flag is back ON, no stubs; TickTick body intact (no OFF sync was run).
- Validation: owner observation; no code change. `ticktick_fetch` body intact; pilot `data.json` flag true; no OFF stubs.
- Problems: R2 confirmation only.
- References: #332, #201, `56-fmt-off-warn-prove.md`

### Iteration 2026-12-06 14:15 UTC

- Context: #342 merged (`5f3c0a8`); 2.0.99 could not be used for Step 8 because it predates #334 and R1–R3.
- Target: publish **2.0.100**, align the pilot, and fix the Step 8 pin.
- Actions log: tagged `2.0.100` on `5f3c0a8` (one tag, no retag); release workflow green; GitHub Release is non-prerelease with `main.js`, `manifest.json`, `styles.css`, zip; `main.js` sha256 `70880221…7bf7ca` (byte-identical to the build proved in `55-…`/`56-…`). Pilot plugin aligned to 2.0.100 (manifest + `main.js` from the release asset) and reloaded — reports `2.0.100`. Runbook pin/sha now 2.0.100/`70880221…`; status docs updated (release, pilot build, tip). #201 noted as **closed since 2026-11-12** (it was never open in this window; R1–R6 are child issues).
- Validation: release workflow `completed/success`; assets present; pilot `manifest.version` 2.0.100.
- Problems: R2/R3 remain `blocked-owner` (#332) — the only FMT-OFF item left before Step 8.
- References: #342, release 2.0.100, #201, `STEP8-LIVE-GATE-RUNBOOK.md`

### Iteration 2026-12-05 16:40 UTC

- Context: the tip carries fixes that 2.0.99 (docs-only) does not: the #334 body-accumulate fix (#336) and the R1 modal fix (#341), plus R1+R2 (#330) and R3 (#338). Step 8 must not pin 2.0.99.
- Target: release **2.0.100** from `abyss-mapping`.
- Actions log: bumped `manifest.json` / `package.json` / `package-lock.json` / `versions.json` to **2.0.100**. Release content: #334 region replace + classic-dialect collapse; AF-FMT-OFF-WARN modal (`onClose`) fix; R1 once-per-session OFF confirm; R2 toggle copy; R3 read-only status→list table; R6 docs page; status/evidence updates.
- Validation: `npx vitest run` → **1052 passed / 147 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions. Release workflow re-runs tests, version match, ancestor, no-retag.
- Problems: none. After the tag, update the Step 8 runbook pin/sha and the pilot build row (still hot-swapped `main.js` under a 2.0.99 manifest until BRAT updates).
- References: #330, #336, #338, #339, #341, `55-…`, `56-…`, release 2.0.100

### Iteration 2026-12-05 16:10 UTC

- Context: the flag-OFF pilot session (R1/R2/R3 of #201) on the pilot, with the Abyss config present.
- Target: prove the OFF protections; record honestly; fix what fails.
- Actions log: **R1 failed live** — the confirmation modal called `modal.on('close')`, but Obsidian `Modal` has no `.on`, so every OFF-mode manual Synchronize aborted silently (`n.on is not a function`). Fixed to `modal.onClose` + a settle guard (button resolves before close); re-proven live: modal renders, **Cancel** runs nothing and is not remembered, **Sync anyway** runs, Accept is remembered. **R2/R3 blocked-owner** (Settings is a separate OS window; CLI cannot read it). Session **confirmed S2 live**: the OFF sync cleared the TickTick body of `6ae42373…`; restored from the vault via the plugin API and re-verified. Cleanup: flag ON, six OFF stubs deleted, local Dexie cleared, checkpoint 0, full Synchronize — main task 1 body copy, `abyss-active` ids 168→168, scope ids 28→30 (2 old prove fixtures re-pulled), no stubs. Evidence `UX-OBS-TT-SOAK/56-…` + INDEX row 56; AF/TEST_PLAN rows updated; runbook pin marked pre-release; #291 and #202 closed; labels added (#332/#245/#243/#201/#185).
- Validation: `npx vitest run` → **1052 passed / 147 files**; build OK; `check:cycles` 56; `check:sizes` 0 exceptions. Live: R1 pass; TickTick body restored and stable.
- Problems: **a release is required before Step 8** — 2.0.99 predates #334 and R1–R3; runbook pin updated to “release carrying the fixes”, not 2.0.99. R2/R3 need a 10-second owner glance.
- References: #201, #332, `56-fmt-off-warn-prove.md`, `src/sync/fmtOffWarn.ts`, `afFmtOffWarn.test.ts`

### Iteration 2026-12-05 15:20 UTC

- Context: Decision #1 (`#ticktick` vs Abyss `taskIgnoreQuery`) was the last unanswered Step 8 precondition. Owner chose **A**.
- Target: record A, tick the runbook precondition, and remove the blocker from status.
- Actions log: verified the pilot Abyss config — `taskIgnoreQuery` is already `""`, `inbox.tag` is `#inbox`, so A is in effect and no config edit was needed. `06-decision-ticktick-vs-abyss.md` status → **decided A** with the live-preset requirement; INDEX row 6 updated; runbook §0 Decision #1 checked; PROJECT_STATE/PO_STATUS remove Decision #1 as a blocker. Option B stays a later prod change; C/D rejected.
- Validation: pilot `abyss-tasks/data.json` inspected (`taskIgnoreQuery: ""`, tag inbox). Abyss UI smoke on a TT-origin project **not run** (decision is config-only; pilot already had the value).
- Problems: none. Step 8 now waits only on NOTE-L3b/CTX-D2 pre-flight, live backup and 8.0 credentials.
- References: Decision #1, `06-decision-ticktick-vs-abyss.md`, `STEP8-LIVE-GATE-RUNBOOK.md`

### Iteration 2026-12-05 15:05 UTC

- Context: #338 (R3) and #339 (R6) merged; CI green on `3393bed`. #333 closed; #201 cannot close yet (no release carries R1–R6).
- Target: refresh the status surfaces and record the lane state.
- Actions log: `PROJECT_STATE.md` / `PO_STATUS.md` — tip `3393bed`, suite **1051/147**, open issues **12**, R1+R2 (#330), R3 (#338), R6 (#339) all landed with pilot rows `not run`, #201 gated on a release; #332 kept open only for the flag-OFF pilot row. #333 closed with evidence; #201 got a status comment (not closed).
- Validation: CI green on `3393bed`; local suite 1051/147.
- Problems: none. Remaining before Step 8: one flag-OFF pilot session (R1/R2/R3 rows) and Decision #1.
- References: #330, #332, #333, #338, #339, #201

### Iteration 2026-12-05 14:55 UTC

- Context: R6 of the FMT-OFF matrix (#201 → #333) — the safe sequence for turning `abyssTasksFormat` OFF existed only as a short paragraph in the matrix §4, not as a page a user could follow.
- Target: a «Leaving Abyss mode» page with the move-data-first sequence, what survives OFF after R4/R5, and what does not.
- Actions log: new `docs/pilot/LEAVING-ABYSS-MODE.md` (canonical: effects table S1–S7, safe sequence, pilot/live safety, links to R1–R6) and a short user-facing `docs-src/configuration/leaving-abyss-mode.md` added to the mkdocs nav under Configuration → Leaving Abyss mode. R2's help text already forward-references «Leaving Abyss mode», so no code change.
- Validation: docs-only (no unit/build change). Links resolve to existing files; mkdocs page lives under `docs-src` (the configured `docs_dir`).
- Problems: none. R6 was the last accepted FMT-OFF item; the remaining pre-Step-8 item is Decision #1.
- References: #333, #201, `LEAVING-ABYSS-MODE.md`, `ABYSS-FORMAT-OFF-MATRIX.md`

### Iteration 2026-12-05 14:40 UTC

- Context: R3 of the FMT-OFF matrix (#201 → #332) — the status → list editor was hidden entirely when `abyssTasksFormat` was OFF, because it lived inside the format-only `{#if}` block.
- Target: keep the table discoverable but **read-only** while the flag is OFF with the Abyss config, with an «inactive» badge; editable again when ON.
- Actions log: `settingsUxVisibility.ts` gains `statusListTableInactive` / `statusListTableVisible`, reusing `fmtOffWarnPredicate` so R1 and R3 cannot drift; `NotesSettings.svelte` moves the table outside the format-only block and binds `readonly` / `aria-disabled` plus the inactive label/banner. New `src/test/uxSetStatusOffRo.test.ts` (red → green: predicate, R1-agreement, visibility, source asserts). `TEST_PLAN.md` section + `ABYSS_FIRST_CASES.md` row.
- Validation: `npx vitest run` → **1051 passed / 147 files**; `npm run build` OK; `check:cycles` 56; `check:sizes` 0 exceptions.
- Problems: pilot row **not run** (needs a flag-OFF Settings session). No sync behavior change.
- References: #332, #201, `settingsUxVisibility.ts`, `NotesSettings.svelte`, `uxSetStatusOffRo.test.ts`

### Iteration 2026-12-05 14:05 UTC

- Context: #336 merged (`570eb4b`) and CI green; #334 still required prove-twice on the pilot.
- Target: live-prove the fix ×2 with a causal control, record it, and close #334.
- Actions log: backed up the pilot (`/tmp/opencode/pilot-backup/tts-test-pre-334-20261205.tgz`); hot-swapped the merged `main.js` (`sha256 3768309c…c9689`) and `app:reload`. **Control** on the stale module grew the region **4→5**; the fixed build collapsed **5→1**, and a second full pull stayed **1**. Sibling 3-URL-copy task → 1. Classic block removed. 168 (`abyss-active`) + 28 (scope folders) unique ids conserved; TT body unchanged (`ticktick_fetch`). Evidence `docs/pilot/results/UX-OBS-TT-SOAK/55-note-body-accumulate-prove.md` + INDEX row 55; TEST_PLAN/AF rows → **pass ×2**; PROJECT_STATE/PO_STATUS updated; #334 closed.
- Validation: two full-pull Synchronize runs on the pilot; counts from file inspection. Manifest still `2.0.99` (only `main.js` swapped).
- Problems: the first run reproduced the bug because `disablePlugin`+`enablePlugin` does not re-read `main.js`; only `app:reload` loads it. Recorded, not counted as a pass.
- References: #334, #336, `55-note-body-accumulate-prove.md`

### Iteration 2026-12-04 06:00 UTC

- Context: **#334** — a pilot task's `- >` body had grown to 5 copies (98 lines) plus the legacy classic note dialect, while TickTick stayed at one clean copy. `abyssRegionEnd` stopped at the first whitespace-only line (`'  '`), and `Math.min(indent)` let the classic two-space block define the classification base, demoting the real `- >` lines to `keep`.
- Target: a relink replaces the body region instead of appending; existing duplicates collapse; nested `- [ ]` + `---` bodies are handled.
- Actions log: `abyssRegionEnd` now continues over whitespace-only lines indented deeper than the task (only a line at/above the task indent or a child TT marker ends the region); `classifyChildren(lines, baseIndent?)` treats shallower lines as foreign `keep`; `mergeAbyssBlock` derives the base from the generated block's direct-child indent and drops duplicated classic-dialect lines (`noteDelimiter` + body copies) at a shallower indent. New `src/test/bugNoteBodyAccumulate.test.ts` (red → green: region span, classification, replace-not-append, idempotency, local-edit keep). `TEST_PLAN.md` section + `ABYSS_FIRST_CASES.md` row.
- Validation: `npx vitest run` → **1043 passed / 146 files**; `npm run build` OK; `check:cycles` 56; `check:sizes` 0 exceptions. Real pilot region re-checked read-only (task `6ae42373…`, 97-line region, 4 in-region copies + classic block) → merged output has **1** copy and no classic lines.
- Problems: pilot prove **not run** (needs Reset → Synchronize ×2 on the pilot). The live migration drops the classic-dialect duplicate by design; a local edit in the old classic block is not re-pushed (it was already unreadable to the Abyss parser).
- References: #334, `src/abyssFormat.ts`, `bugNoteBodyAccumulate.test.ts`, `TEST_PLAN.md`

### Iteration 2026-12-04 05:40 UTC

- Context: after #330/#331 merged (tip `d9cc4af`), the status snapshots still named `737a20a` / 11 open issues and treated #291/#202 as closed; three new issues (#332/#333/#334) were recorded nowhere.
- Target: refresh the status surfaces to the real tip and issue set; no engine change.
- Actions log: `PROJECT_STATE.md` — tip `d9cc4af`, CI green on `d9cc4af`/`2e2b873`, suite 1037/145 (local run), open issues 14, R1+R2 recorded `merged-tip` with pilot prove `not run`, #334/#332/#333 added, To-Be-Done items 10–13 (renumbered) with #334 first; corrected the stale "closed" reading of #291/#202 (both still open on GitHub). `PO_STATUS.md` — same snapshot in RU, problem table gains #334/#332/#333, BUG-CREATE-MATCH-UNDEF row corrected to shipped + live ×2 with the issue still open, TBD items 10–13.
- Validation: docs-only. Local `npx vitest run` → **1037 passed / 145 files** on `d9cc4af`; CI green on `d9cc4af` (`test`/`build`/`cycles`/`sizes`). Issue states verified via `gh issue view` on 2026-12-04 (#202/#291 open; #332/#333/#334 open).
- Problems: none new. Open queue unchanged in substance: #334 (data-integrity) → #332 → #333; Decision #1 still blocks Step 8.
- References: #330, #331, #332, #333, #334, #201, #291, #202, `PROJECT_STATE.md`, `PO_STATUS.md`

### Iteration 2026-11-22 06:10 UTC

- Context: owner answers arrived — #202 Tasks-folder copy glance **pass** (Abyss row, 2.0.99), decision sheet **accept all** (R1, R2 bundled, R3, R6); Decision #1 re-explained plainly, answer pending.
- Target: record the two answers; open the accepted implementation queue.
- Actions log: TEST_PLAN #202 rows (abyss pass / classic+save not run with the 30 s note), AF case row, PROJECT_STATE/PO_STATUS problem + TBD rows updated; FMT-OFF sheet gains a Resolution section naming the follow-up case IDs (`AF-FMT-OFF-WARN`, `UX-SET-FMT-OFF-COPY`, `UX-SET-STATUS-OFF-RO`, `LEAVING-ABYSS-MODE`).
- Validation: docs-only; the three code PRs follow (R1+R2 first).
- Problems: none.
- References: #202, #201, `FMT-OFF-R1-R3-DECISIONS.md`

### Iteration 2026-11-22 07:05 UTC

- Context: decision sheet accepted all (R1+R2 bundled, R3, R6) by the owner 2026-11-22; R1/R2 are this PR.
- Target: `AF-FMT-OFF-WARN` (manual Synchronize confirms once per session while flag OFF + Abyss config) + `UX-SET-FMT-OFF-COPY` (toggle label states the danger + four-effect summary).
- Actions log: new `src/sync/fmtOffWarn.ts` (pure predicate on the settings slice; session-once `confirmFmtOffSyncBeforeRun` with injectable ask; Modal Sync anyway / Cancel; Esc = cancel, Cancel not remembered, Accept remembered); wired at the three manual entry points only — palette `tts-sync` + ribbon via `main.synchronizeNow`, Maintenance button via `ManualSyncOperations.handleManualSync`; `scheduledSynchronization` and reactive paths untouched. `NotesSettings.svelte` label + effects block. Failing-first unit `src/test/afFmtOffWarn.test.ts` (14 cases, red before the module existed). AF case rows + TEST_PLAN section in this PR. The R2 copy forward-references the R6 page (`LEAVING-ABYSS-MODE`) shipped in the next PR — R3 and R6 follow on separate branches.
- Validation: `npx vitest run` → **1037 passed / 145 files**; `npm run build` OK; `check:cycles` 56 (no new edge); `check:sizes` 0 exceptions.
- Problems: pilot rows for R1/R2 `not run` (each needs the flag OFF — do them during Step 8 pre-flight or a scratch session; unit + wiring asserts cover the logic). Merge order vs the open docs PR #330: both touch the CHANGELOG head — #330 first, this branch rebased after.
- References: #201, `FMT-OFF-R1-R3-DECISIONS.md`, `afFmtOffWarn.test.ts`, `src/sync/fmtOffWarn.ts`

### Iteration 2026-11-22 05:00 UTC

- Context: audit after #327/#328 merged back-to-back — the GitHub "update branch" conflict resolution on #328 (`0abe8c0`) resolved `CHANGELOG.md` toward the base side and silently dropped #328's own `04:25` iteration entry. Everything else from both merges verified intact (decision sheet, runbook file, #213 rows, #326 ruleset-correction lines, item-9/11 pointers).
- Target: restore append-only history honestly.
- Actions log: re-inserted the `2026-11-22 04:25` block verbatim from `fee3acc` (between 04:05 and 03:40) and recorded this loss-and-restore event itself as the newest iteration. Lesson noted: two open docs PRs both inserting at the CHANGELOG head conflict — the second merge's resolution must be inspected, or the entries should ride one PR.
- Validation: `git show fee3acc:CHANGELOG.md` block compared to the restored text; grep counts now show 04:25 present once.
- Problems: none beyond the above.
- References: #327, #328, `0abe8c0`, `CHANGELOG.md`

### Iteration 2026-11-20 07:12 UTC

- Context: proof tails `25`/`36` (#317), `41` (#318), `42` (#319), `#291` (#320) landed as docs; #243/#244 collapsed (#321). No code change since 2.0.98.
- Target: docs-only release **2.0.99**.
- Actions log: bumped `manifest.json` / `package.json` / `package-lock.json` / `versions.json` to **2.0.99**; status snapshots record the live re-proves (41 / 42 / #291 ×2 pass on 2.0.98; 25 / 36 pass) and the issue collapse.
- Validation: docs-only; suite unchanged at 1023 / 144. Live release steps: owner merges this bump, tag `2.0.99` on the merged `abyss-mapping` tip, push; the release workflow gates (tests, version match, ancestor, no-retag) publish the GitHub Release.
- Problems: #306 still unit-only (needs a scheme-created project note with a default project); R1–R3 of #201 pending owner pick.
- References: #317, #318, #319, #320, #321, #243, #244, release 2.0.99

### Iteration 2026-11-22 04:05 UTC

- Context: R4/R5 (engine) shipped and live-proven; R1–R3 (+R6) were the last open items of #201, each needing an owner pick with no concrete sheet to pick on.
- Target: one-page decision sheet per option so the owner answers accept/reject per row, nothing else.
- Actions log: added `docs/pilot/FMT-OFF-R1-R3-DECISIONS.md` — R1 confirm-once warning on manual Synchronize while flag OFF + Abyss config (case `AF-FMT-OFF-WARN`, S); R2 toggle rename + effects copy (case `UX-SET-FMT-OFF-COPY`, S, bundle with R1); R3 status→list table read-only + «inactive» while OFF, reusing the shipped `GTD_TAG_LIST_INACTIVE_*` pattern (case `UX-SET-STATUS-OFF-RO`, S–M); R6 «Leaving Abyss mode» docs page (S). Recommendation: accept all four; each accepted row becomes its own issue + DEV_FLOW case-before-code PR. Status tables point to the sheet.
- Validation: docs-only; grounding re-read from the matrix §5–§7 and current Settings surfaces (`NotesSettings.svelte` label, `GtdSection.svelte` table, `settingsUxVisibility.ts` banner helpers).
- Problems: none.
- References: #201, `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`, `docs/pilot/FMT-OFF-R1-R3-DECISIONS.md`

### Iteration 2026-11-22 04:25 UTC

- Context: the remaining pre-Step-8 items were scattered across `PROJECT_STATE.md` To Be Done, `ABYSS_FIRST_PLAN.md` Step 8, and pilot notes; nothing could be executed as one sitting.
- Target: #213 pilot row honestly recorded + one owner-executable Step 8 runbook.
- Actions log: GTD-ARRAY-KEYS pilot rows in `TEST_PLAN.md` / `ABYSS_FIRST_CASES.md` → **soak pass 2026-11-22** — all four GTD arrays (`statusListMappings`, `syncedLists`, `syncScopeFolders`, `tagListMappings`) hash-identical to the pre-experiment backup after ~10 plugin reloads and two manual data.json restore cycles during the #306/#54 experiments; the contrived early-save race remains unit-only and is labeled as such. New `docs/pilot/STEP8-LIVE-GATE-RUNBOOK.md`: Preconditions (open: #202 glance, Decision #1 — pilot `taskIgnoreQuery` currently `null`, NOTE-L3b/CTX-D2 pre-flight, live backup, 8.0 credentials), install-byte-check, pilot pre-flight, the AF-1…AF-8 + DEL + NOTE-L3b live table, stop conditions, rollback (backup-first because #78 redo-soak is not done on live), sign-off rows. `PROJECT_STATE.md` / `PO_STATUS.md` item 11 point to the runbook.
- Validation: docs-only; array hashes computed from the backup and live data.json (`ea73713c`/`582d6fca`/`4887d5b5`/`3f34f6b7` both sides).
- Problems: none new. Gate stays CLOSED — this document does not open it.
- References: #213, #78, `STEP8-LIVE-GATE-RUNBOOK.md`, `TEST_PLAN.md`

### Iteration 2026-11-22 03:40 UTC

- Context: #325 merged under the new gate; the ruleset as first applied (required context `CI / test`) deadlocked PRs — that string matches a push-event status context `ci.yml` never reports for feature branches (PR-only `pull_request` runs). Suffix variants also did not match.
- Target: record the corrected required-check config in the status docs.
- Actions log: ruleset 27795106 PUT → required `context: "test"`, `integration_id: 15368` (Actions check-run name matching); #325 flipped `blocked → clean` and merged (live proof: pending required check disabled merge, green check enabled it). Follow-up comment posted on #172 warning the issue's JSON must not be re-applied verbatim.
- Validation: `GET /rulesets/27795106` shows the new context, conditions and enforcement intact; `pulls/325 mergeable_state: clean` observed. Docs-only branch; engine untouched.
- References: #172, #325, ruleset 27795106

### Iteration 2026-11-21 14:30 UTC

- Context: after #324 merged, the owner-gated queue was #172 (required CI), #139 (evidence never committed), and stale status rows from the merged proof tails.
- Target: land the merge-safety gate, close #139 honestly, and refresh `PROJECT_STATE.md` / `PO_STATUS.md` to the real state (11 open issues, pilot 2.0.99, all proof tails done).
- Actions log: applied ruleset `abyss-mapping required CI` (id 27795106, active, strict, context `CI / test`, integration 15368 — the exact JSON from #172) and closed #172; reconstructed the never-committed `ABYSS-NEST-GTD/137b-…` evidence file verbatim from the #139 issue body (no new observations), added the INDEX row, closed #139; status docs updated (tip `737a20a`, open issues 11, pilot build 2.0.99 manifest with identical `main.js`, `BUG-RESET-CACHE-DELETE` / `UX-NOTICE` rows → resolved per #317, To-Be-Done items 3 and 8 done).
- Validation: ruleset verified via `GET /rulesets/27795106`; legacy `/branches/.../protection` 404 is expected (rulesets don't populate it). Docs-only branch; engine untouched.
- Problems: none new. Step 8 now waits only on Decision #1 (`taskIgnoreQuery`).
- References: #172, #139, ruleset 27795106, `ABYSS-NEST-GTD/137b-…`, `PROJECT_STATE.md`, `PO_STATUS.md`

### Iteration 2026-11-21 13:00 UTC

- Context: #306 (`AF-FMT-OFF-LIST-MOVE`) shipped unit-only after the 2026-11-14 scratch attempt was inconclusive — flat list stubs have no `defaultProjectId`, so `isProjectIdChanged` → `handleTickTickStructureMove` was unreachable and the negative control could not fire.
- Target: reach the structure-move path on the pilot with a real default-project fixture and prove the gate ×2 with a causal control (owner chose the pilot + backup path).
- Actions log: backup `/tmp/opencode/pilot-backup/tts-test-pre-306-20261120.tgz`; two cycles — fixture note (`30 Tasks/PROVE-306{,C}.md`) + palette **set default project for file** (real `SetDefaultProjectForFileModal`), `abyssTasksFormat` OFF, TT-side move WIP → nextAction via the plugin session `projectMove`. Run 1 (shipped gate): line stays, marker intact, char tracks the list. Control (local build `dc8f8a9f…` forcing `abyssLineInPlace → false`, source reverted after build): line relocates — reachability proven. Run 2 (fresh fixture): line stays despite OFF-mode stub recreation. Cleanup: probe tasks deleted in TT, probe notes + stub files deleted, `Reset local sync cache` → Synchronize ×1; verification: every backup `ticktick_id` still present, `10 Projects/` + `30 Tasks/` byte-identical to backup, no modal, abyss-active re-link +16 orphan rows (legitimate re-pull; owner's own TT edits from today included).
- Validation: evidence `UX-OBS-TT-SOAK/54-fmt-off-list-move-prove.md`; `TEST_PLAN.md` #306 section extended; `ABYSS_FIRST_CASES.md` AF row; `PROJECT_STATE.md` / `PO_STATUS.md` → closed; issue #306 commented + closed. Docs-only branch; engine untouched (`npx vitest run` unchanged at 1023 / 144 from tip).
- Problems: second gated move after the control churn detached the already-relocated line (`%%tt-detached%%`, text kept) — recorded as an OFF-mode observation, not part of the prove pair.
- References: #306, #305, #201, `src/syncScope.ts`, `54-fmt-off-list-move-prove.md`

### Iteration 2026-11-14 02:30 UTC

- Context: #299 was closed on 2.0.98, and the two remaining `abyssTasksFormat` OFF fixes (#305, #306) still had no live prove. Reading-only validation is exactly what made 2.0.97 wrong, so both were taken live.
- Target: prove or disprove AF-FMT-OFF-SYMBOL-LOSS (#305) and AF-FMT-OFF-LIST-MOVE (#306) without touching the pilot or live vault.
- Actions log: built an isolated scratch vault (`~/obsidian/TTS-fmt-off-prove`), opened in a **separate Obsidian instance** (`--user-data-dir=/tmp/opencode/obsidian-prove`) and driven through the DevTools protocol; published 2.0.98 build, `abyssTasksFormat: false`, `projectSchemeEnabled: true`, `syncScopeFolders: ["30 Tasks/"]`, `syncedLists: [WIP, nextAction]`. Two probe tasks created in TickTick, pulled, then moved between lists. Cleanup: probe tasks deleted, scratch vault + profile removed, temporary control build reverted (`dist/main.js` back to `a3113a4b…`).
- Validation: **#305 live pass ×2** — WIP → `[/]`, nextAction → `[!]` with the flag OFF, and chars followed the list after cross-list moves. **#306 inconclusive** — lines did not relocate, but a control build with `abyssLineInPlace` forced to `false` behaved identically, because `isProjectIdChanged` needs `filepathHasDefaultProjectID` and flat list stubs have none. #305 closed; #306 left open as unit-only. Rows in `TEST_PLAN.md`; no engine change, suite unchanged at 1023 / 144.
- Problems: #306 needs a different fixture (scheme-created project note with a default project), not a flag flip. One non-reproducible cosmetic artifact: on the very first sync the `== Added by TickTickSync …` header joined the first task line in `TTS-nextAction.md`; re-pulling produced the correct shape.
- To Be Done: owner proof tails (`UX-OBS-TT-SOAK/50-…`) still gate Step 8; R1–R3 of #201 pending owner pick.
- References: #305, #306, #201, PR #315, `TEST_PLAN.md`, `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`

### Iteration 2026-11-13 09:45 UTC

- Context: #313 merged (`6a91fdf`) and the owner authorized the tag. This records the 2.0.98 release itself.
- Target: publish **2.0.98** from the merged tip and verify the artifact.
- Actions log: created tag `2.0.98` on `6a91fdf` and pushed it; the **Release Obsidian plugin** workflow passed (its `test` job = cycles / sizes / npm test / build, plus the ancestor, version-match and no-existing-release gates); GitHub Release published non-prerelease with `main.js`, `manifest.json`, `styles.css`, `tickticksync-abyss.zip`. Issue #299 commented with the release evidence and **closed**. Status snapshots moved to 2.0.98 / tip `6a91fdf` / 16 open issues / 0 open PRs.
- Validation: `sha256(main.js)` is **`a3113a4b…88e347`** for all three of: the published release asset, a local build from `6a91fdf`, and the pilot vault plugin. So the released bytes are exactly the bytes that passed the #299 live prove ×2. CI on `6a91fdf` green (1023 tests / 144 files).
- Problems: none in the release path. #305 / #306 live proves still not run (`abyssTasksFormat` OFF is lossy; do it on a vault copy). PR #312 was closed as superseded by #313.
- To Be Done: optionally prove #305 / #306 on a vault copy; R1–R3 of #201 still pending owner pick.
- References: release 2.0.98, #313, #299, tag `2.0.98`, `PROJECT_STATE.md`, `PO_STATUS.md`

### Iteration 2026-11-13 16:40 UTC

- Context: **2.0.97 shipped #299 inert.** The live prove on the pilot vault (task tagged `note/don-253` created in TickTick Inbox → **Synchronize**) put the line in `00 Inbox/abyss-active.md:827`; `DON-253.md` was never written (journal `tt->obs` / `line` / `create` / `file: 00 Inbox/abyss-active.md`). Evidence posted on [#299](https://github.com/semyon-alekseev-noveo/tt-sync/issues/299#issuecomment-6849115372).
- Target: working #299 fix + **release 2.0.98**.
- Root causes: (1) `FileMetadataService.getFilepathForNoteTag` compared the tag slug (`don-253`) against a `db.files` basename that still carried `.md` (`don-253.md`) → always `undefined`; (2) the context-tag routing from #308 was wired only into the orphan-Add **modal** (`checkDatabase.ts`), never the normal pull path (`VaultSyncCoordinator.determineTargetFile` → `fileForNewTickTickTask`), which went straight to the capture file.
- Actions log: both lookup sides now go through `slugForContextTag()`; `fileForNewTickTickTask` gained an optional `contextNoteFile` (ahead of the capture and list file); `determineTargetFile` resolves the task's `note/` · `proj/` tag via `NOTE_CTX_PREFIX` / `PROJ_CTX_PREFIX` before falling back. New regression `src/test/bugTagfilterInbox.test.ts` (4 lookup tests + 3 precedence tests) red → green. Bumped `manifest.json` / `package.json` / `package-lock.json` / `versions.json` to **2.0.98**; `TEST_PLAN.md` #299 section rewritten with the fail/pass rows; status snapshots corrected.
- Validation: `npx vitest run` → **1023 passed / 144 files**; `npm run build` OK; `check:cycles` OK (56); `check:sizes` OK (0 exceptions). **Live prove ×2 on the 2.0.98 pilot build:** `PROVE-299-C` → `DON-253.md:98`, `PROVE-299-D` → `DON-253.md:99`; `abyss-active.md` stayed 76 160 B. All probe tasks deleted and the vault restored byte-exact (`DON-253.md` 4 186 B, `abyss-active.md` identical to the pre-prove backup).
- Problems: #305 / #306 live proves still **not run** (need `abyssTasksFormat` OFF, a lossy mode — best on a vault copy). The TickTick MCP needed a config fix (`mcp.ticktick`, not `mcp.servers.ticktick`) before `opencode mcp list` reported it connected; the live proves here used the plugin's stored session token + `x-device` against `api.ticktick.com`.
- To Be Done: Owner merges the fix branch; tag `2.0.98` on the merged tip and verify the release workflow; then #299 can honestly go `shipped`.
- References: #299, #308, #312, #305, #306, `src/repositories/FileMetadataService.ts`, `src/syncScope.ts`, `src/services/VaultSyncCoordinator.ts`, `src/test/bugTagfilterInbox.test.ts`, `TEST_PLAN.md`

### Iteration 2026-11-13 05:26 UTC

- Context: **2.0.97** was released (PR #311 merged at `1421e17`, tag pushed, GitHub Release published) and the pilot vault was updated to that build, but the status docs still described the release as "prepared, pending owner merge + tag".
- Target: A docs-only correction so `PROJECT_STATE.md` / `PO_STATUS.md` match what actually shipped. No behavior change.
- Actions log: status snapshots now record **2.0.97 released 2026-11-13**, branch tip `1421e17`, open PRs 0, pilot build 2.0.97; #299 / #305 / #306 / #213 / #202 / #300 flipped from `merged-tip` to `shipped` (still open for live prove ×2 where applicable); local `abyss-mapping` fast-forwarded to `1421e17`.
- Validation: vault `main.js` sha256 `c5bffeee…35089` is byte-identical to the `2.0.97` release asset; `manifest.json` in the vault reads 2.0.97. Docs-only change — no test run needed, suite unchanged at 1016 / 143.
- Problems: Live pilot prove for #299 / #305 / #306 still **not run** — the pilot vault has `syncEnabled: false`, and #305/#306 need `abyssTasksFormat` OFF, which is a lossy mode (see `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`).
- To Be Done: Owner runs the live proves on a vault copy (Sync on for #299; OFF-format scratch note for #305/#306), then the issues can close.
- References: #299, #305, #306, #201, #202, #213, #300, #311, release 2.0.97

### Iteration 2026-11-13 04:47 UTC

- Context: Owner asked to refresh the merged items and status docs, then cut a full release. Three fixes merged on 2026-11-12 (#308/#309/#310) but their issues and the snapshot tables were stale.
- Target: Release **2.0.97** from `abyss-mapping` @ `5190686`; refresh `PROJECT_STATE.md` / `PO_STATUS.md`; mark #299/#305/#306 `merged-tip` (kept open for live prove ×2). No behavior change in this PR.
- Actions log: updated the status snapshots (tip `5190686`, CI green, 1016 tests / 143 files, 17 open issues); marked #299/#305/#306 `merged-tip` with merge SHAs; bumped `manifest.json` / `package.json` / `versions.json` to 2.0.97; added this CHANGELOG entry. Issues #299/#305/#306 commented on GitHub, kept open.
- Validation: `npx vitest run` → **1016 passed / 143 files**; `npm run build` OK; `check:cycles` OK (56); `check:sizes` OK (0 exceptions).
- Problems: Live pilot prove for #299/#305/#306 still **not run**; pilot vault still on 2.0.96 (deploy pending); R1–R3 of #201 pending owner pick.
- To Be Done: Owner merges this PR; tag `2.0.97` on the merged tip and push; then live prove ×2 on the pilot vault.
- References: #299, #305, #306, #201, #300, `PROJECT_STATE.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-11-12 17:10 UTC

- Context: Owner moved down the OFF-matrix queue: #305 (R4) fixed and PR #309 open; next R5 — #306.
- Target: `AF-FMT-OFF-LIST-MOVE` [#306](https://github.com/semyon-alekseev-noveo/tt-sync/issues/306) — gate the structure-move path on the Abyss config being active, so OFF never relocates vault task lines.
- Actions log: new pure helper `abyssLineInPlace` in `src/syncScope.ts` (hub mode / flag / scheme+push scope); `persistTasksToFile` now derives `keepLineInPlace` from it. Unit `AF-FMT-OFF-LIST-MOVE` red → green (`src/test/bugFmtOffListMove.test.ts`); full gate green.
- Validation: `npx vitest run` (1013 tests / 143 files) + `npm run build` pass; `check:cycles` OK (56), `check:sizes` OK.
- Problems: Live pilot prove for the structure-move gate still **not run** (owner merge first); OFF-body-detach / OFF-no-stubs cases remain (#201 R5 follow-ups / owner).
- To Be Done: Open PR into `abyss-mapping` with TEST_PLAN / AF / status docs; owner merge; live re-prove on pilot; no release unless asked.
- References: #306, #201, #305, `src/syncScope.ts`, `src/sync/vault-pull/persistTasksToFile.ts`, `src/test/bugFmtOffListMove.test.ts`, `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`

### Iteration 2026-11-12 16:40 UTC

- Context: Owner chose the fix for #299 after the MCP live read confirmed scenario A (task `6aee9c60ec5e9b3831175146` created in the tag-filtered view kept the `note/don-253` tag; `parentId` null; project inbox).
- Target: `BUG-TT-TAGFILTER-INBOX` [#299](https://github.com/semyon-alekseev-noveo/tt-sync/issues/299) — pull routing by TickTick context tag; docs + PR; no release.
- Actions log: `contextTagSlug` (slug extraction for `note/` / `proj/`) in `src/contextTags.ts`; re-export from `src/sync/vaultImportEligibility.ts`; `resolveOrphanAddFilepath` accepts `contextNoteFile` (precedence filepath → parentNote → context → project-mapped → … → Abyss capture → abyss-active); orphan Add in `checkDatabase.ts` resolves the context note via `FileMetadataService.getFilepathForNoteTag`. Unit `BUG-TT-TAGFILTER-INBOX` red → green; full suite + build + cycles + sizes green.
- Validation: `npx vitest run` (1008 tests / 141 files) + `npm run build` pass; `check:cycles` OK (56), `check:sizes` OK.
- Problems: Live pilot prove for the new routing still **not run** (owner merge first); ambiguous slug / no-tag fallbacks unit-covered.
- To Be Done: Open PR into `abyss-mapping` with TEST_PLAN / AF / status docs; owner merge; live re-prove on pilot; no release unless asked.
- References: #299, `src/contextTags.ts`, `src/sync/vaultImportEligibility.ts`, `src/services/checkDatabase.ts`, `src/repositories/FileMetadataService.ts`, `src/test/vaultImportEligibility.test.ts`, `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`

### Iteration 2026-11-06 15:06 UTC

- Context: Owner merged #296; deploy tip and re-prove #295 Sync-off reactive create/update on pilot.
- Target: Fast-forward, build/deploy merged tip; prove two fixtures; record honest evidence and docs PR; no release.
- Actions log: FF @`76cf71c`; 997 tests + build; deployed bundle; first hot-swap fail; full vault reload; unmarked-line and marked-tag-edit silence; fixed-runtime reload check; docs update.
- Validation: Initialized tip **pass ×2**: no TT create for DON-253 unmarked line; no TT tag/etag/mtime change for `6aedaecd…`; no new `edit-` journal; fixed-runtime reload also silent.
- Problems: First `plugin:reload` from pre-fix runtime allowed stale-handler create `6aedeaa7…` (deleted) — `mitigated` for fully initialized runtime; arbitrary unload/reload interleavings untested.
- To Be Done: Comment/close #295 with both proofs and initial-fail caveat; docs PR into abyss-mapping; owner merge; #291 separate/not run; no release.
- References: #295, #296, `docs/pilot/results/UX-OBS-TT-SOAK/52-sync-off-reactive-create.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-11-06 10:51 UTC

- Context: Owner Sync off on pilot but DON-253 line pushed to TT (toasts create/update tags).
- Target: `BUG-SYNC-OFF-REACTIVE-CREATE` (#295) — seal reactive create/update when `syncEnabled` false; docs + PR; no release.
- Actions log: Journal/`get_task_by_id` prove create then tag update via `edit-`; detector `mayPushTickTickReactively`; disk reconcile; external kill-switch adopt; AF/TEST_PLAN/`52-…`.
- Validation: `npx vitest run` (997) + `npm run build` pass; live tip re-prove **not run**.
- Problems: Sync off leak after #288 owner pass — status `open` until prove ×2.
- To Be Done: Merge PR; tip deploy; prove ×2 Sync off silence + Synchronize-while-off; no release unless asked.
- References: #295, `bugSyncOffReactiveCreate.test.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/52-sync-off-reactive-create.md`, `CHANGELOG.md`

### Iteration 2026-11-06 10:51 UTC

- Context: Owner Sync off on pilot but DON-253 line still hit TickTick (toasts create/update tags).
- Target: Classify create vs update; seal `BUG-SYNC-OFF-REACTIVE-CREATE` (#295); PR into abyss-mapping; no release.
- Actions log: Read screenshot; MCP task + journal `edit-` create/update; `syncEnabled=false` on disk; detector `mayPushTickTickReactively` + `reconcileSyncEnabledFromDisk`; external settings immediate kill-switch; AF/TEST_PLAN/`52-…`.
- Validation: `npx vitest run` (997) + `npm run build` (this PR); live tip re-prove **not run**.
- Problems: Memory/disk lag + ungated detector paths under Sync off — status `mitigated` (unit); live ×2 still required — status `open`.
- To Be Done: Merge; tip; prove ×2 Sync off silence + Synchronize-while-off; no release unless asked.
- References: #295, `bugSyncOffReactiveCreate.test.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/52-sync-off-reactive-create.md`, `CHANGELOG.md`

### Iteration 2026-11-06 06:57 UTC

- Context: Owner merged #293; tip prove for DON-253 ghost detach ×2.
- Target: Deploy tip; live prove ×2 ghost detach; update `51`/INDEX/AF/TEST_PLAN; comment #290/#291; docs PR; no release.
- Actions log: FF `abyss-mapping` @`a1946a6`; build+deploy pilot; `plugin:reload`; Synchronize prove1 DON-253; plant+sync prove2 Законспектировать…; docs update.
- Validation: Deploy `main.js` has `BUG-GHOST-MARKER` / vault-only detach; prove1 nine ghosts → `%%tt-detached%%`, keep `6aec9007…`; prove2 planted 404 → detach; journal no invent TT.
- Problems: Create `.match` live prove skipped this session — status `open` (#291).
- To Be Done: Close #290 after docs PR; owner optional create Notice prove for #291; no release unless asked.
- References: #290, #291, #293, `docs/pilot/results/UX-OBS-TT-SOAK/51-don253-reset-ghost-match.md`, `CHANGELOG.md`

### Iteration 2026-11-05 14:49 UTC

- Context: Owner Reset→Sync item 2 — DON-253 ghost markers after Dexie wipe + open-note create dual Notice (`.match`).
- Target: `BUG-GHOST-MARKER-AFTER-RESET` (#290) detach vault-only TT-gone; `BUG-CREATE-MATCH-UNDEF` (#291) no false Failed after create; AF/TEST_PLAN; PR into abyss-mapping; no release.
- Actions log: Failing units; scan detach on Dexie miss + TT null; editor-path `fileMap.replaceLines`; abyssRegionEnd/indentWidth guards; post-create Notice wording; docs `51-…`.
- Validation: `npx vitest run` + `npm run build` (this PR); live prove **not run**.
- Problems: Live ×2 still required before issue close — status `open`.
- To Be Done: Merge; tip; prove ×2 detach + create; owner strip leftover DON-253 ghosts if needed; no release unless asked.
- References: #290, #291, `bugGhostMarkerAfterReset.test.ts`, `bugCreateMatchUndef.test.ts`, `CHANGELOG.md`

### Iteration 2026-11-05 14:05 UTC

- Context: Owner needs live checklist for Reset + NOTICE tails; analyst re-check Decision #1; Sync off already verified live OK.
- Target: Owner RU checklist (`50`); Decision #1 relevance park; record #287 owner pass in `49` / INDEX / TEST_PLAN; small docs PR; no release.
- Actions log: Wrote `50-owner-live-tails-checklist.md` from `24`/`25`/`36`/TEST_PLAN; re-read tip stamp + ignore; updated `06` Relevance; marked `49` owner pass.
- Validation: Docs-only; tip still stamps note `#ticktick` (`projectScheme` / `stampSourceTags`); Reset path still Maintenance Danger zone.
- Problems: Decision #1 not tip-mitigated — status `parked` (config A before Step 8). Re-enable Sync off path not separately logged — status `mitigated`.
- To Be Done: Owner runs checklist `50` (Reset×2 + NOTICE); close #287 after merge; no release unless asked.
- References: `50-…`, `06-…`, `49-…`, #287, `CHANGELOG.md`

### Iteration 2026-11-05 12:58 UTC

- Context: Owner pain — interval 0 still leaves open-note / plugin-load sync; wants a real Sync off (#287).
- Target: `UX-SET-SYNC-MASTER-OFF` — `syncEnabled` kill switch; automatic/reactive gated; Synchronize stays; docs + PR into abyss-mapping; no release.
- Actions log: Issue #287; AF + unit; gate startup/scheduled/open-note/modify/checkbox/line-settled; Sync Control toggle + interval copy; TEST_PLAN + pilot stub 49.
- Validation: `npx vitest run` + `npm run build` (this PR); live prove **not run**.
- Problems: Interval 0 ≠ sync off was undocumented for owners — status `mitigated` (copy + toggle).
- To Be Done: Merge PR; tip; pilot prove (off silence + Synchronize still works); no release unless asked.
- References: #287, `UX-SET-SYNC-MASTER-OFF`, `UX-OBS-TT-SOAK/49-ux-set-sync-master-off.md`, `CHANGELOG.md`

### Iteration 2026-11-05 02:20 UTC

- Context: Owner «fix that» after #285 tip — recover dirty dishwasher / workplace hierarchy on pilot.
- Target: TT reparent orphans; vault parent ids + park spurious project notes; Synchronize without Apply once; prove ×2; docs; no release.
- Actions log: MCP `batch_update_tasks` parentId (7+3); park ten notes under `zz-parked-listroot-promote-20261105/`; fix parent `ticktick_id`; sync; delete ten same-title dups from first unmarked sync; rebind original ids; sync prove ×2; docs 48/INDEX/47.
- Validation: TT `childIds` correct; AZ markers = original ids; `projectScheme.parents` has both parents not children; no new note/* promote.
- Problems: First sync created same-title TT dups under parents — status `resolved` (MCP delete + rebind).
- To Be Done: Merge docs PR #286 (+ recovery); optional owner delete parked folder; no release unless asked.
- References: #284, `UX-OBS-TT-SOAK/48-dishwasher-workplace-hierarchy-recovery.md`, `CHANGELOG.md`

### Iteration 2026-11-05 01:57 UTC

- Context: Owner merged #285 (`BUG-LISTROOT-NOTE-PROMOTE`) into abyss-mapping; tip prove required before issue close.
- Target: Tip install 2.0.96; live prove ×2 on clean note/* fixtures; record evidence; no release.
- Actions log: ff-only pull tip `358690e`; build+deploy+reload; MCP clean fixtures A/B; Synchronize ×2; docs 47/INDEX/TEST_PLAN/AF/PROJECT_STATE; comment #284.
- Validation: unit `BUG-LISTROOT-NOTE-PROMOTE` **pass**; eval plugin **2.0.96**; live **pass** ×2 (no MOCs; ids not in `parents`); PKM smoke kept.
- Problems: Dirty dishwasher/workplace wrongly promoted notes remain — status `open` (owner recovery only).
- To Be Done: Owner cleanup of dishwasher/workplace vault twins; close #284 when ready; no release unless asked.
- References: #284, #285, `UX-OBS-TT-SOAK/47-listroot-note-promote.md`, `CHANGELOG.md`

### Iteration 2026-11-05 01:35 UTC

- Context: Owner «go» after dishwasher/workplace hierarchy collapse — former subtasks became `#system/project` notes.
- Target: Prevent `createNote` for Projects list-roots with `note/*` and no `project` tag (`BUG-LISTROOT-NOTE-PROMOTE`); no Deduplicate UI / no mass wipe.
- Actions log: Gate in `isSchemeParentTask` via `isNoteContextWithoutProjectTag`; AF + unit + TEST_PLAN; pilot stub `47-…`; GitHub issue + PR into abyss-mapping.
- Validation: `npx vitest run` + `npm run build` (this PR); live prove ×2 **not run**.
- Problems: Existing wrongly promoted pilot notes remain until owner recovery — status `open` (prevention only).
- To Be Done: Merge PR; tip; live prove ×2 on clean fixtures; owner cleans dishwasher/workplace vault twins.
- References: `BUG-LISTROOT-NOTE-PROMOTE`, `UX-OBS-TT-SOAK/47-listroot-note-promote.md`, `CHANGELOG.md`

### Iteration 2026-11-04 14:03 UTC

- Context: Owner «сам проверь 32» — Settings UX smoke on tip after #282.
- Target: Walk checklist 32 on Thinkpad-tts-test without dangerous actions; record honest ☑/✗; leave #189 open for owner accept.
- Actions log: Built/deployed tip `5be067d` → pilot 2.0.96 + reload; Obsidian SettingPage scrape (Maintenance / Sync Control folds / Notes / Access); filled `32-…`, INDEX, `33-…`, PROJECT_STATE.
- Validation: A1–A6, B1–B10, C1 live UI ☑; C2 banner live + `UX-SET-PW-CONFIRM` unit ☑ (live modal not automated via eval); no Sync/Purge/Reset/Apply once.
- Problems: C2 live dialog path blocked by Svelte bind under CLI eval — status `mitigated` (banner+unit).
- To Be Done: Owner glance/accept → close epic #189; optional C2 Cancel once by hand.
- References: `32-settings-ux-smoke-checklist.md`, #189, #205, `CHANGELOG.md`

### Iteration 2026-11-04 13:25 UTC

- Context: Owner «close» for Deduplicate #276 after prevention tip + orphan cleanup — no Sync discrepancies Deduplicate UI (prevention first / unnecessary костыль).
- Target: Close #276 won't-fix; tip docs catalog matches cancelled AF status; docs PR into abyss-mapping; no code / no release.
- Actions log: Closed #276 not planned with prevention-first comment; marked `UX-SYNC-TT-DEDUPE*` / catalog cancelled in AF, INDEX, PROJECT_STATE, TEST_PLAN, `43`/`44`/`45`; local dedupe stash noted ignore.
- Validation: Issue state closed; docs cross-check vs #279+#280+#281 tip + `45` cleanup evidence.
- Problems: No open Deduplicate work — status `resolved` (won't-fix).
- To Be Done: Merge this docs PR; leave `stash@{0}` feat dedupe HOLD unless owner asks drop.
- References: #276, `43-conflict-resolution-tt-dedupe.md`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`

### Iteration 2026-11-04 12:13 UTC

- Context: Owner «убери / ок / гоу» — delete PKM journaling TT orphans; #276 Deduplicate deferred; audit remaining createTask paths for same invariant as #279/#280.
- Target: Live TT cleanup under vault keepers; fail-closed residual create bypasses (ProjectScheme createParent + SyncMan landmine); no Deduplicate UI / no release.
- Actions log: MCP deleted non-keeper same-title siblings; `decideCreateOrReattachParent` + SyncMan createTask removed; AF `BUG-TT-CREATE-PATH-BYPASS`; units; `45-create-path-audit.md`; TEST_PLAN.
- Validation: `npx vitest run` + `npm run build` (this PR); MCP verify deleted ids 404 / keepers live.
- Problems: Pilot prove for ProjectScheme reattach still `open`; #276 safety net still deferred — status `mitigated`.
- To Be Done: Merge PR; tip optional; prove ProjectScheme reattach ×2 when convenient; keep #276 parked.
- References: `45-create-path-audit.md`, `BUG-TT-CREATE-PATH-BYPASS`, #276, #279, #280, `CHANGELOG.md`

### Iteration 2026-11-04 09:52 UTC

- Context: Owner «сам проверь» prove ×2 on tip@`8528baa` / 2.0.96; first strip→flush created `6aeafcb0…` (inbox parent bypassed peer filter).
- Target: File-scoped same-title orphan fallback so wrong `wantParentKey` cannot invent another TT; live prove ×2 pass.
- Actions log: Tip prove fail recorded; `decideSameTitleCreate` title-orphan fallback; regression units; deploy tip; prove механикой + интеграцией via `checkFileForNewTasks`+sync; docs `44-…` / AF / TEST_PLAN.
- Validation: `npx vitest run src/test/bugTtDupCreateOnStripSync.test.ts` 10 pass; `npm run build`; live journal no `task`/`create` on prove1/2; MCP before ids unchanged as set.
- Problems: tip@`8528baa` hole `resolved` this iteration; TT-only extras still need #276 Deduplicate — status `mitigated`.
- To Be Done: Merge fix PR into abyss-mapping; keep #276 for cleanup; no release unless owner asks.
- References: `44-tt-dup-create-prevention.md`, `BUG-TT-DUP-CREATE-ON-STRIP-SYNC`, #279, #276, `CHANGELOG.md`

### Iteration 2026-11-04 09:14 UTC

- Context: Owner asked why same-title TT duplicates appeared under PKM journaling — fix **creation**, not only post-hoc Deduplicate (#276).
- Target: Fail-closed `addNewTask` so strip+Sync / multi-orphan history cannot invent another TT id; separate PR from dedupe.
- Actions log: Journal timeline (`44-…`); guard `sameTitleCreateGuard` + `resolveSameTitleCreate`; AF `BUG-TT-DUP-CREATE-ON-STRIP-SYNC`; unit + TEST_PLAN.
- Validation: `npx vitest run` + `npm run build` (this PR).
- Problems: Live prove ×2 still `open`; existing TT-only extras still need Deduplicate safety net — status `mitigated` for new creates.
- To Be Done: Merge create-prevention PR; tip; prove ×2; keep #276 dedupe for cleanup.
- References: `44-tt-dup-create-prevention.md`, `BUG-TT-DUP-CREATE-ON-STRIP-SYNC`, #276, `CHANGELOG.md`

### Iteration 2026-11-04 08:59 UTC

- Context: Owner deferred DoR picks on #276 to analyst («лучшая логика, понятная и стабильно работающая»); #277 already merged with open 1/2/3 choices.
- Target: Lock **1A / 2A / 3A** in `43-…`; close open questions; AF/TEST_PLAN wording match; comment + tick #276; docs PR (no code).
- Actions log: Analyst decision log; parent key **1A**, no-keeper hide **2A**, fourth Sync discrepancies peer **3A**; updated AF/TEST_PLAN/INDEX/PROJECT_STATE.
- Validation: Dry-run S1–S10 rewritten to locked outcomes; cross-check UX-SYNC-ONE-FLOW + fail-closed + TT-only no-Add fixture.
- Problems: Code still blocked until failing tests — status `mitigated` (DoR open choices resolved).
- To Be Done: Merge docs PR; tick #276; then case → failing test → Deduplicate code PR; prove ×2.
- References: `43-conflict-resolution-tt-dedupe.md`, #276, #277, `UX-SYNC-TT-DEDUPE`, `CHANGELOG.md`

### Iteration 2026-11-04 08:50 UTC

- Context: Owner wants TT duplicate-orphan cleanup inside conflict-resolution docs; analysts must review/test docs before code. Clarification: dups live **only in TT**, vault has no lines, sync does not propose Add.
- Target: Canonical DoR phase `43-conflict-resolution-tt-dedupe.md` + AF/TEST_PLAN stubs + GitHub issue; docs-only PR; no code until sign-off.
- Actions log: Wrote conflict catalog + DeduplicateUnlinkedTT rules/keeper/fail-closed; AF `UX-SYNC-TT-DEDUPE*`, `ARCH-SYNC-CONFLICT-CATALOG`; INDEX; TEST_PLAN stubs; PROJECT_STATE.
- Validation: Doc cross-check vs #37/#38/#40–#42 + glossary terms; dry-run scenario table (no invented live pass).
- Problems: DoR open choices (parent key, no-keeper v1 UX, button placement) — status `open` until analyst/owner sign-off; code blocked.
- To Be Done: PR → abyss-mapping; open/link issue; owner/analyst tick DoR; then case → failing test → fix in a later PR.
- References: `43-conflict-resolution-tt-dedupe.md`, `UX-SYNC-TT-DEDUPE`, `CHANGELOG.md`

### Iteration 2026-11-04 08:29 UTC

- Context: Owner deleted Active Zone lines on tip after #274; Sync discrepancies Confirm (PushDeleteTT) popped immediately with «Updating open note…» toast — contradicts open-note identifiedOnly analysis.
- Target: Editor Delete/Backspace never Confirm PushDeleteTT; vault→TT deletes only on Synchronize (UX-SYNC-ONE-FLOW).
- Actions log: Root cause = keyup → `deletedTaskCheck` (not open-note push); remove Delete/Backspace Confirm path; AF `BUG-OPENNOTE-DELETE-CONFIRM`; unit + `42-opennote-delete-confirm.md`; TEST_PLAN.
- Validation: focused + full `npx vitest run` + `npm run build` (this PR).
- Problems: Live re-prove ×2 still `open` (fail recorded only).
- To Be Done: PR → abyss-mapping; owner tip; click Don’t delete now if modal still open; re-prove ×2 after tip.
- References: `BUG-OPENNOTE-DELETE-CONFIRM`, `UX-SYNC-ONE-FLOW`, `42-opennote-delete-confirm.md`, `CHANGELOG.md`

### Iteration 2026-11-04 05:56 UTC

- Context: Owner Confirm Rebind after #273 on `PKM - journaling.md` InsertLine-duplicated 3 same-title lines beside live sibling markers.
- Target: Confirm Rebind Link-displaces same-title live markers (+ Link tombstone); no InsertLine twins; held multi-task DEDUP unchanged.
- Actions log: `allowDisplaceLiveSameTitle` on Confirm rematch; `findRebindLineIndex` reclaim; AF `BUG-CONFIRM-REBIND-DUP`; tests; `41-confirm-rebind-dup-fail.md`; TEST_PLAN.
- Validation: focused + full `npx vitest run` + `npm run build` (this PR).
- Problems: Pilot re-prove ×2 still `open` (live fail recorded only).
- To Be Done: PR → abyss-mapping; owner tip + Confirm Rebind prove ×2; optional manual vault dup cleanup.
- References: `BUG-CONFIRM-REBIND-DUP`, #273, `41-confirm-rebind-dup-fail.md`, `CHANGELOG.md`

### Iteration 2026-11-03 11:51 UTC

- Context: Owner hit under-threshold Confirm without Rebind; #259 acceptance said Don’t delete / Rebind / Apply on one Sync discrepancies UI.
- Target: Confirm + Check residual offer Rebind=Link when id+filePath; no TT deletes; solid UX-SYNC-CONFIRM-REBIND unit coverage.
- Actions log: `confirmRematch.ts`; TaskDeletionModal rematch; TaskDeletionHandler + checkDatabase rematch path; AF/TEST_PLAN/glossary; gap note `40-confirm-rebind-gap.md`; tighten #259 assert.
- Validation: `npx vitest run` + `npm run build` (this PR).
- Problems: Live Confirm Rebind prove still `open` (pilot **not run**).
- To Be Done: PR → abyss-mapping; optional live prove ×2 later.
- References: `UX-SYNC-CONFIRM-REBIND`, #259, `40-confirm-rebind-gap.md`, `CHANGELOG.md`

### Iteration 2026-11-03 11:38 UTC

- Context: Owner asked to rewrite Settings smoke checklist after tip Settings copy rewrite.
- Target: Checklist `32` matches tip labels (#206 + ARCH-SYNC glossary); ready for owner re-smoke #205/#189.
- Actions log: Rewrote `32-settings-ux-smoke-checklist.md` (tabs A/B/C; Don’t delete/Rebind; local sync cache; GTD tag→list); INDEX/33/TEST_PLAN/AF glossary.
- Validation: Labels cross-checked against `settingsUxCopy.ts` / Names / Visibility / Polish.
- Problems: Live owner re-smoke still `open`.
- To Be Done: PR → abyss-mapping; owner walk checklist 32; then close #205 → #189.
- References: #189, #205, `32-settings-ux-smoke-checklist.md`, `CHANGELOG.md`

### Iteration 2026-11-03 11:22 UTC

- Context: Owner merged #261 docs PR #269; close ARCH-SYNC epic.
- Target: GitHub #255/#256/#257 closed with evidence; PROJECT_STATE matches tip.
- Actions log: Closed #256/#257 hygiene + #255; refreshed Problems/TBD in PROJECT_STATE.
- Validation: tip `abyss-mapping` @`2702d92` includes `39-arch-sync-261-prove.md` live pass ×2.
- Problems: No changes (release not requested) — status `resolved` for ARCH-SYNC.
- To Be Done: Owner picks next (Settings #205 / ID-CHAIN #214 optional / other open).
- References: #255, #269, `39-arch-sync-261-prove.md`, `CHANGELOG.md`

### Iteration 2026-11-03 11:17 UTC

- Context: Owner merged #260 (PR #267) and scaffold #268; structured #261 prove ×2 on tip.
- Target: Close ARCH-SYNC-INTENT-IDENTITY live with two independent Rebind proofs; AF/TEST_PLAN/evidence.
- Actions log: Tip @`3729c0b` → pilot plugin; prove1 механикой+областями; prove2 шаблонами+Перевести; MCP TT still live; rewrite `39-…`; AF/TEST_PLAN/INDEX/plan #38/PROJECT_STATE.
- Validation: prove1 report `…11-14-14…` rematch; prove2 `…11-16-15…` rematch; four TT ids via MCP.
- Problems: Epic #255 / #261 GitHub close after this docs PR merges — status `open` until merge.
- To Be Done: PR → abyss-mapping; comment #261/#255; owner merge then close issues (no release unless asked).
- References: #255, #261, `39-arch-sync-261-prove.md`, `CHANGELOG.md`

### Iteration 2026-11-03 10:22 UTC

- Context: Owner merged #259 (PR #266); start #260 Check same intent enumerator.
- Target: Check sync cache reuses Synchronize `enumerateSyncPlannedDeletions`; fail-closed residual; remote-gone → DetachMarker.
- Actions log: Added `enumerateSyncIntents.ts`; wired deletionGuardRun + checkDatabase; #260 unit cases; AF/TEST_PLAN.
- Validation: focused + full vitest/build/cycles in this PR.
- Problems: Pilot prove ×2 (#261) still `open`.
- To Be Done: PR #260 → abyss-mapping; then #261 (owner/pilot).
- References: #255, #260, `enumerateSyncIntents.ts`, `CHANGELOG.md`

### Iteration 2026-11-03 10:15 UTC

- Context: Owner merged #258 (PR #265); start #259 Sync discrepancies UI.
- Target: Held + Confirm share Sync discrepancies copy; residual list = destructives only; Rebind = Link (+ InsertLine).
- Actions log: `selectResidualDestructivePlanned`; MassDeleteGuardModal residual filter; TaskDeletionModal Don’t delete / Apply once; glossary; #259 unit cases; AF/TEST_PLAN.
- Validation: focused + full vitest/build/cycles in this PR.
- Problems: Check enumerator (#260), pilot prove ×2 (#261) still `open`.
- To Be Done: PR #259 → abyss-mapping; then #260.
- References: #255, #259, `38-sync-intent-identity-plan.md`, `CHANGELOG.md`

### Iteration 2026-11-03 10:01 UTC

- Context: Owner «гоу» for #258 DetachMarker drain after #257 merge.
- Target: Rematch applies DetachMarker (снять id, текст оставить) for remote-gone and strips them from residual hold.
- Actions log: Added `applyDetachMarkers.ts`; rematchPhase drains DetachMarker even when Link list empty; #258 unit cases; AF/TEST_PLAN/plan #38.
- Validation: focused + full vitest/build/cycles in this PR.
- Problems: Sync discrepancies UI (#259), Check enumerator (#260), pilot prove ×2 (#261) still `open`.
- To Be Done: PR #258 → abyss-mapping; then #259.
- References: #255, #258, `applyDetachMarkers.ts`, `38-sync-intent-identity-plan.md`, `CHANGELOG.md`

### Iteration 2026-11-03 09:30 UTC

- Context: Owner merged #256 (PR #263); start #257 identity/Link pass + Link tombstones.
- Target: Rematch/Rebind stamps displaced-id tombstones; re-scan `presentIds`; residual PushDeleteTT excludes linked/tombstoned; Confirm skips tombstones.
- Actions log: Extended `syncIntent.ts` tombstones + residual compile; `rebindVault` `displacedIds` + `allLiveIds`; rematchPhase identity wiring; TaskDeletionHandler / planVaultTaskDeletions filters; AF/TEST_PLAN.
- Validation: focused vitest green; full suite + build + cycles in this PR.
- Problems: DetachMarker hold drain (#258), Sync discrepancies UI (#259), Check enumerator (#260), pilot prove ×2 (#261) still `open`.
- To Be Done: PR #257 → abyss-mapping; then #258.
- References: #255, #257, `38-sync-intent-identity-plan.md`, `CHANGELOG.md`

### Iteration 2026-11-03 09:21 UTC

- Context: Owner merged docs PR #262; start ARCH-SYNC epic with child #256 (types only).
- Target: Sync Intent types + precedence + destructive-only threshold; unit `ARCH-SYNC-INTENT-IDENTITY`; no identity-pass wiring (#257).
- Actions log: Added `src/sync/syncIntent.ts`; `evaluateMassDeleteGuard` counts PullStripVault/PushDeleteTT only; test + AF/TEST_PLAN.
- Validation: `npx vitest run` 937 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Full Synchronize identity pass / Detach drain / Confirm wipe still open (#257–#261) — status `open`.
- To Be Done: Merge #256; implement #257 next.
- References: #255, #256, `syncIntent.ts`, `38-sync-intent-identity-plan.md`, `CHANGELOG.md`

### Iteration 2026-11-03 09:10 UTC

- Context: Sync conflict stack broken (Rebind loop; Rebind→Confirm false TT wipe); debate #37 agreed; owner «гоу» for plan + issues.
- Target: Docs/canvas plan for ARCH-SYNC-INTENT-IDENTITY; epic + child issues; no sync code in this PR.
- Actions log: Canvas `sync-intent-identity.canvas.tsx`; plan `38-…`; AF stub; INDEX; GitHub epic #255 + #256–#261.
- Validation: Canvas SDK typecheck clean; issues filed on `tt-sync`; branch `docs/arch-sync-intent-identity-plan`.
- Problems: Implementation still open (children #256–#261) — status `open`.
- To Be Done: Owner merges docs PR; implement #256→#261 in order; pilot prove ×2 before epic close.
- References: #255–#261, `37-sync-intent-identity-debate.md`, `38-sync-intent-identity-plan.md`, `CHANGELOG.md`

### Iteration 2026-11-03 08:28 UTC

- Context: Owner chose Option A — one Sync flow for day-to-day mismatches; Check stays rare; clarify UX (don’t cut surfaces).
- Target: UX-SYNC-ONE-FLOW copy: Sync discrepancies modal + Settings Synchronize/Check/glossary; notify-only toast → run Synchronize.
- Actions log: `SYNC_DISCREPANCY_*` in massDeleteGuard; MassDeleteGuardModal; settingsUxCopy; AF/TEST_PLAN; unit `uxSyncOneFlow.test.ts`.
- Validation: `npx vitest run` 932 pass; `npm run build` ok; `check:cycles` OK.
- Problems: No changes.
- To Be Done: PR; tip; owner glance Maintenance help + one held Sync.
- References: `UX-SYNC-ONE-FLOW`, `CHANGELOG.md`

### Iteration 2026-11-03 07:19 UTC

- Context: Tag **2.0.95** release job failed `check:cycles` — new cycle via `vaultImportEligibility` → `@/settings`.
- Target: Break cycle (pass `newTasksFile` from caller); bump **2.0.96** (no retag of 2.0.95).
- Actions log: Dropped `getSettings` from eligibility module; wired `newTasksFile` in checkDatabase Add; version bump.
- Validation: `npm run check:cycles` OK; `npx vitest run` 928 pass; `npm run build` ok (`dist` 2.0.96).
- Problems: 2.0.95 tag exists without GitHub Release (`mitigated` by 2.0.96).
- To Be Done: Merge bump; tag **2.0.96** once.
- References: `vaultImportEligibility.ts`, `CHANGELOG.md`

### Iteration 2026-11-03 07:12 UTC

- Context: Owner asked for a release; **2.0.94** already published — cannot retag.
- Target: Bump **2.0.95** on `abyss-mapping` stack (#248–#251 orphan/Check fixes); tag after bump PR merges.
- Actions log: `npm version 2.0.95`; version files + `versions.json`; ships orphan modal clarity, synced-lists TT-scan, checkpoint-safe Check, sticky Add path, rematch-stale prune.
- Validation: `npx vitest run` 928 pass; `npm run build` ok (`dist` 2.0.95); `TAG=2.0.95` version script pass.
- Problems: No changes.
- To Be Done: Merge bump PR; tag **2.0.95** once on `abyss-mapping` tip; BRAT.
- References: PR #248–#251, `BUG-ORPHAN-STALE-REMATCH`, `CHANGELOG.md`

### Iteration 2026-11-03 07:05 UTC

- Context: Owner Add→Check still shows same orphan modal (Подумать… / Румяна) after Rematch — vault already has new ids for those titles.
- Target: Auto-prune stale rematch orphans; skip completed on metadata orphan path; Add must not duplicate rematched titles.
- Actions log: `fileHasSameTitleOtherId` / `vaultLinkedTitles`; prune in checkDatabase; AF `BUG-ORPHAN-STALE-REMATCH`; TEST_PLAN row.
- Validation: `npx vitest run` 928 pass; `npm run build` ok; tip hash synced to pilot plugin folder.
- Problems: Add cannot “stick” when title is already rematched — correct action is prune, not Add (`resolved` by this change).
- To Be Done: Tip Check×2 — modal without those titles; no duplicate lines.
- References: `BUG-ORPHAN-STALE-REMATCH`, `UX-ORPHAN-SKIP-DONE`, `CHANGELOG.md`

### Iteration 2026-11-03 06:45 UTC

- Context: Owner chose **Add to vault**, not Leave alone — still saw “new” orphans each Check.
- Target: Sticky Add on Abyss (filepath fallback + Dexie ids in allLocalIds) + prior checkpoint fix.
- Actions log: `resolveOrphanAddFilepath`; seed `db.tasks` into allLocalIds; honest Add notice.
- Validation: vitest vaultImportEligibility + bugCheckCacheCheckpoint; build ok; 925 tests pass.
- Problems: No changes.
- To Be Done: Push #250; tip Add once → second Check clean of those ids.
- References: `BUG-ORPHAN-ADD-STICKY`, `BUG-CHECK-CACHE-CHECKPOINT`, `CHANGELOG.md`

### Iteration 2026-11-03 06:35 UTC

- Context: Owner: every Check finds “new” tasks; logs → Check used incremental checkpoint and advanced it.
- Target: `getAllTasks` = full dump at cp 0 without persisting checkPoint (BUG-CHECK-CACHE-CHECKPOINT).
- Actions log: `getTaskDetails(0, false)`; unit test; AF/TEST_PLAN on #250 branch.
- Validation: vitest bugCheckCacheCheckpoint; full suite + build ok.
- Problems: Stale metadata-id orphans on Leave alone may still reappear (`open`).
- To Be Done: Push #250; tip Check×2 stable; checkPoint unchanged.
- References: `BUG-CHECK-CACHE-CHECKPOINT`, `CHANGELOG.md`

### Iteration 2026-11-03 06:20 UTC

- Context: Owner: Check cache showed HappyBirthdays though list unticked in Synced lists.
- Target: Orphan TT-scan honor `syncedLists` like Synchronize (AF-1).
- Actions log: `resolveSyncedListIds` in checkDatabase; AF `UX-ORPHAN-SYNCED-LISTS`; test assert.
- Validation: `npx vitest run` vaultImportEligibility + checkDatabase.extract pass; build ok.
- Problems: No changes.
- To Be Done: Merge; tip re-Check — HappyBirthdays absent.
- References: `UX-ORPHAN-SYNCED-LISTS`, `CHANGELOG.md`

### Iteration 2026-11-03 05:27 UTC

- Context: Owner OK orphan modal iter 2; completed recurring (Румяна status=2) still offered as orphan / vault import.
- Target: Clearer orphan modal + skip completed/abandoned/NOTE/repeatTaskId for new vault lines and orphan Add list.
- Actions log: OrphanTaskModal iter 2; `vaultImportEligibility.ts`; wire checkDatabase + syncModule; AF/TEST_PLAN.
- Validation: `npx vitest run` 919 pass; `npm run build` ok; tip installed.
- Problems: Open status=0 ghost dups after empty-TT still possible (`open`).
- To Be Done: Merge; tip Check cache — Румяна gone from orphan; Settings #205 continue.
- References: `UX-ORPHAN-SKIP-DONE`, `BUG-SYNC-SKIP-COMPLETED-IMPORT`, `CHANGELOG.md`

### Iteration 2026-11-03 04:44 UTC

- Context: Owner toast storm after tip reload; `New task created` on orphan re-attach; asked for modal/notice copy review.
- Target: Honest create vs reattach notices; align orphan/cleanup modals with local sync cache; publish review.
- Actions log: `taskLifecycleNotices.ts`; Orphan/Cleanup* copy; checkDatabase Notices; `36-modal-notice-copy-review.md`; AF/TEST_PLAN.
- Validation: `npx vitest run` 915 pass; `npm run build` ok.
- Problems: Pilot reattach prove still **not run** (`open`).
- To Be Done: Merge PR; tip; owner strip-marker prove + Orphan glance; continue Settings #205 smoke.
- References: `UX-NOTICE-REATTACH`, `36-modal-notice-copy-review.md`, `CHANGELOG.md`

### Iteration 2026-11-02 05:20 UTC

- Context: Owner OK to hygiene OPEN ID-CHAIN children after #215 close + trash clear.
- Target: Close shipped eng/analyst issues; leave #208 prove 2 and #218 optional.
- Actions log: Closed #228/#230–#234; comments on #208/#214; INDEX status refresh.
- Validation: `gh issue list` — children closed; epic #214 still open.
- Problems: Dual-zero/FM/Notebook live deferred on close comments (`mitigated`).
- To Be Done: Owner call on #208 prove 2 vs supersede; optional #218; then epic #214.
- References: #214, #208, `ID-CHAIN-REBIND/INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-30 05:00 UTC

- Context: Owner «делай» — empty-TT live prove for #215 / BUG-208-EMPTY-TT-NO-AZ-STRIP.
- Target: backup → empty synced TT → Skip ×2 with AZ intact → restore; prove ×2.
- Actions log: Wiped 195 synced-list tasks; sync Skip×2; recreated 195; rebound vault markers via idMap; updated gate/AF/TEST_PLAN.
- Validation: Journal `empty-ticktick` Skip @ 04:54Z + 04:55Z; AZ sha unchanged (dish 7 / год 5 / PKM 3); `_prove215-empty-result.json` pass.
- Problems: New TT ids after recreate; trash may hold old deletes — do not restore trash (`mitigated`).
- To Be Done: Merge docs PR; owner empty TT trash; epic #214 hygiene / optional residual live cases.
- References: #215, `215-p0-safety.md`, `CHANGELOG.md`

### Iteration 2026-10-29 11:30 UTC

- Context: Owner merged #240; tip #233; start #234 Notebook restore-safe.
- Target: NOTE ids out of vault→TT rematch delete / rebind set; keep BUG-NOTEBOOK-NO-DELETE.
- Actions log: `isNotebook` on planVaultTaskDeletions; skip NOTE in rebind; tests + gate file.
- Validation: vitest idNotebookRestoreSafe + bugNotebookNoDelete + idRebind 15 pass; build ok.
- Problems: empty-TT still open (`open`).
- To Be Done: merge #234; empty-TT OK/deferral; epic #214 hygiene.
- References: #234, #160, `234-notebook-restore-safe.md`, `CHANGELOG.md`

### Iteration 2026-10-29 11:12 UTC

- Context: Owner «гоу» — skip empty-TT wipe; start P2 #233 honesty.
- Target: TEXT-NO-MARKER policy + omit-from-backup detach copy; no invent TT.
- Actions log: honest labels/notice; glossary; `idChain233Honesty.test.ts`; gate `233-text-omit-honesty.md`.
- Validation: vitest idChain233Honesty + massDeleteGuard pass; `npm run build` ok.
- Problems: empty-TT still needs OK; omit live optional (`open`).
- To Be Done: merge #233 PR; then #234 or empty-TT deferral.
- References: #233, #231, `233-text-omit-honesty.md`, `CHANGELOG.md`

### Iteration 2026-10-29 10:19 UTC

- Context: Owner merged #238; tip #231; start #232 FM ≠ presentIds.
- Target: Lock E16 — YAML parent id never clears child vault→TT plans.
- Actions log: `stripYamlFrontmatter` + `collectLineMarkerPresentIds`; tests; `232-fm-presentids.md`.
- Validation: vitest idProjectFmNotPresentIds 3 pass; `npm run build` ok.
- Problems: live tip optional; empty-TT still open (`open`).
- To Be Done: merge #232 PR; empty-TT OK or deferral; P2 #233/#234.
- References: #232, #228, `232-fm-presentids.md`, `CHANGELOG.md`

### Iteration 2026-10-29 09:56 UTC

- Context: Owner «гоу» after #237; start #231 vault restore identity.
- Target: Lock D10–D13 AF (match / text-only / conflict) with tests + conflict/dup guards.
- Actions log: `rebindFileContent` title claim; skip conflict paths; `idVaultRestore231.test.ts`; gate `231-vault-restore.md`.
- Validation: vitest idVaultRestore231 + idRebind + massDeleteGuard 33 pass; `npm run build` ok.
- Problems: D10/D13 live smoke still open; empty-TT needs OK (`open`).
- To Be Done: merge #238; empty-TT #215 OK or deferral; then #232.
- References: #231, #228, `231-vault-restore.md`, `CHANGELOG.md`

### Iteration 2026-10-29 09:45 UTC

- Context: Owner merged #235/#236; tip install; live Reset prove for #230.
- Target: `ID-DEXIE-RESET-NO-WIPE` live **pass** ×2 on pilot.
- Actions log: Tip to Thinkpad-tts-test; two Dexie-clear+cp0 cycles + Synchronize; markers kept; evidence updated.
- Validation: markers 10/7 after both cycles; no new deletion reports; Dexie refill 159.
- Problems: dual-zero live + empty-TT still open (`open`).
- To Be Done: narrow #230; empty-TT #215 OK or deferral; then #231/#232.
- References: #230, #236, `230-reset-dual-zero.md`, `CHANGELOG.md`

### Iteration 2026-10-29 08:53 UTC

- Context: Owner «собери аналитиков» for full ID-CHAIN matrix (#228).
- Target: DoR — wipe/dual-zero/TT+vault backup cases as AF + gate file; child eng issues.
- Actions log: Three analyst briefs; `228-matrix-analyst.md`; AF/TEST_PLAN stubs; INDEX; child issues.
- Validation: docs-only PR; no new sync code.
- Problems: empty-TT live still open on #215 (`open`).
- To Be Done: Owner accept DoR; empty-TT live or deferral; then P1 children.
- References: #228, #214, `228-matrix-analyst.md`, `CHANGELOG.md`

### Iteration 2026-10-29 08:20 UTC

- Context: Owner merged #226; next #217 Rebind UX.
- Target: Held modal / glossary say Rebind (no TT deletes); no Apply nudge on restore-shaped holds.
- Actions log: `REBIND_*` copy; `isRestoreShapedHold`; modal + Settings glossary; `217-glossary-rebind.md`; units.
- Validation: `npx vitest run` 891 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Owner 30s check open (`open`).
- To Be Done: PR; tip; owner glance held/Settings; then empty-TT / #218 / close #214.
- References: #217, #214, `217-p2-ux.md`, `CHANGELOG.md`

### Iteration 2026-10-29 07:53 UTC

- Context: Owner «гоу» — live prove #216 Rematch/rebind.
- Target: Stale markers rebound by title on Rematch; no dup lines; no TT wipe.
- Actions log: Stale PKM+Годовые ids; threshold 0; Rematch click; sync ×2; restore guard; docs.
- Validation: prove1/2 `pass` (rebound+dedup; reports Decision rematch @ 07:52 / 07:53Z).
- Problems: empty-TT live still open; #217 UX not started (`open`).
- To Be Done: #217 UX copy; empty-TT residual / #208; epic #214 close criteria.
- References: #216, `216-p1-rebind.md`, `CHANGELOG.md`

### Iteration 2026-10-29 07:21 UTC

- Context: Continue «гоу» — live prove #215 archive/TT-gone after #223 pass.
- Target: Checklist text kept on Архив + live 303 after Synchronize ×2.
- Actions log: Tip eval sync ×2; snip checks on three fixtures; update `215-p0-safety.md` / AF / TEST_PLAN.
- Validation: prove1/2 `pass` (`textKept` true; sync ok).
- Problems: empty-TT AZ strip live still **not run** (`open`); #216 Rematch resolved 07:53.
- To Be Done: #217 UX; empty-TT residual.
- References: #215, `215-p0-safety.md`, `CHANGELOG.md`

### Iteration 2026-10-29 07:15 UTC

- Context: Owner «гоу» — live prove #223 after tip #224.
- Target: `ID-TAG-ONLY-NO-WIPE` live pass ×2 (Selectel + second tag-only).
- Actions log: Tip reload; `tts-sync` ×2; eval planned-absent; MCP TT alive; pilot/AF/TEST_PLAN update.
- Validation: prove1/2 `pass` (`plannedCount` 0; Selectel + Гоша alive).
- Problems: #215 archive prove done 07:21; empty-TT / #216 still open (`open`).
- To Be Done: empty-TT / #216 Rematch; #217 UX.
- References: #223, `223-tag-only-no-wipe.md`, `CHANGELOG.md`

### Iteration 2026-10-29 06:10 UTC

- Context: After #216 merge, Confirm Deletion for Selectel (tag `obsidian`, no vault line, Unknown).
- Target: `ID-TAG-ONLY-NO-WIPE` — tag alone never vault→TT wipe; require vault file in push scope.
- Actions log: Drop tag eligibility in `planVaultTaskDeletions` + `collectTaskIdsAbsentFromVault`; AF/TEST_PLAN/pilot #223.
- Validation: `npx vitest run` 890 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Live Synchronize prove ×2 resolved 07:15 (`resolved`).
- To Be Done: — (live prove done).
- References: #223, #214, #208, `223-tag-only-no-wipe.md`, `CHANGELOG.md`

### Iteration 2026-10-29 05:47 UTC

- Context: Owner «гоу дальше» after #221; P1 #216 vault-wide rebind.
- Target: Rematch rewrites stale markers by title; insert only if missing; offer Rematch on mixed held plans.
- Actions log: `rebindVault.ts`; rematchPhase → rebind; `canOfferRematch` any vault→TT candidate; units ID-REBIND-*; tip build.
- Validation: `npx vitest run` 889 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Live Rematch prove ×2 still open (`open`).
- To Be Done: PR; tip; owner held Rematch on restore-shaped plan; prove ×2.
- References: #216, #214, `src/sync/rebindVault.ts`, `216-p1-rebind.md`, `CHANGELOG.md`

### Iteration 2026-10-29 05:40 UTC

- Context: After #220 merge, owner Synchronize again saw Confirm Deletion — on live `30 Tasks/303…` stale ids, not only Архив.
- Target: TT-gone → always detach (keep text); never ask-wipe; orphan 404 never strips lines.
- Actions log: `confirmDeletions` always detach; push orphan skip strip; AF `ID-TT-GONE-DETACH`; tip pending.
- Validation: `npx vitest run` 882 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Live prove still open (`open`).
- To Be Done: PR; tip; owner Synchronize — expect notice not Confirm wipe.
- References: #215, #214, `VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-29 05:14 UTC

- Context: Owner priority = epic #214 ID sync; start P0 #215 archive Confirm wipe.
- Target: Historical / Архив paths never Confirm-wipe vault checklists when TT id gone; detach or no-op.
- Actions log: `historicalVaultMarkers`; `VaultSyncCoordinator` auto-detach; push orphan skip; units; tip build; priority note in PROJECT_STATE; #214/#189 comments.
- Validation: `npx vitest run` 882 pass; `npm run build` ok; `check:cycles` OK.
- Problems: Live archive prove + empty-TT live ×2 still open (`open`).
- To Be Done: PR; tip install; owner Synchronize on `399 Архив` (expect no Confirm wipe); then #216 rebind.
- References: #214, #215, `src/sync/historicalVaultMarkers.ts`, `215-p0-safety.md`, `CHANGELOG.md`

### Iteration 2026-10-29 04:00 UTC

- Context: Owner asked dual analysts on vault↔cache↔TT id chain; then «гоу» DoR + epic.
- Target: Taxonomy, AF cases, phased rebind plan, GitHub epic/children — no product code.
- Actions log: Analyst briefs; epic #214 + #215–#218; gate `docs/pilot/results/ID-CHAIN-REBIND/`; AF `ID-ARCHIVE-NO-STRIP` / `ID-REBIND-*`; TEST_PLAN TP-ID-*; #208 comment; clarify BUG-208-REMATCH = insert-only.
- Validation: docs-only; no vitest required for scaffold.
- Problems: P0/P1 code and live prove still open (`open`).
- To Be Done: Implement #215 then #216; do not close #208 on insert Rematch alone.
- References: #214, #215, #216, #217, #218, #208, `ID-CHAIN-REBIND/214-plan-taxonomy-rebind.md`, `CHANGELOG.md`

### Iteration 2026-10-28 15:28 UTC

- Context: After Rematch prove 1, owner Synchronize failed: `File already exists` on Notebook NOTE `.cursorrules` under `00 Inbox` (dotfile often unindexed).
- Target: Notebook create must not abort Synchronize; basenames must not start with `.`.
- Actions log: `sanitizeNotebookBasename` strips leading dots; create catches exists and skips; unit tests; TEST_PLAN/AF BUG-NOTEBOOK-CREATE-EXISTS; note on rematch prove 2 block.
- Validation: `npx vitest run` 878 pass; `npm run build` ok; tip copied to pilot plugin folder.
- Problems: Rematch prove 2 still needs Obsidian reload + Synchronize (`open`).
- To Be Done: Owner reload + Synchronize (Skip if held) for prove 2; merge #212.
- References: #208, #212, `src/sync/notebookVault.ts`, `35-bug-208-rematch-prove.md`, `CHANGELOG.md`

### Iteration 2026-10-28 14:17 UTC

- Context: Owner Rematch on tip: journal choice=rematch but AZ stayed empty; synchronizeToVault(add) returned false.
- Target: Vault-only rematch (no Comments/updateTask); honest written counts.
- Actions log: Rewrote rematchVault insert under Active Zone; phase uses vault.read/modify; unit tests; pilot note got one manual probe line.
- Validation: check:cycles OK; rematch+guard tests 17 pass.
- Problems: Need tip rematch re-prove ×2 after install (`open`).
- To Be Done: PR; tip install; Rematch again; verify AZ markers on two projects.
- References: #208, `src/sync/rematchVault.ts`, `CHANGELOG.md`

### Iteration 2026-10-28 11:57 UTC

- Context: #209 merged but CI failed on new rematch→dexie import cycle.
- Target: Break cycle; rematch loads tasks via taskRepository from the phase.
- Actions log: Dropped `@/db/dexie` from `rematchVault.ts`; phase injects `loadLiveTask`.
- Validation: `npm run check:cycles` OK; rematch + massDeleteGuard tests 16 pass.
- Problems: Tip still needs Rematch pilot prove ×2 (`open`).
- To Be Done: PR cycle fix; tip reload; Rematch on held modal; prove ×2; then close #208.
- References: #208, #209, `src/sync/rematchVault.ts`, `CHANGELOG.md`

### Iteration 2026-10-28 11:41 UTC

- Context: Owner «гоу #208» + asked why Active Zone inline tasks vanished (thought agent deleted them).
- Target: Fail-closed wipe-shaped TT delta; honest held labels; Rematch into vault without Apply wipe TT.
- Actions log: Root-cause note `34` + #208 comment; `looksLikeTickTickWipe`; `formatPlannedDeletionLabel`; Rematch choice + `rematchVault` phase; AF/TEST_PLAN cases BUG-208-*.
- Validation: `npx vitest run` massDeleteGuard + bug208RematchVault 16 pass; `npm run build` ok; full suite pending.
- Problems: Live rematch prove ×2 not run (`open`); dishwasher AZ still empty until tip Rematch.
- To Be Done: Full vitest; PR into abyss-mapping; tip Rematch on pilot; prove ×2.
- References: #208, `src/sync/massDeleteGuard.ts`, `src/sync/rematchVault.ts`, `34-held-post-restore-az-wipe.md`, `CHANGELOG.md`

### Iteration 2026-10-28 10:29 UTC

- Context: Owner cleared Pull filter `укук` but it bounced back; also unclear GTD Safe defaults / Copy / Import block layout.
- Target: Persist empty SyncTag; full-width presets rows with clear help.
- Actions log: Dropped SyncTag from `GTD_SCALAR_KEYS` preserve; BUG-SYNC-TAG-CLEAR unit; GTD presets panel rewrite + CSS.
- Validation: `npx vitest run` 870 pass; `npm run build` ok; tip installed; pilot `SyncTag` cleared in data.json.
- Problems: Owner must reload Obsidian to confirm empty Pull filter sticks (`open`).
- To Be Done: Merge PR; owner prove BUG-SYNC-TAG-CLEAR ×2 if treated as live bug.
- References: `src/settingsMerge.ts`, `GtdSection.svelte`, `BUG-SYNC-TAG-CLEAR`, `CHANGELOG.md`

### Iteration 2026-10-28 10:10 UTC

- Context: Owner «пили» on [#205](https://github.com/semyon-alekseev-noveo/tt-sync/issues/205) Settings UX smoke fails (§3–9).
- Target: Purge when/what; local sync cache term; Synced lists layout + remove stale; tab intros; Defaults Abyss ON/OFF; tag→list rename.
- Actions log: Updated settingsUxCopy/Visibility/Names; GtdSection panel + stale remove; Defaults dual-mode; unit `uxSet205`; AF/TEST_PLAN/pilot `33`.
- Validation: `npx vitest run` 869 pass; `npm run build` ok.
- Problems: Pilot re-smoke **not run** (`open`); §10 still truncated.
- To Be Done: Owner merge PR; tip reload; re-check §3–9.
- References: #205, #189, `settingsUxCopy.ts`, `33-settings-ux-205-smoke-feedback.md`, `CHANGELOG.md`

### Iteration 2026-10-28 09:35 UTC

- Context: Owner: Maintenance orphans unclear; Deletion glossary overloaded.
- Target: ≤4 glossary rows; Check Database help with Orphaned Cancel / Add / Delete; smoke checklist 1 + 1b.
- Actions log: Slimmed `DELETION_GLOSSARY_TERMS`; `CHECK_DATABASE_*` copy in Maintenance; updated `32` + TEST_PLAN; unit asserts ≤4 + orphan help.
- Validation: `npx vitest run src/test/uxSetPhase1.settingsCopy.test.ts` — 17 pass.
- Problems: Pilot Settings smoke still **not run** (`open`).
- To Be Done: Tip reload; owner re-checks Maintenance glossary + Check Database help.
- References: `src/ui/settings/settingsUxCopy.ts`, `ManualSyncOperations.svelte`, `32-settings-ux-smoke-checklist.md`, `CHANGELOG.md`

### Iteration 2026-10-28 09:32 UTC

- Context: Owner: previous RU Settings smoke checklist still hard to follow after [#203](https://github.com/semyon-alekseev-noveo/tt-sync/pull/203).
- Target: Plain RU owner walkthrough — Где → Смотри → Ок если → Плохо если; short start / do-not-click.
- Actions log: Rewrote `32-settings-ux-smoke-checklist.md`; tightened UX-OBS-TT-SOAK `INDEX.md` row 32.
- Validation: Docs-only; all `UX-SET-*` IDs retained at end of each item.
- Problems: Pilot Settings smoke still **not run** (`open`).
- To Be Done: Owner ticks checklist on Thinkpad-tts-test; records ☑/✗.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/32-settings-ux-smoke-checklist.md`, `INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-28 09:23 UTC

- Context: Owner asked for Russian rewrite of Settings UX smoke checklist after PR [#200](https://github.com/semyon-alekseev-noveo/tt-sync/pull/200) merged.
- Target: Same structure/`UX-SET-*`/links; RU prose; EN UI strings kept for Settings matching.
- Actions log: Rewrote `32-settings-ux-smoke-checklist.md` to RU; updated UX-OBS-TT-SOAK `INDEX.md` row 32 blurb.
- Validation: Docs-only; structure and case IDs unchanged vs EN original.
- Problems: Pilot Settings smoke still **not run** (`open`).
- To Be Done: Owner walks RU checklist on Thinkpad-tts-test; records statuses.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/32-settings-ux-smoke-checklist.md`, `INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-28 07:45 UTC

- Context: Owner merged Phase 4 PR [#199](https://github.com/semyon-alekseev-noveo/tt-sync/pull/199) into `abyss-mapping`; epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189) Settings UX phases 0–4 code-complete.
- Target: Pilot smoke checklist for all `UX-SET-*` (status **not run**); issue comments; optional tip install without release/tag.
- Actions log: Added `32-settings-ux-smoke-checklist.md`; updated UX-OBS-TT-SOAK `INDEX.md`; commented #189/#194 (no close / no live pass).
- Validation: `gh pr view 199` → MERGED (`6038e8d` on `abyss-mapping`); tip install documented in checklist.
- Problems: Pilot Settings smoke still **not run** (`open`).
- To Be Done: Owner installs tip/BRAT on Thinkpad-tts-test; walk `32` checklist; record statuses; close epic only after smoke sign-off.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/32-settings-ux-smoke-checklist.md`, `INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-28 07:29 UTC

- Context: Owner merged Phase 3 PR #198; Settings UX Phase 4 [#194](https://github.com/semyon-alekseev-noveo/tt-sync/issues/194) (epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189)). Cold-start & polish only.
- Target: Cold-start strip; device prune; debug dump GTD/statusListMappings; password plaintext confirm; progress grey when interval=0.
- Actions log: Added `settingsUxPolish.ts` + ConfirmPasswordPlaintextModal; wired Sync Control / Device / Auto interval / Access Control / Debug; unit `uxSetPhase4.settingsColdStart.test.ts`; TEST_PLAN / AF / pilot `31`.
- Validation: `npx vitest run` 863 pass; `npm run build` ok.
- Problems: Pilot Settings UI still **not run** (`open`).
- To Be Done: Owner merges PR; pilot smoke UX-SET-COLD-START / DEVICE-PRUNE / INTERVAL-ZERO / PW-CONFIRM; epic #189 phases code-complete pending smoke — owner closes after pilot.
- References: `src/ui/settings/settingsUxPolish.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/31-settings-ux-phase4.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-28 07:16 UTC

- Context: Owner go after Phase 2 PR #197; Settings UX Phase 3 [#193](https://github.com/semyon-alekseev-noveo/tt-sync/issues/193) (epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189)). Names/defaults/warnings only.
- Target: Sync task descriptions; Status→tag/list headers; Notebook≠Inbox warn; bkupFolder default; Full vault Abyss copy; quiet reading; lean MOC warn.
- Actions log: Added `settingsUxNames.ts`; wired Notes / GTD / Maintenance / Full vault / Confirm modal / Tasks display; DEFAULT `bkupFolder` + reading.tag; unit `uxSetPhase3.settingsNames.test.ts`; TEST_PLAN / AF / pilot `30`.
- Validation: `npx vitest run` 850 pass; `npm run build` ok.
- Problems: Pilot Settings UI still **not run** (`open`).
- To Be Done: Owner merges PR; pilot smoke UX-SET-SYNC-NOTES / NOTEBOOK-WARN / BKUP-DEFAULT / LEAN-WARN; Phase 4 [#194](https://github.com/semyon-alekseev-noveo/tt-sync/issues/194) later.
- References: `src/ui/settings/settingsUxNames.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/30-settings-ux-phase3.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-28 07:10 UTC

- Context: Owner merged Phase 1 PR #196; Settings UX Phase 2 [#192](https://github.com/semyon-alekseev-noveo/tt-sync/issues/192) (epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189)). Visibility/merge only.
- Target: Hide Defaults folder twin, Extra filters, hub, strip-on-reset, Keep TickTick folders; inactive GTD stage→list when status→list SoT.
- Actions log: Added `settingsUxVisibility.ts`; wired Defaults / SyncControl / Limit / GTD / Tasks; unit `uxSetPhase2.settingsVisibility.test.ts`; TEST_PLAN / AF / pilot `29`.
- Validation: `npx vitest run` 835 pass; `npm run build` ok.
- Problems: Pilot Settings UI still **not run** (`open`).
- To Be Done: Owner merges PR; pilot smoke UX-SET-HIDE-DEFAULTS / EXTRA-FILTERS / STATUS-VS-STAGE; Phase 3 [#193](https://github.com/semyon-alekseev-noveo/tt-sync/issues/193) later.
- References: `src/ui/settings/settingsUxVisibility.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/29-settings-ux-phase2.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-28 06:42 UTC

- Context: Owner go after Phase 0 PR #195; Settings UX Phase 1 [#191](https://github.com/semyon-alekseev-noveo/tt-sync/issues/191) (epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189)). Copy/layout only.
- Target: Glossary in Settings; SyncTag empty badge; Synced lists help; one Danger-zone Reset; Purge trash (DB); Maintenance Synchronize primary.
- Actions log: Added `settingsUxCopy.ts` + `DeletionGlossary.svelte`; wired Maintenance / Guard / GTD; Reset only in Maintenance Danger zone; unit `uxSetPhase1.settingsCopy.test.ts`; TEST_PLAN / AF / pilot note.
- Validation: `npx vitest run` 823 pass; `npm run build` ok.
- Problems: Pilot Settings UI still **not run** (`open`).
- To Be Done: Owner merges PR; pilot smoke UX-SET-* rows; Phase 2 [#192](https://github.com/semyon-alekseev-noveo/tt-sync/issues/192) later.
- References: `src/ui/settings/settingsUxCopy.ts`, `docs/pilot/results/UX-OBS-TT-SOAK/28-settings-ux-phase1.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-28 06:40 UTC

- Context: Owner go on Settings UX redesign epic [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189) Phase 0 [#190](https://github.com/semyon-alekseev-noveo/tt-sync/issues/190). Docs/DoR only.
- Target: Deletion glossary + `UX-SET-*` case IDs + TEST_PLAN stubs + UX-OBS-TT-SOAK plan; no Settings UI code.
- Actions log: Wrote `27-settings-ux-redesign-plan.md` (glossary Reset≠Held≠Confirm≠Manage Deleted≠On TT deletion; phases #190–#194). Catalog + TEST_PLAN stubs **not run**. INDEX row 27.
- Validation: Docs only. No `vitest` / build required (no behavior change).
- Problems: Owner 30s glossary check still open (`open`). Phase 1 UI blocked until merge/accept.
- To Be Done: Owner ≤30s check on #190; then Phase 1 [#191](https://github.com/semyon-alekseev-noveo/tt-sync/issues/191) copy/layout.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/27-settings-ux-redesign-plan.md`, `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-28 05:53 UTC

- Context: Owner merged [#187](https://github.com/semyon-alekseev-noveo/tt-sync/pull/187) (BUG-RESET-CACHE-DELETE). Post-merge install; no GitHub release/tag.
- Target: Tip on pilot; Reset→Sync prove ×2 if CLI allows; evidence under UX-OBS-TT-SOAK.
- Actions log: Fetched tip `bc89f31`; built **2.0.94**; installed `main.js`/`manifest.json`/`styles.css` (kept `data.json`); reload; smoke `tts-sync` ×2; wrote `25-reset-cache-delete-prove.md`; INDEX / TEST_PLAN / phase 24 pointers.
- Validation: DON-253 kept 10 markers on healthy Dexie smoke. No Reset palette command — Reset-path prove **blocked** for owner click.
- Problems: Full empty-Dexie prove needs Settings **Reset local sync database** (`open`).
- To Be Done: Owner Reset → Synchronize ×2; then normal day-to-day sync. No release this task.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/25-reset-cache-delete-prove.md`, PR #187, `CHANGELOG.md`

### Iteration 2026-10-28 05:40 UTC

- Context: Analyst only for [#185](https://github.com/semyon-alekseev-noveo/tt-sync/issues/185) (Abyss task + project statuses from Abyss Tasks settings). No plugin code, no version bump.
- Target: Proposed cases `UX-ABYSS-STATUS-SRC-*` and a settings-shape note. **Not DoR** until the owner confirms overlay, fallback, and project → TickTick entity.
- Actions log: Read public Abyss Tasks **2.3.0** `taskStatuses` / `projects.statuses` (no vault `data.json` this session). Wrote `docs/pilot/UX-ABYSS-STATUS-SRC.md`. Catalog + TEST_PLAN stubs **not run**. `PO_STATUS.md` row P1 **not DoR**.
- Validation: Docs only. `npx vitest run` / `npm run build` not required (no behavior change).
- Problems: (a)(b)(c) still open (`open`). Pilot file not re-read (`open`).
- To Be Done: Owner answers; then a developer may add failing tests. `GTD_ARRAY_KEYS` vs `statusListMappings` is a child engineering note, not this DoR.
- References: `docs/pilot/UX-ABYSS-STATUS-SRC.md`, `ABYSS_FIRST_CASES.md`, #185

### Iteration 2026-10-27 15:25 UTC

- Context: Owner merged #182; post-merge install + prove-twice for status→list (no tag/release).
- Target: UX-STATUS-MAP-1 / -2 live **pass** ×2 on tip; tip-vs-**2.0.94**-tag mapping clarified in evidence.
- Actions log: Fetched tip `41d734c`; built/installed **2.0.94** label into pilot; set `statusListMappings` + TTS-WIP; Synchronize A `[!]` then B `[/]`; MCP verified projectIds; wrote `16-status-map-prove.md`; restored dropped AF case rows; updated INDEX / TEST_PLAN / AF log / #181 note.
- Validation: A `…57c8` on TTS-nextAction; B `…57c9` on TTS-WIP; lines stayed in `00 Inbox/abyss-active.md`.
- Problems: Merge #182 had dropped UX-STATUS-MAP-* rows from `ABYSS_FIRST_CASES.md` (`resolved` in docs PR). MCP showed garbled `-tatu-in-progre-` tag on B (`open` — statusMappings side path).
- To Be Done: Owner bump/release when ready; remaining MAP-3/4/PULL; Abyss custom `?`/`=`/`~`.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/16-status-map-prove.md`, PR #182, `CHANGELOG.md`

### Iteration 2026-10-27 15:10 UTC

- Context: Owner go on Abyss checkbox-status → TickTick list map (SoT: symbol); `#gtd/*` must not drive lists.
- Target: `statusListMappings`; cases UX-STATUS-MAP-*; TTS-WIP created; AF-5 documented as legacy when map empty.
- Actions log: Added `src/statusListMapping.ts`; wired convertLineToTask/ToLine + strip stage tags; Settings UI; pilot `syncedLists`+map; cases/TEST_PLAN/AF-CHECKBOX doc.
- Validation: `npx vitest run` → 800 passed (114 files); `npm run build` OK. Pilot smoke **not run** until build installed.
- Problems: Abyss customs `?`/`=`/`~` and rename `!`→next still owner vault steps (`open`).
- To Be Done: Merge PR; install build; pilot prove `[!]`+`[/]`; Abyss custom statuses on pilot.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/14-task-status-to-list-map.md`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`

# Changelog

### Iteration 2026-10-27 10:00 UTC

- Context: Owner merged #179; asked post-merge install, pilot stub cleanup, and prove-twice (no release/tag).
- Target: UX-STUB-1 / BUG-LIST-STUB-RECREATE live **pass** ×2 on tip; evidence under UX-OBS-TT-SOAK.
- Actions log: Fetched tip `343284e`; built **2.0.94**; installed to pilot `tickticksync-abyss`; deleted live+parked `TTS-*.md` stubs; Synchronize ×2 (prove2 after inbox touch); wrote `08-stub-cleanup-prove.md`; updated INDEX / cases / TEST_PLAN.
- Validation: Prove1 write-trace `in-sync` @ 09:54:49Z, no TickTick stub recreate; Prove2 `checkPoint` advanced, write-trace grew, stubs still absent; project notes + `30 Tasks/301…` kept.
- Problems: `syncRunning` sticky after CLI sync (`mitigated` — clear via eval; does not recreate stubs). Dexie parked-row dump not probed (`open` optional).
- To Be Done: Merge docs PR; optional Dexie check; Decision #1 Abyss ignore still owner.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/08-stub-cleanup-prove.md`, PR #179, `CHANGELOG.md`

### Iteration 2026-10-27 09:45 UTC

- Context: Owner «избавляться от костылей» after UX soak — list stubs under `TickTickTasksFilePath` and Dexie recreate into `zz-parked-*` (`07-ticktick-folder-stubs.md`).
- Target: UX-STUB-1 + BUG-LIST-STUB-RECREATE — Abyss/GTD path stops creating/maintaining empty `TTS-*.md` mirrors; parked Dexie paths drop instead of banner recreate.
- Actions log: Cases in `ABYSS_FIRST_CASES.md`; `listStubFilesEnabled` / `isParkedVaultPath` in `syncScope.ts`; gated `ProjectSyncService`, `ensureProjectFilesExist`, `getFilepathForProjectId`, pull fallback; unit tests; TEST_PLAN section.
- Validation: `npx vitest run` 790 passed (113 files). `npm run build` OK.
- Problems: Existing live stubs / parked vault trees still on disk until owner deletes; pilot live prove **not run**.
- To Be Done: Merge PR; owner deletes `30 Tasks/TickTick/TTS-*.md` and `zz-parked-17/…` stubs on pilot after install; optional Dexie check that parked rows are gone after one Synchronize.
- References: `ABYSS_FIRST_CASES.md` UX-STUB-1 / BUG-LIST-STUB-RECREATE, `TEST_PLAN.md`, `docs/pilot/results/UX-OBS-TT-SOAK/07-ticktick-folder-stubs.md`, `CHANGELOG.md`

### Iteration 2026-10-27 09:32 UTC

- Context: Owner asked why pilot has `30 Tasks/TickTick` (and `zz-parked-*` twins); soak flagged stub recreation noise.
- Target: Short evidence note — purpose of list stubs, inventory, duplicates vs Abyss project notes, options; no plugin code.
- Actions log: Inventoried vault `TickTick` dirs / `TTS-*.md`; traced `TickTickTasksFilePath` + `checkProjectRename` / `ensureProjectFilesExist`; correlated pilot-17 parked orphans + journal recreate; wrote `07-ticktick-folder-stubs.md`; INDEX row 7 → done.
- Validation: 2 `TickTick` dirs (live + parked); live 6 stubs almost empty; parked 5 stubs from sync `2.0.94`; settings `TickTickTasksFilePath=30 Tasks/TickTick`, scheme on, `newTasksFile` empty.
- Problems: Dexie still maps some list files under `zz-parked-17/…` so delete-without-DB-cleanup recreates them (`open` — addressed in 09:45 iteration).
- To Be Done: Stop-creating implemented in follow-on iteration (UX-STUB-1).
- References: `docs/pilot/results/UX-OBS-TT-SOAK/07-ticktick-folder-stubs.md`, `INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-27 08:53 UTC

- Context: UX-OBS-TT-SOAK synthesis flagged P0 Abyss `taskIgnoreQuery: #ticktick` vs TTS note/line `#ticktick`; owner asked decision brief #1.
- Target: Evidence-only product brief — intent, mechanism, options A–E, recommendation; no plugin code change.
- Actions log: Read pilot Abyss `data.json` (ignore + membership + inbox `#inbox`); traced `stampSourceTags` / `renderProjectNote` / line `addTickTickTag`; skimmed soak 01a–05 + `ABYSS_FIRST_PLAN` §3.1 + CHANGELOG Option B; wrote `06-decision-ticktick-vs-abyss.md`; INDEX row 6 → done.
- Validation: Brief distinguishes SyncTag / syncMarkerTag / note provenance; Option B supersession documented; recommendation A(+D) now, B later.
- Problems: Pilot still has leftover Option B ignore while Inbox is already tag `#inbox` (`open` until owner applies A).
- To Be Done: Owner picks A/B/C/D; if A — clear ignore on pilot and smoke Abyss create on TT-origin note ×2.
- References: `docs/pilot/results/UX-OBS-TT-SOAK/06-decision-ticktick-vs-abyss.md`, `INDEX.md`, `ABYSS_FIRST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-26 17:40 UTC

- Context: Owner asked release after the #63 product-risk slices landed on tip past tagged **2.0.93**.
- Target: Bump **2.0.94**; tag after bump PR merges (no retag of 2.0.93).
- Actions log: `npm version 2.0.94`; ships #173 GAP-COMMENT-EDIT (PUT comments), #176 RISK-PULL-WINS-LOCAL (vault rewrite on local LWW), #177 RISK-DUAL-STORE (drift count + warn, no repair). #171 release-gate Actions encode was not in the 2.0.93 notes (that tag is NOTE-BODY-2 + Notebook MVP only).
- Validation: Version files = 2.0.94. `npx vitest run` 778 passed (112 files). `npm run build` OK (`dist/manifest.json` 2.0.94, `styles.css` present). `TAG=2.0.94` version script pass; `v` prefix rejected. No tag pushed.
- Problems: Live comment PUT, LWW vault rewrite, and dual-store warning are **not run** on the pilot. #63 stays open for the owner.
- To Be Done: Merge bump PR; tag **2.0.94** once on that tip; BRAT. Do not retag **2.0.93**.
- References: #63, #171, #173, #174, #175, #176, #177, `CHANGELOG.md`

### Iteration 2026-10-26 17:30 UTC

- Context: [#175](https://github.com/semyon-alekseev-noveo/tt-sync/issues/175) RISK-DUAL-STORE. First slice is a sync-time count. Parent #63 stays open. #174 / #176 LWW behavior is unchanged.
- Target: On the file pass, count three drifts for non-deleted tasks and `log.warn` once when any count is above zero. Task body stays in Dexie `tasks`. `files` stays path + `defaultProjectId`. `TickTickTasks` is still built from `tasks.file` and is not stored.
- Actions log: `assessDualStoreDrift` counts (1) `tasks.file` set and that path missing from the `files` table, (2) blank `tasks.file` while a note has `%%[ticktick_id:: <24hex>]%%`, (3) that marker only in a different file. `runSyncFilesPass` logs the line before duplicate-line cleanup. It uses the note texts that pass already read and the unfiltered `files` keys. All three zero: no warning. No write.
- Validation: `RISK-DUAL-STORE` failed first (`@/sync/dualStoreDrift` missing), then passed. `npx vitest run` 778 passed (112 files), including `GAP-COMMENT-EDIT` and `RISK-PULL-WINS-LOCAL`. `npm run build` OK. `npm run check:cycles` and `npm run check:sizes` OK. Pilot **not run**.
- Problems: No auto-repair, so the same counts return on the next sync. Deleted tasks, loose `ticktick_id::` fragments, non-24-hex ids, frontmatter `ticktick_id`, orphan markers, and a registered file whose marker is simply absent are not counted. A second copy is not counted when `tasks.file` also contains the marker. One task can increment both file-missing and marker-mismatch. A failed `getAllFileMetadata` returns `{}` and then every set `tasks.file` looks like file-missing. TECH-START-1 ([#86](https://github.com/semyon-alekseev-noveo/tt-sync/issues/86)) is unchanged.
- To Be Done: Owner merges. Pilot on `<pilot-vault>` is **not run**. #63 and #174 stay as they are.
- References: #175, #63, `PO_STATUS.md`, `TEST_PLAN.md`

### Iteration 2026-10-26 17:00 UTC

- Context: [#174](https://github.com/semyon-alekseev-noveo/tt-sync/issues/174) RISK-PULL-WINS-LOCAL. Owner approved the vault rewrite on a local LWW win. Bookkeeping `modifiedTime` vs a dirty flag stays out of scope.
- Target: When `resolveTaskConflict` picks local, Dexie keeps that task body. If the vault line hash differs, rewrite the line from the local task. The losing remote title, status, and content stay out of the note.
- Actions log: `pullFromTickTick` marks a local win. `vaultLineBehindTask` treats a hash mismatch on that win as a rewrite (`local-lww-rewrite`), not a sticky local edit. `NewFileMap.updateTask` uses `localLwwRewriteBase` so a stale `- >` is replaced by the local `content`. `modifiedTime` comparison is unchanged.
- Validation: `RISK-PULL-WINS-LOCAL` failed first (no vault write; merge kept `remote body`), then passed. `npx vitest run` 769 passed. `npm run build` OK. `npm run check:cycles` and `npm run check:sizes` OK. Pilot **not run**.
- Problems: A bookkeeping `modifiedTime` (push sets it to now) can still beat a real TickTick edit and, on that win, the vault line now follows the local body. Dirty flag still open (`docs/TICKTICK_DELTA_API.md` §3.2). Comment probe is skipped on the rewrite pass; the next sync compares the new hash. RISK-DUAL-STORE ([#175](https://github.com/semyon-alekseev-noveo/tt-sync/issues/175)) not in this PR.
- To Be Done: Owner merges. Pilot on `<pilot-vault>` when someone can run it. Do not close #174 from this PR.
- References: #174, #63, `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`

### Iteration 2026-10-26 13:50 UTC

- Context: [#63](https://github.com/semyon-alekseev-noveo/tt-sync/issues/63) product-risk triage after PERF (#62 closed). One code slice: comment edit.
- Target: GAP-COMMENT-EDIT uses `PUT /project/{pid}/task/{tid}/comment/{cid}` with `{ title }` when the edit is unambiguous. Other three items stay deferred with written reasons.
- Actions log: `Tick.updateTaskComment` + `syncAbyssCommentsToTickTick` PUT for one vault-origin key change and for a linked title mismatch. PUT without an id falls back to delete+add. `origin: remote` is not overwritten. Two key changes in one sync are not paired. Perf counter names the PUT `updateTaskComment`.
- Validation: New `GAP-COMMENT-EDIT` tests failed before the PUT (update call count 0), then passed. `npx vitest run` 766 passed. `npm run build` OK. Live TickTick.com PUT **not run**. Pilot id-leak re-scan **not run**.
- Problems: RISK-PULL-WINS-LOCAL still drops a losing remote and does not rewrite a lagging vault line (`proposed`, not coded). RISK-DUAL-STORE detection not coded (invariant: task body only in `tasks`; `files` is path + default project). BUG-TICKTICK-ID-LEAK junk already stored in TickTick still needs a manual edit. `api/index.ts` is close to the 30 KB size cap.
- To Be Done: Owner decides the LWW proposal and whether to close #63. Child issues hold the two deferred code items. Live PUT on `<pilot-vault>` when someone can run it.
- References: #63, #173, #174, #175, `docs/TICKTICK_DELTA_API.md` §2.1, dida-cli `internal/webapi/comments.go`, `CHANGELOG.md`

### Iteration 2026-10-26 13:22 UTC

- Context: [#30](https://github.com/semyon-alekseev-noveo/tt-sync/issues/30) PROC-RELEASE-GATE — manual policy from PR #57; Actions still published red tests (**2.0.59**), unmerged branches (**2.0.75/76/77**), and the same tag twice (**2.0.78**).
- Target: `release.yml` fails closed on those cases; docs describe the gate and BRAT pilot vs live tracks. No plugin runtime change. #20 stays closed (no feature freeze). #30 stays open for the owner.
- Actions log: Release job `test` matches `ci.yml` and `release` needs it. Ancestor check on `origin/abyss-mapping` (skip only for `workflow_dispatch` with pre-release checked). `scripts/check-release-version.sh` before the zip; `dist/manifest.json` is not rewritten from the tag. Existing GitHub Release or a tag on another commit fails the job; `overwrite_files: false`.
- Validation: `npx vitest run` 760 passed; `npm run build` OK (`dist/manifest.json` 2.0.93, `styles.css` present). Version script: `TAG=2.0.93` pass; mismatch, `v` prefix, newline, and missing `versions.json` key fail. No tag pushed. Branch protection not changed (token HTTP 403 on read; ruleset list empty).
- Problems: Required check `CI / test` on `abyss-mapping` is still an owner click. BRAT **latest** includes pre-releases, so the live vault must stay frozen. Deleting a Release and force-moving the tag still publishes.
- To Be Done: Owner merges; optionally adds the ruleset in `docs/github-issues/30-proc-release-gate.md`; then closes #30. Actions rows in `TEST_PLAN.md` stay **not run** until someone pushes a bad tag or a real release on purpose.
- References: #30, `DEV_FLOW.md`, `docs/BRAT_INSTALL.md`, `.github/workflows/release.yml`

### Iteration 2026-10-26 10:19 UTC

- Context: Owner asked release after NOTE-BODY-2 + Notebook MVP live on tip past **2.0.92**.
- Target: Bump **2.0.93**; tag after bump PR merges (no retag of 2.0.92).
- Actions log: `npm version 2.0.93`; ships #165 BODY-2, #166/#167 Notebook MVP, live evidence #168/#169.
- Validation: Version files = 2.0.93; gate already green on tip.
- Problems: - No changes
- To Be Done: Merge bump PR; tag **2.0.93** on tip; BRAT.
- References: #152, #159, `CHANGELOG.md`

### Iteration 2026-10-26 10:12 UTC

- Context: Owner go live FEAT-NOTEBOOK-MVP-1 after #166/#167 tip.
- Target: Opt-in TT NOTE → `TickTick Notebook/` create+update prove ×2.
- Actions log: Tip deploy; `syncNotebook=true`; MCP NOTES A/B; sync create+update; evidence `166-mvp-…`; restore opt-in **off**.
- Validation: A/B files with `ticktick_id` + UPDATED bodies; no checkbox leak.
- Problems: - No changes
- To Be Done: Merge evidence PR; leave #159 open for bi-di.
- References: #159, `docs/pilot/results/FEAT-NOTEBOOK/166-mvp-tt-to-vault-live.md`, `CHANGELOG.md`

### Iteration 2026-10-26 10:02 UTC

- Context: Owner go live BODY-2 prove ×2 after #165/#167 on tip.
- Target: TT body → Abyss `- >` on pilot; close #152 when evidence lands.
- Actions log: Tip deploy; align reset; MCP prove markers round1+2 on A/B; `03-live-body2-tip.md`.
- Validation: Vault A/B `- >` = `note-body-2-prove-*-100104` then `note-body-2-prove2-*-ROUND2`.
- Problems: - No changes
- To Be Done: Merge evidence PR; close #152; Notebook MVP live (#159).
- References: #152, `docs/pilot/results/NOTE-BODY/03-live-body2-tip.md`, `CHANGELOG.md`

### Iteration 2026-10-26 09:52 UTC

- Context: CI `check:cycles` failed after #166 — `notebookVault` pulled settings/db into phases.
- Target: Break new cycles without allowlist growth.
- Actions log: `syncNotebooksToVault(app, notes, options)`; call from VaultSyncCoordinator; phase no longer imports notebookVault.
- Validation: `node scripts/check-import-cycles.mjs` OK (118); vitest 760; build OK.
- Problems: - No changes
- To Be Done: Merge #167.
- References: #159, #166, #167, `CHANGELOG.md`

### Iteration 2026-10-26 09:39 UTC

- Context: BODY-2 live fail — title pulled, Abyss `- >` stayed; `__baseContent` was post-pull Dexie content.
- Target: TT body → vault `- >` on pull (NOTE-BODY-2); keep #152 open until live prove×2.
- Actions log: `preMergeNoteBase` remember on pull / take in persist; clear on prepare; unit `noteBody2AbyssPull.test.ts`.
- Validation: `npx vitest run` 755; `npm run build` OK.
- Problems: Live BODY-2 still **not re-proven** after fix (`open`).
- To Be Done: Live BODY-2 ×2 on pilot; then Notebook MVP (#159).
- References: #152, `src/sync/preMergeNoteBase.ts`, `CHANGELOG.md`

### Iteration 2026-10-26 08:51 UTC

- Context: Owner go NOTE-BODY live + release + FEAT-NOTEBOOK spike after #162/#163 merge.
- Target: Live BODY-1/2/wipe; bump **2.0.92**; spike NOTE CRUD evidence.
- Actions log: Live tip prove; `02-live-tip.md`; FEAT-NOTEBOOK spike; version 2.0.92 files.
- Validation: BODY-1 + wipe **pass** ×2; BODY-2 **fail** (Abyss `- >` not pulled); NOTE create/update via MCP.
- Problems: BODY-2 open — keep #152 open (`open`).
- To Be Done: Merge bump PR; tag **2.0.92** on tip; BODY-2 implement; Notebook MVP.
- References: #152, #159, `CHANGELOG.md`

### Iteration 2026-10-26 08:05 UTC

- Context: Tip after #66 main extract broke Synchronize: `this.waitForObsidianSync is not a function`.
- Target: Restore calls to imported `waitForObsidianSync(this.app)` so tip sync runs again.
- Actions log: Fixed `onload` + `scheduledSynchronization` in `main.ts`; redeployed tip; eval sync `ok:true`.
- Validation: tip probe `_tip160-probe2.json` ok; Notebook NOTES A/B still present after real tip sync.
- Problems: Earlier tip “live prove” for #160 was invalid while sync was dead (`resolved`).
- To Be Done: Push fix on PR #162; merge.
- References: #160, PR #162, `CHANGELOG.md`

### Iteration 2026-10-26 07:30 UTC

- Context: Owner go on #160 BUG-NOTEBOOK-NO-DELETE before live NOTE-BODY / FEAT-NOTEBOOK.
- Target: Guard vault→TT deletes for Notebook; unit + live prove×2; PR into abyss-mapping.
- Actions log: `notebookGuard.ts`; TaskDeletionHandler orphan/file-missing/`deleteTasksByIds` skips; unit tests; pilot fixtures A/B/C; docs.
- Validation: `npx vitest run` 752; `npm run build` OK; live NOTES `…d5a5`/`…f29e` survived `tts-sync` ×2.
- Problems: FEAT-NOTEBOOK #159 still open; NOTE-BODY live still **not run**.
- To Be Done: Merge #160 PR; optional NOTE-BODY live; then #159 spike.
- References: #160, `docs/pilot/results/BUG-NOTEBOOK-NO-DELETE/160-notebook-no-delete.md`, `CHANGELOG.md`

### Iteration 2026-10-26 07:15 UTC

- Context: Owner asked Notebook as M–L product work + no-delete bug; then live project soak.
- Target: Issues + brief; re-prove AF-2/3/4 on 2.0.91 pilot.
- Actions log: #159 FEAT-NOTEBOOK; #160 BUG-NOTEBOOK-NO-DELETE; `NOTEBOOK.md`; AF-2/3/4 live pass.
- Validation: Obsidian `tts-sync` + MCP; evidence `162-af2-af3-af4-tip-2.0.91.md`.
- Problems: #160 / #159 still open (implement later).
- To Be Done: Implement #160 guard; optional NOTE-BODY live; merge docs PR #161.
- References: #159, #160, PR #161, `CHANGELOG.md`

### Iteration 2026-10-26 05:40 UTC

- Context: Owner reported second Synchronize cleared TickTick note during NOTE-BODY try.
- Target: Fix BUG-NOTE-BODY-WIPE — incidental push must not POST empty body.
- Actions log: detect both-side notes; preserve content/desc; Abyss delimiter guard; unit tests.
- Validation: `npx vitest run src/test/bugNoteBodyWipe.test.ts` pass; full suite this PR.
- Problems: Live re-prove still needed (`open`).
- To Be Done: Live prove×2 on pilot; prefer `- >` body under `abyssTasksFormat`.
- References: `detect.ts`, `push.ts`, #152

### Iteration 2026-10-26 05:15 UTC

- Context: Owner asked NOTE-BODY after #66 close; issue #152.
- Target: Record §5 working answers; unit-prove BODY-1/2; no code unless fail.
- Actions log: `noteBody.upstream.test.ts`; brief/PO/TEST_PLAN; `docs/pilot/results/NOTE-BODY/`.
- Validation: `npx vitest run` 742; `npm run build` OK.
- Problems: Live pilot BODY-1/2 still **not run** (`open`); then BUG-NOTE-BODY-WIPE found live.
- To Be Done: Live Synchronize on `<pilot-vault>`; close #152 after live pass.
- References: `docs/pilot/NOTE-BODY.md`, #152

### Iteration 2026-10-26 05:05 UTC

- Context: Owner merged #156; #66 modularization DoD complete on tip.
- Target: Mark #66 closed in PO/INDEX; keep TECH-API-1 live risk in PO.
- Actions log: INDEX A–G landed; PO TECH-CIRC resolved; comment + close #66.
- Validation: `check:sizes` (0); `check:cycles` OK on `abyss-mapping` tip.
- Problems: No changes.
- To Be Done: Next backlog from PO (NOTE-BODY / #63 / TECH-START-1).
- References: #66, PR #154–#156, `CHANGELOG.md`

### Iteration 2026-10-26 05:00 UTC

- Context: Continue #66 after #155 — last size exception was `main.ts`.
- Target: Extract settings migrate / Sync wait / commands; `main.ts` ≤30 KB; empty exceptions.
- Actions log: `waitForObsidianSync`, `settingsDataMigrate`, `settingsVaultMigrate`, `pluginCommands`; drop dumpDB; docs/TEST_PLAN.
- Validation: `check:sizes` (0); `check:cycles`; vitest 738; build OK.
- Problems: No changes.
- To Be Done: Owner merge; close #66 DoD (TECH-API-1 live risk stays in PO).
- References: `66-slice-g-main-extract.md`, #66

### Iteration 2026-10-26 04:50 UTC

- Context: Continue #66 after #154 — drop `api/index` size exception.
- Target: Extract Tick session HTTP + comment helpers; `api/index.ts` ≤30 KB.
- Actions log: `tickHttp.ts`, `taskComments.ts`; thin `makeRequest`; shrink exceptions; docs/TEST_PLAN.
- Validation: `check:sizes` (1 exception); `check:cycles` OK; `npx vitest run` 738; `npm run build` OK.
- Problems: `main.ts` still excepted (`open`).
- To Be Done: Owner merge; optional main extract or keep exception + close #66 DoD.
- References: `66-slice-f-api-http-extract.md`, #66

### Iteration 2026-10-26 02:52 UTC

- Context: Continue #66 — drop `fileOperation` size exception.
- Target: Extract persist + task sort into vault-pull; FO ≤30 KB.
- Actions log: `persistTasksToFile.ts`, `taskSort.ts`; shrink exceptions; docs.
- Validation: `check:sizes` (2 exceptions); vitest 738; build OK.
- Problems: Two production files still excepted (`open`).
- To Be Done: Owner merge PR #154; further extract on seam.
- References: `66-slice-e-file-operation.md`, #66

### Iteration 2026-10-26 02:45 UTC

- Context: Continue #66 — drop `VaultSyncCoordinator` size exception.
- Target: Extract vault-line/comment reconcile; VSC ≤30 KB.
- Actions log: `sync/vault-pull/vaultLineBehind.ts`; update vaultCommentBehind tests; shrink exceptions.
- Validation: `check:sizes` (3 exceptions); `check:cycles`; `npx vitest run` 738; `npm run build` OK.
- Problems: Three production files still excepted (`open`).
- To Be Done: Owner merge PR #154; further extract on seam.
- References: `66-slice-d-vault-line-behind.md`, #66

### Iteration 2026-10-26 02:40 UTC

- Context: Continue #66 — god-class still over 30 KB; DoD size CI deferred.
- Target: Extract `checkDataBase`; get `services/index.ts` ≤30 KB; wire `check:sizes`.
- Actions log: `checkDatabase.ts`; thin wrapper; `file-size.exceptions.json` + CI; docs/TEST_PLAN.
- Validation: `check:sizes` OK; `check:cycles` OK; `npx vitest run` 738 pass; `npm run build` OK.
- Problems: Four production files still excepted (`open` — extract on seam).
- To Be Done: Owner merge PR #154; further extract when a seam is needed.
- References: `src/services/checkDatabase.ts`, `66-slice-c-checkdatabase.md`, #66

### Iteration 2026-10-25 16:25 UTC

- Context: Continue #66 after slice A (timed `vaultDeletion` / syncFiles extract).
- Target: Phase 1→2 same lock; separate `timePhase('vaultDeletion')`; shrink `TickTickService`.
- Actions log: `syncFilesPass.ts`; thin `syncFiles`; store-port dedupe; guard test; docs/TEST_PLAN.
- Validation: `npx vitest run` 737 pass; `npm run build`; `check:cycles` OK.
- Problems: `services/index.ts` still ~41 KB (`open` — further extract later).
- To Be Done: Push onto PR #154; owner merge.
- References: `src/sync/phases/syncFilesPass.ts`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/66-slice-b-vault-deletion.md`, #66

### Iteration 2026-10-25 16:15 UTC

- Context: Owner assigned [#66](https://github.com/semyon-alekseev-noveo/tt-sync/issues/66) after modularity check (post-#31).
- Target: Slice A — TECH-API-1 playbook/contract, CI cycle allowlist, record 30 KB exceptions; no sync behavior change.
- Actions log: `DateHolder` extract; `TECH_API_BREAKAGE.md` + contract tests; `check-import-cycles` + allowlist (134→108); CI step; SYNC_MODULARIZATION / PO / TEST_PLAN.
- Validation: `npm run check:cycles` OK (108); `npx vitest run` 736 pass; `npm run build` OK.
- Problems: God-class / timed `vaultDeletion` still open on #66 (`open`).
- To Be Done: PR into `abyss-mapping`; later PR for vaultDeletion or further extract when a seam is needed.
- References: `docs/TECH_API_BREAKAGE.md`, `docs/import-cycles.allowlist.json`, `CHANGELOG.md`, #66

### Iteration 2026-10-25 16:10 UTC

- Context: Owner updated to **2.0.91**; asked for live regression after fork/notes discussion.
- Target: AF-5, NOTE-L3b×2, AF-GTD-STAGE-MOVE, AF-6, AF-7 on pilot; record honest DEL skip.
- Actions log: Seed `REG91-*-160427` in `abyss-active.md`; CLI sync + MCP verify; evidence `REGRESSION-2.0.91/`.
- Validation: AF-5/GTD/NOTE/AF-6/AF-7 **pass**; DEL-1/3 **not run** (modal).
- Problems: New-task create rate ~2–3 ids per sync (`mitigated` — re-sync).
- To Be Done: Owner/agent DEL-1 Confirm + DEL-3 Cancel when modal available; optional NOTE-BODY scope.
- References: `docs/pilot/results/REGRESSION-2.0.91/`, `CHANGELOG.md`


### Iteration 2026-10-25 14:35 UTC

- Context: PO asked to ship `type/*`→`gtd/*` then release.
- Target: AF-GTD-PREFIX auto-migrate + **2.0.91** for BRAT (#144/#146 + prefix).
- Actions log: `migrateTypeStagePrefixToGtd` on settings check; UI placeholders; cases/tests → `gtd/`; bump manifest/package/versions.
- Validation: `npx vitest run` + `npm run build`; pilot migrate on tip deploy.
- Problems: Unsynced lines without id not rewritten (`mitigated` — documented).
- To Be Done: Merge PR; tag `2.0.91` on `abyss-mapping` tip (PROC-RELEASE-GATE).
- References: `src/settingsMigration.ts`, `CHANGELOG.md`, AF-GTD-PREFIX

### Iteration 2026-10-25 14:28 UTC

- Context: PO: keep Option A; independence from Abyss; plan stage prefix `type/*`→`gtd/*`.
- Target: Record decisions; Tasks-plugin note; backlog AF-GTD-PREFIX; close #147.
- Actions log: STAGE-REPLACE §4/§7; `AF-GTD-PREFIX.md`; catalog + PO_STATUS; PR #149.
- Validation: docs-only.
- Problems: None.
- To Be Done: Optional 2.0.91; schedule prefix migration when owner wants.
- References: `docs/pilot/AF-GTD-PREFIX.md`, `CHANGELOG.md`, #147, #149

### Iteration 2026-10-25 14:06 UTC

- Context: Owner asked whether the dual-stage conflict toast can apply only for DnD; toast was scary noise on expected Option A rewrite.
- Target: No Notice for rival `#type/*` stages; keep Notice for checkbox↔status mismatches.
- Actions log: `convertToTask` filters `statusLost` for Notice; stage exclusivity → `log.debug` only.
- Validation: `npx vitest run` on fix branch.
- Problems: None.
- To Be Done: PR into `abyss-mapping`; optional tip redeploy (no BRAT bump required for toast-only).
- References: `src/taskParser/convertToTask.ts`, `CHANGELOG.md`, #144

### Iteration 2026-10-25 13:47 UTC

- Context: On **2.0.90** pilot, GTD stage DnD needed full Synchronize; after check the new stage chip was dropped (Abyss tag order ≠ “last wins”).
- Target: Mover-wins stage routing; surgical vault rewrite; open-note Abyss push without only full sync.
- Actions log: `pickWinningStageTag` (list ≠ Dexie); `rewriteLineExclusiveStage` in push; Abyss `vault.modify` debounce 1.2s; cases/TEST_PLAN.
- Validation: focused + full `npx vitest run` / `npm run build` on fix branch.
- Problems: Live re-prove×2 still needed after deploy (`open`).
- To Be Done: PR into `abyss-mapping`; pilot prove×2 waiting↔next both directions.
- References: `src/listMapping.ts`, `CHANGELOG.md`, #137

### Iteration 2026-10-25 13:30 UTC

- Context: Owner asked for a release after AF-GTD-TAG-ADD (#140/#141) and docs #142 on `abyss-mapping`.
- Target: Bump **2.0.90** for BRAT; tag after this PR merges (PROC-RELEASE-GATE #30).
- Actions log: `manifest` / `package` / `versions.json` → 2.0.90; point PO install to tip release after tag.
- Validation: `npx vitest run` + `npm run build` on bump branch.
- Problems: None.
- To Be Done: Owner merges bump PR; tag `2.0.90` on merged `abyss-mapping` tip once.
- References: `manifest.json`, `CHANGELOG.md`, #137, #140, #141

### Iteration 2026-10-25 12:35 UTC

- Context: [#141](https://github.com/semyon-alekseev-noveo/tt-sync/pull/141) merged; [#137](https://github.com/semyon-alekseev-noveo/tt-sync/issues/137) closed.
- Target: Mark AF-GTD-TAG-ADD resolved in PO snapshot after Option A + hash-stuck + prove×2.
- Actions log: Update `PO_STATUS.md` / `PROJECT_STATE.md`; comment on #137 with merge tip `bd5f6c1`.
- Validation: Docs-only; evidence already in `ABYSS-NEST-GTD/140-…`.
- Problems: None (`resolved`).
- To Be Done: Optional BRAT release bump when owner wants #140+#141 on releases.
- References: `PO_STATUS.md`, `CHANGELOG.md`, #137, #141

### Iteration 2026-10-25 12:25 UTC

- Context: After #140 merge, pilot dual-stage line stuck: `lineHash` matched but TT list stayed nextAction.
- Target: Hash-unchanged path must still push when dual stage tags or list≠Dexie (AF-GTD-TAG-ADD).
- Actions log: `stageNeedsPushDespiteHash` + skip early-return in `TaskModificationScan`.
- Validation: unit helpers; pilot prove×2 **pass** (`…65b2`, `…7c37` → waitingFor + single stage tag).
- Problems: Residual hash-stick after skipped list move (`resolved` in tip).
- To Be Done: Merge hotfix PR; then close #137.
- References: `src/sync/vault-push/taskModification/scan.ts`, `CHANGELOG.md`, #137

### Iteration 2026-10-25 12:05 UTC

- Context: Owner wants tag DnD Inbox↔Next fixed; checkbox-status GTD parked as alternate.
- Target: **AF-GTD-TAG-ADD** Option A — last mapped stage wins list; vault rewrite to one stage tag (#137).
- Actions log: `listForTags` / `pickLastStageTag` last-wins; `abyssTagConflicts` keep last; push `__exclusiveStageRewrite` → `synchronizeToVault`; park doc `AF-CHECKBOX-STATUS-GTD.md`.
- Validation: `npx vitest run` → **728** passed; `npm run build` ok. Pilot prove×2 **not run**.
- Problems: Live vault rewrite after Abyss DnD still needs pilot (`open`).
- To Be Done: PR into `abyss-mapping`; pilot prove×2; then close #137.
- References: `src/listMapping.ts`, `docs/pilot/AF-CHECKBOX-STATUS-GTD.md`, `CHANGELOG.md`, #137

### Iteration 2026-10-25 06:05 UTC

- Context: Owner asked whether GTD is TT-only; formalize Abyss nest + tag-tree stage cases; pilot on Thinkpad-tts-test (not Step 8 live vault).
- Target: Catalog **AF-NEST-1** / **AF-GTD-TAG-ADD**; record honest pilot; analysis for stage-replace UX.
- Actions log: Cases + `TEST_PLAN`; seed/nest/dual-tag on `abyss-active.md`; MCP verify; evidence `ABYSS-NEST-GTD/`.
- Validation: AF-NEST-1 **pass** (child `parentId` set); AF-GTD-TAG-ADD **fail** vs desired (dual tags; stayed nextAction).
- Problems: Abyss tag-tree add does not replace GTD stage (`open` product gap).
- To Be Done: Owner picks stage-replace option A–D in evidence analysis; optional GH issue.
- References: `docs/pilot/results/ABYSS-NEST-GTD/137-af-nest-gtd-pilot.md`, `CHANGELOG.md`

### Iteration 2026-10-25 05:12 UTC

- Context: [#135](https://github.com/semyon-alekseev-noveo/tt-sync/pull/135) merged; owner asked to close [#32](https://github.com/semyon-alekseev-noveo/tt-sync/issues/32) SEC-CREDS-1.
- Target: Record `tp_…` revoke + live vault auth decision; add Step 8.0 credentials gate; close #32.
- Actions log: Update `ABYSS_FIRST_PLAN.md` 8.0, `PO_STATUS.md`, `PROJECT_STATE.md`, `TODO.md`, issues INDEX; no code change.
- Validation: Docs-only; checklist items for revoke + autologin decision covered.
- Problems: None (`resolved`).
- To Be Done: Owner merges docs PR; Step 8 live vault still closed until PO call.
- References: `ABYSS_FIRST_PLAN.md`, `CHANGELOG.md`, #32

### Iteration 2026-10-25 04:18 UTC

- Context: [#134](https://github.com/semyon-alekseev-noveo/tt-sync/pull/134) merged; post-merge pilot for [#19](https://github.com/semyon-alekseev-noveo/tt-sync/issues/19).
- Target: Prove×2 that Active Zone repair keeps comments with sibling tasks on tip **2.0.89**.
- Actions log: Deploy tip; `repairAllProjectNotes` on AF-3 (siblings) and AF-2 (Overview→AZ hoist); evidence under `BUG-ACTIVEZONE-COMMENT-SHUFFLE/`; update `TEST_PLAN` / `ABYSS` / `PO_STATUS`.
- Validation: Prove1 pass (comment under each sibling); Prove2 pass (nested hoist keeps comments; not left in Overview).
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; Step 8 live vault remains closed / owner call.
- References: `docs/pilot/results/BUG-ACTIVEZONE-COMMENT-SHUFFLE/19-prove-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 04:07 UTC

- Context: [#133](https://github.com/semyon-alekseev-noveo/tt-sync/pull/133) merged; epic #20 closed; start [#19](https://github.com/semyon-alekseev-noveo/tt-sync/issues/19) Active Zone comment shuffle.
- Target: Failing test **BUG-ACTIVEZONE-COMMENT-SHUFFLE** then fix — comments stay under their sibling tasks on repair/reorder.
- Actions log: Extended `repairProjectNoteTasks` to hoist task+deeper children; tests in `projectScheme.test.ts` / `subtaskOrder.test.ts`; `TEST_PLAN.md`.
- Validation: `npx vitest run` → **726** passed; `npm run build` ok.
- Problems: Pilot vault re-prove **not run** (`open`).
- To Be Done: Owner merges; pilot on project MOC Active Zone; close #19 when pilot recorded or accepted unit-only.
- References: `src/projectScheme.ts`, `CHANGELOG.md`

### Iteration 2026-10-25 04:00 UTC

- Context: [#132](https://github.com/semyon-alekseev-noveo/tt-sync/pull/132) merged (AF-8); run [#76](https://github.com/semyon-alekseev-noveo/tt-sync/issues/76) pre–Step 8 gate rows.
- Target: DEL-3 Cancel, CTX-D2 dirty-tag cleanup, AF-5 Inbox `#type/next` on tip **2.0.89**.
- Actions log: One-session fixtures on `abyss-active.md`; Cancel hook on TaskDeletionModal; MCP verifies; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: DEL-3 TT `…4f` status 0, 0 deletes; CTX-D2 one hashtag; AF-5 on TTS-nextAction.
- Problems: `#inbox` not retained on AF-5 line with `#type/next` (`mitigated` — same as #72; noted in evidence).
- To Be Done: Merge evidence PR; close #76 / consider #20; next [#19](https://github.com/semyon-alekseev-noveo/tt-sync/issues/19).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/76-gate-del3-ctxd2-af5-inbox-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 03:52 UTC

- Context: [#131](https://github.com/semyon-alekseev-noveo/tt-sync/pull/131) merged (AF-7); finish AF rows with AF-8.
- Target: Pilot **AF-8** on tip **2.0.89** — checkbox outside `syncScopeFolders` is not pushed.
- Actions log: Note under `80 Sandbox/`; Synchronize; confirm no id / journal / TT task; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Line unchanged without `ticktick_id`; journal 0; MCP search [].
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; close #75; epic #20 combined gate / #76; then #19.
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/75-af8-out-of-scope-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 03:49 UTC

- Context: [#130](https://github.com/semyon-alekseev-noveo/tt-sync/pull/130) merged (AF-6); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-7.
- Target: Pilot **AF-7** on tip **2.0.89** — TT list move rewrites stage tag on the same vault line.
- Actions log: `#type/next` seed → move to TTS-waitingFor → Synchronize; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Id `6add7baf…`; vault `#type/waiting`; line stayed in `abyss-active.md`.
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; close #74; continue AF-8 (#75).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/74-af7-list-move-tag-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 03:14 UTC

- Context: [#129](https://github.com/semyon-alekseev-noveo/tt-sync/pull/129) merged (AF-5); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-6.
- Target: Pilot **AF-6** on tip **2.0.89** — vault check ↔ TT complete on the same line.
- Actions log: Two throwaway Inbox tasks; vault→TT then TT→vault; MCP complete + Synchronize; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: `6add7356…4c` status 2 after vault `[x]`; `…4d` vault `[x]` after TT complete; no duplicate line.
- Problems: Recurring sub-criterion **not run** (`open` optional soak).
- To Be Done: Merge evidence PR; close #73; continue AF-7 (#74).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/73-af6-complete-both-ways-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 03:05 UTC

- Context: [#128](https://github.com/semyon-alekseev-noveo/tt-sync/pull/128) merged (AF-4); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-5.
- Target: Pilot **AF-5** on tip **2.0.89** — Inbox `#type/next` → TTS-nextAction; line stays put.
- Actions log: Checkbox on `abyss-active.md`; Synchronize; MCP `get_task_by_id`; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Id `6add71c5…` on TTS-nextAction; only path `00 Inbox/abyss-active.md`.
- Problems: None (`resolved`). Prior 2.0.48 project-note partial superseded.
- To Be Done: Merge evidence PR; close #72; continue AF-6 (#73).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/72-af5-type-next-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-25 03:00 UTC

- Context: [#127](https://github.com/semyon-alekseev-noveo/tt-sync/pull/127) merged (AF-3); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-4.
- Target: Pilot **AF-4** on tip **2.0.89** — Active Zone checkbox → TT subtask of the note parent; line stays.
- Actions log: Checkbox on AF-3 project note; sync; MCP `get_task_by_id`; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Task `6add70a0…` `parentId`=`6adcbea8…`; line remains under Active Zone in same note.
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; close #71; continue AF-5 (#72).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/71-af4-active-zone-subtask-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 14:22 UTC

- Context: [#126](https://github.com/semyon-alekseev-noveo/tt-sync/pull/126) merged (AF-2); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-3.
- Target: Pilot **AF-3** on tip **2.0.89** — new `10 Projects/` note with `system/project` → one TTS-Projects parent.
- Actions log: Created `AF-3 pilot obs parent 142000.md`; Synchronize ×2; MCP `get_task_by_id`; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Id `6adcbea8…` on TTS-Projects; tags `obsidian`/`project` only; one journal create; 2nd sync idle.
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; close #70; continue AF-4 (#71).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/70-af3-obs-project-note-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 14:01 UTC

- Context: [#125](https://github.com/semyon-alekseev-noveo/tt-sync/pull/125) merged (AF-1); continue [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20) with AF-2.
- Target: Pilot **AF-2** on tip **2.0.89** — TTS-Projects parent → note under `10 Projects/` with `## Active Zone`.
- Actions log: MCP create `AF-2 pilot parent 135930`; Synchronize; inspect note + TT task; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: Note `10 Projects/AF-2 pilot parent 135930.md` with `ticktick_id` `6adcb9f5…`; Active Zone present; 0 checkboxes in note; TT title unchanged.
- Problems: None (`resolved`).
- To Be Done: Merge evidence PR; close #69; continue AF-3 (#70).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/69-af2-project-parent-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 13:56 UTC

- Context: [#124](https://github.com/semyon-alekseev-noveo/tt-sync/pull/124) merged; epic [#15](https://github.com/semyon-alekseev-noveo/tt-sync/issues/15) closed; start Step 7 AF soak [#20](https://github.com/semyon-alekseev-noveo/tt-sync/issues/20).
- Target: Pilot **AF-1** on tip **2.0.89** — empty `syncedLists` writes no TickTick tasks into the vault.
- Actions log: Emptied pilot `syncedLists`; Synchronize; compared markers/journal; restored TTS-* lists; evidence under `STEP7-AF-PILOT-SOAK/`.
- Validation: 0 new ids; md **730** held; 0 `tt->obs` for sync `sync-mvmgnuva-…`; TTS-Inbox still had undone tasks.
- Problems: Sync also logged some `obs->tt` moves (`mitigated` — out of AF-1 scope).
- To Be Done: Merge evidence PR; close #68; continue AF-2 (#69).
- References: `docs/pilot/results/STEP7-AF-PILOT-SOAK/68-af1-empty-syncedlists-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 13:45 UTC

- Context: [#18](https://github.com/semyon-alekseev-noveo/tt-sync/issues/18) deferred-id case pilot after #17 empty-vault pass.
- Target: New checkbox without id → Synchronize → TT task + vault marker; no Phase 2 delete of that id.
- Actions log: Fixture `defer-18-134433` on `abyss-active.md`; Synchronize; MCP `get_task_by_id`.
- Validation: Id `6adcb651…` on line; TT task present; `deleteTask` **0**.
- Problems: Exact caret-defer race from 2026-10-21 not re-forced (`mitigated` — unit covers pending marker).
- To Be Done: Owner merges; close #17/#18; revisit #15 epic checklist.
- References: `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/18-deferred-id-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 13:43 UTC

- Context: [#17](https://github.com/semyon-alekseev-noveo/tt-sync/issues/17) EMPTY-SIDE-GUARD case pilot after #28/#29 closed; prior folder-park attempt aborted.
- Target: Prove `empty-vault` hold on **2.0.89** without renaming vault folders.
- Actions log: Stub empty markdown scan for one Synchronize; Cancel cleanup modal; Skip guard; restore scan; record report excerpt.
- Validation: Report reason **empty-vault**; decision **skip**; checkpoint held; `deleteTask` **0**; vault md count restored **724**.
- Problems: `empty-ticktick` half still **not run** (`open`).
- To Be Done: Owner merges; close #17; run #18 deferred-id.
- References: `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/17-empty-side-guard-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 13:12 UTC

- Context: Case pilots for [#28](https://github.com/semyon-alekseev-noveo/tt-sync/issues/28) / [#29](https://github.com/semyon-alekseev-noveo/tt-sync/issues/29) (unit since **2.0.79**; case was **not run**).
- Target: Honest live evidence on **2.0.89**; close both when PR merges.
- Actions log: Dedicated `wipe-28-fixture` wipe + TT-only; inject `getTaskComments → null` ×2; docs under `PILOT-BATCH-EDITOR-SAFETY/`.
- Validation: #28 **pass** (vault-origin gone, TT-only kept); #29 **pass** ×2 (0 add/delete).
- Problems: None (`resolved`).
- To Be Done: Owner merges; close #28/#29; continue #15 → #17/#18.
- References: `28-empty-vault-wipe-2.0.89.md`, `29-get-fail-open-2.0.89.md`, `CHANGELOG.md`

### Iteration 2026-10-24 12:59 UTC

- Context: Next backlog after #104 / **2.0.89** — [#64](https://github.com/semyon-alekseev-noveo/tt-sync/issues/64) pilot config + [#65](https://github.com/semyon-alekseev-noveo/tt-sync/issues/65) NOTE-L3b residual soak.
- Target: Record pilot verify; close both when evidence lands (no behavior change).
- Actions log: Obsidian CLI on Thinkpad-tts-test; Abyss Inbox tag mode + hardened `data.json`; NOTE-L3b ×2 → TT Comments.
- Validation: #64 **pass** (`PILOT-VAULT-CONFIG/64-pilot-config-2.0.89.md`); #65 **pass** ×2 (`NOTE-L3B-RECHECK/65-note-l3b-2.0.89.md`).
- Problems: None for these gates (`resolved`).
- To Be Done: Owner merges; close #64/#65; next #28/#29 case pilots or editor-safety #15.
- References: #64, #65, `docs/pilot/results/PILOT-VAULT-CONFIG/`, `docs/pilot/results/NOTE-L3B-RECHECK/`, `CHANGELOG.md`

### Iteration 2026-10-24 07:25 UTC

- Context: [#120](https://github.com/semyon-alekseev-noveo/tt-sync/pull/120) merged (#104 API-seed comment map upsert); tip still **2.0.88** — bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.89** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `cursor/release-2.0.89-3883` from tip `e167e5b`; `npm version 2.0.89 --no-git-tag-version`; PO/PROJECT_STATE/INDEX install pointers.
- Validation: `npx vitest run` → **724** passed; `npm run build` → ok (`manifest.json` **2.0.89**).
- Problems: Live on tagged **2.0.89** still pending BRAT install (`open`); tip prove×2 (API-seed + vault-first) already green on #120 before merge.
- To Be Done: Owner merges; tag **2.0.89** once on `abyss-mapping` tip; BRAT install. Do not retag **2.0.88**.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/120, #104, `CHANGELOG.md`

### Iteration 2026-10-24 05:50 UTC

- Context: [#104](https://github.com/semyon-alekseev-noveo/tt-sync/issues/104) reopened. Release **2.0.88** box **fail** for **TP-COMMENT-TT-DELETE**: API-seeded comment `post288-ttdelete-seed` was re-POSTed (`6adc431e…`) and the vault bullet stayed. `syncedLists` was empty (`commentsByPhase.push` only).
- Target: After a known TickTick comment is deleted, do not `addTaskComment`. Remove the vault bullet when reconcile is in scope. No version bump.
- Actions log: Equal-key link with no `taskCommentMap` now `upsertCommentMap` (`origin: remote`) and does not POST. Documented the empty-`syncedLists` reconcile skip. Tests named **TP-COMMENT-TT-DELETE #104**.
- Validation: New tests were red before the upsert (0 `upsertCommentMap` calls). `npx vitest run` → **724** passed; `npm run build` → ok. Live re-prove **not run**.
- Problems: #104 stays open. Vault-first tip prove×2 does not cover API-seed. Empty `syncedLists` still will not strip the bullet.
- To Be Done: Owner merges. Re-prove vault-first and API-seed with the list in `syncedLists` (two passes) before close. Do not tag from this branch.
- References: `docs/pilot/results/TP-COMMENT-TT-DELETE/104-live-2.0.88-box.md`, `104-api-seed-map.md`, #104, `CHANGELOG.md`

### Iteration 2026-10-24 04:18 UTC

- Context: [#118](https://github.com/semyon-alekseev-noveo/tt-sync/pull/118) merged (#104 F1/F1b behindComments merge hint); tip still **2.0.87** — bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.88** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.88` from tip `9b68868`; `npm version 2.0.88`; PO/PROJECT_STATE/INDEX install pointers.
- Validation: `npx vitest run` → **721** passed; `npm run build` → ok (`manifest.json` **2.0.88**).
- Problems: Live on tagged **2.0.88** still pending BRAT install (`open`); tip prove×2 already green.
- To Be Done: Owner merges; tag **2.0.88** once on `abyss-mapping` tip; BRAT install.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/118, #104, `CHANGELOG.md`

### Iteration 2026-10-24 04:09 UTC

- Context: Owner re-proved **TP-COMMENT-TT-DELETE** fail on **2.0.87**; analyst F1 — `behindComments` missing `__ticktickComments`.
- Target: Attach merge hint on reconcile; H5/H6 unit; prove live twice before close #104.
- Actions log: `tickTickCommentMergeHint` + `attachCommentPullState`; analyst docs §3b; prove-twice rule; H5/H6 tests.
- Validation: `npx vitest run` → **720** passed; `npm run build` → ok.
- Problems: Live prove×2 **pass** on tip (`104-live-f1-prove-twice.md`); F1b was required (`dropStaleStageTags` spread).
- To Be Done: Owner merges PR; bump/release; close #104.
- References: `docs/pilot/results/TP-COMMENT-TT-DELETE/104-analyst-f1-merge-hint.md`, #104, `CHANGELOG.md`

### Iteration 2026-10-24 03:12 UTC

- Context: [#112](https://github.com/semyon-alekseev-noveo/tt-sync/pull/112) merged (#104 BUG-COMMENT-DELETE-REPOST); tip still **2.0.86** — bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.87** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.87` from tip `d9b23e9`; `npm version 2.0.87`; PO/PROJECT_STATE/INDEX install pointers.
- Validation: `npx vitest run` → **717** passed; `npm run build` → ok (`manifest.json` **2.0.87**).
- Problems: Live TP-COMMENT-TT-DELETE re-pilot still **not run** until BRAT install (`open`).
- To Be Done: Owner merges; tag **2.0.87** once on `abyss-mapping` tip; install; live TT-DELETE (#113–#115 already on tip).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/112, #104, `CHANGELOG.md`

### Iteration 2026-10-23 16:22 UTC

- Context: [#33](https://github.com/semyon-alekseev-noveo/tt-sync/issues/33) hygiene item 1 — personal absolute path in `vault-gtd-smoke.mjs`.
- Target: Require `data.json` path via argv or `TTS_VAULT_DATA` (no `/home/sam/...` default).
- Actions log: Rewrote script usage; exit 2 when path missing.
- Validation: `node scripts/vault-gtd-smoke.mjs` → exit **2** + usage.
- Problems: Remaining #33 items (deps/metadata/archive) still open.
- To Be Done: Owner merges; leave #33 open for leftover checklist.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/33, `scripts/vault-gtd-smoke.mjs`, `CHANGELOG.md`

### Iteration 2026-10-23 16:20 UTC

- Context: [#77](https://github.com/semyon-alekseev-noveo/tt-sync/issues/77) DOC-SYNC — canonical docs lagged tip releases.
- Target: Align DEV_FLOW/TODO version pointers, PO editor-safety rows, Steps 4–6 status, TECH-CIRC retire note — no behavior change.
- Actions log: Updated `DEV_FLOW.md`, `TODO.md`, `PO_STATUS.md`, `ABYSS_FIRST_PLAN.md`.
- Validation: Docs-only review against #77 checklist (subset; INDEX already current for #62–#104).
- Problems: Full PO table for every historical release not rewritten (`mitigated`).
- To Be Done: Owner merges; close #77.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/77, `CHANGELOG.md`

### Iteration 2026-10-23 16:16 UTC

- Context: [#87](https://github.com/semyon-alekseev-noveo/tt-sync/issues/87) P2 — per-phase `[perf]` comment counters after PERF/DELTA.
- Target: Attribute `getTaskComments` to innermost `timePhase` in `commentsByPhase` (no behavior change).
- Actions log: Extend `SyncPerfCounts` + `observeSyncApi`; unit in `syncPerf.test.ts`.
- Validation: `npx vitest run src/test/syncPerf.test.ts` → **5** passed.
- Problems: None (`resolved` for #87 unit).
- To Be Done: Owner merges; close #87.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/87, `src/sync/perf.ts`, `CHANGELOG.md`

### Iteration 2026-10-23 16:13 UTC

- Context: Developer fix for **BUG-COMMENT-DELETE-REPOST** after analyst H1/H2 red tests (#104 / 2.0.86 live fail).
- Target: No POST on single mapped miss; merge strips when live GET empty even if Dexie `commentCount` stale; keep STALE-MAPS multi re-push.
- Actions log: Gate create in `syncAbyssCommentsToTickTick`; strip when `remoteCommentCount` is numeric; fix test-11-12 fixture to two stale maps; strengthen integration no-`addTaskComment`.
- Validation: `npx vitest run` → **717** passed; `npm run build` → ok.
- Problems: Live re-pilot still **not run** on tip (`open` until 2.0.87 + vault).
- To Be Done: PR → merge → bump/release → live TT-DELETE; then next backlog items.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/104, `docs/pilot/results/TP-COMMENT-TT-DELETE/104-analyst-hypothesis.md`, `CHANGELOG.md`

### Iteration 2026-10-23 15:56 UTC

- Context: Analyst pass on residual live **TP-COMMENT-TT-DELETE** fail on **2.0.86** (`104-live-2.0.86.md`).
- Target: Ranked hypotheses + case handoff; no production fix.
- Actions log: Traced `flushActiveFilePush` → `sweepAbyssCommentsInFile` / `preparePersistNetwork` → `syncAbyssCommentsToTickTick` vs `vaultHasUnpushedCommentThreads`; extended `ABYSS_FIRST_CASES` + **BUG-COMMENT-DELETE-REPOST**.
- Validation: Code-path review only (no vitest this iteration).
- Problems: #108 gates reconcile only; push still POSTs single mapped miss (`open`).
- To Be Done: Developer — failing tests listed in analyst brief, then fix; re-pilot live.
- References: `ABYSS_FIRST_CASES.md`, `docs/pilot/results/TP-COMMENT-TT-DELETE/104-live-2.0.86.md`, `CHANGELOG.md`

### Iteration 2026-10-23 15:47 UTC

- Context: Owner merged [#109](https://github.com/semyon-alekseev-noveo/tt-sync/pull/109); tagged **2.0.86**; live TP-COMMENT-TT-DELETE on Thinkpad-tts-test.
- Target: Honest live result; no invented pass.
- Actions log: Tag `2.0.86` on `be065de`; deploy assets; vault comment → sync → TT delete → sync; evidence `104-live-2.0.86.md`.
- Validation: Release assets OK; live **fail** — `behindComments` then `push-abyss-or-background` re-POST.
- Problems: Residual re-push via `flushActiveFilePush` (`open`); unit-only #108 insufficient for live.
- To Be Done: Follow-up fix for active-file comment flush vs TT delete; re-pilot.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.86, `docs/pilot/results/TP-COMMENT-TT-DELETE/104-live-2.0.86.md`, `CHANGELOG.md`

### Iteration 2026-10-23 15:37 UTC

- Context: [#108](https://github.com/semyon-alekseev-noveo/tt-sync/pull/108) merged (#104 unit fix); tip still **2.0.85** — bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.86** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.86` from tip `487a37a`; `npm version 2.0.86`; PO/PROJECT_STATE install pointers.
- Validation: `npx vitest run` → **715** passed; `npm run build` → ok (`manifest.json` **2.0.86**).
- Problems: Live TP-COMMENT-TT-DELETE re-pilot still **not run** until BRAT install (`open`).
- To Be Done: Owner merges; tag **2.0.86** once on `abyss-mapping` tip; install; live TT-DELETE.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/108, #104, `CHANGELOG.md`

### Iteration 2026-10-23 14:07 UTC

- Context: [#104](https://github.com/semyon-alekseev-noveo/tt-sync/issues/104) — live `TP-COMMENT-TT-DELETE` fail on **2.0.85** (vault re-push after TT delete).
- Target: Single mapped miss waits for pull (any origin); keep STALE-MAPS multi re-push; no invented live pass.
- Actions log: Rework `vaultHasUnpushedCommentThreads`; update `commentSyncMatch` + ABYSS/TEST_PLAN; evidence `TP-COMMENT-TT-DELETE/104-unit-fix.md`.
- Validation: `npx vitest run` → **715** passed; `npm run build` → ok.
- Problems: Live re-pilot still **not run** (`open` until vault evidence).
- To Be Done: Owner merges PR; bump/release when ready; re-run TT-DELETE on Thinkpad-tts-test.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/104, `docs/pilot/results/TP-COMMENT-TT-DELETE/104-unit-fix.md`, `CHANGELOG.md`

### Iteration 2026-10-23 14:02 UTC

- Context: Owner asked for [#84](https://github.com/semyon-alekseev-noveo/tt-sync/issues/84) `TP-DELTA-*` §3.5 after #102.
- Target: Run MCP rename / comment / close-delete against `batch/check`; record honest app-UI not-run; no invented pass.
- Actions log: Disposable tasks + MCP mutate; `getUpdatedTasks(since)` via plugin; evidence `PERF-DELTA/84-tp-delta-pilot.md`; TEST_PLAN / INDEX.
- Validation: MCP rename in `update[]` (etag↑, mtime flat); MCP comment bumps count/etag/mtime; complete `status` 2; delete in `delete[]`.
- Problems: App rename/comment **not run** (`open` if product needs UI proof).
- To Be Done: Owner merges; close #84; optional app-UI follow-up; #104 still open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/84, #62, `docs/pilot/results/PERF-DELTA/84-tp-delta-pilot.md`, `CHANGELOG.md`

### Iteration 2026-10-23 13:54 UTC

- Context: Owner merged #105; asked to finish [#102](https://github.com/semyon-alekseev-noveo/tt-sync/issues/102) remainder on **2.0.85**.
- Target: Fill every checklist row pass/fail/not run; close #102; leave #104 open.
- Actions log: Quiet line-stable + checkpoint; open-note ACTIVE push; type-during-sync CLI approx; QUIET-TITLE/guard/fence deferred with reason; evidence + TEST_PLAN.
- Validation: TT title `post102-active-135332` via MCP; markers survived sync; `checkPoint` advanced; TT-DELETE still fail (#104).
- Problems: TT-DELETE (`open` #104); several not-run (modal/fixtures/no-mtime) — documented.
- To Be Done: Owner merges this PR; close #102; next #104 or #84.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/102, #104, `docs/pilot/results/POST-PERF-REGRESSION/102-post-perf-regression.md`, `CHANGELOG.md`

### Iteration 2026-10-23 12:36 UTC

- Context: After GitHub close of [#62](https://github.com/semyon-alekseev-noveo/tt-sync/issues/62), start [#102](https://github.com/semyon-alekseev-noveo/tt-sync/issues/102) post-PERF regression on **2.0.85**.
- Target: Idle reconfirm + comments smoke + vitest; record honest fails; leave editor rows not run if not executed.
- Actions log: Quiet ×2 (byId/comments 0); `TP-BUG-COMMENT-NO-PUSH` pass; `TP-COMMENT-TT-DELETE` fail → [#104](https://github.com/semyon-alekseev-noveo/tt-sync/issues/104); evidence `POST-PERF-REGRESSION/`; vitest **715**.
- Validation: Quiet2 ~6.6 s / probes 0; NO-PUSH marker in TT Comments; TT-DELETE re-pushed; `npx vitest run` → **715** passed.
- Problems: TT-DELETE live fail (`open` #104); editor/guard/quiet-title still **not run**.
- To Be Done: Finish remaining #102 rows or defer; merge this PR after #103 epic-close docs on tip.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/102, #104, #62, `docs/pilot/results/POST-PERF-REGRESSION/102-post-perf-regression.md`, `CHANGELOG.md`

### Iteration 2026-10-23 12:30 UTC

- Context: Idle path done on **2.0.85**; user asked to close epic [#62](https://github.com/semyon-alekseev-noveo/tt-sync/issues/62) then start [#102](https://github.com/semyon-alekseev-noveo/tt-sync/issues/102).
- Target: Close #62 with honest deferral of `TP-DELTA-*` to #84; no invented delta pass; unlock #102.
- Actions log: Wrote `PERF-DELTA/62-epic-close.md` + INDEX; `TEST_PLAN` delta rows stay **not run** → #84; PROJECT_STATE / PO_STATUS / issues INDEX.
- Validation: Done-when: idle-zero **pass**, probes/wall-time down; `TP-DELTA-*` **not run** (allowed); tip has #101 evidence.
- Problems: None for epic close (`resolved`); #84/#86/#87 remain open follow-ons.
- To Be Done: Owner merges; close #62; run #102 post-PERF regression on Thinkpad-tts-test.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #84, #102, `docs/pilot/results/PERF-DELTA/62-epic-close.md`, `CHANGELOG.md`

### Iteration 2026-10-23 08:49 UTC

- Context: Owner installed **2.0.85**; #85 asked for live `TP-IDLE-ZERO` after slice 5 byId cut.
- Target: Quiet sync ×2 on Thinkpad-tts-test; record real `[perf]`; update `TEST_PLAN` honestly; PR into `abyss-mapping`.
- Actions log: Obsidian CLI reload + `tts-sync` ×2; `[perf]` hook; wrote `PERF-DELTA/85-idle-zero-2.0.85.md` + INDEX; updated `TEST_PLAN` / `ABYSS_FIRST_CASES` / PROJECT_STATE / issues INDEX.
- Validation: Quiet1/Quiet2: `getTaskComments` **0**, `getTaskById` **0**, `vaultWrites` 0, `batch/check` 2, `totalMs` ~7 s; vs 2.0.84 quiet byId **44** / ~18 s.
- Problems: None for idle-zero (`resolved`); epic #62 remains open for `#84` / P2.
- To Be Done: Owner merges docs PR; close #85; leave #62 open for delta pilot.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/85, #62, #98, `docs/pilot/results/PERF-DELTA/85-idle-zero-2.0.85.md`, `CHANGELOG.md`

### Iteration 2026-10-23 08:31 UTC

- Context: Owner merged [#99](https://github.com/semyon-alekseev-noveo/tt-sync/pull/99) (PERF/DELTA slice 5 / #98); tip still **2.0.84** — need bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.85** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.85` from merge tip `8572070`; `npm version 2.0.85`; PO/PROJECT_STATE install pointers; no behavior change beyond #99 already on tip.
- Validation: `npx vitest run` → **102** files, **715** passed; `npm run build` → ok (`manifest.json` **2.0.85**).
- Problems: GitHub release **2.0.85** blocked on merge (`open` until owner); live `#85` re-pilot still pending — do not invent.
- To Be Done: Owner merges this PR; then tag **2.0.85** once on `abyss-mapping` tip; update plugin; `#85` re-pilot; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/99, https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #98, #85, `CHANGELOG.md`

### Iteration 2026-10-23 08:17 UTC

- Context: Live **2.0.84** quiet still **44** `getTaskById` (20 ProjectScheme + 24 false parentChanged → list-move); comments already **0** (#98).
- Target: Cut quiet byId probes (`TP-IDLE-BYID-ZERO`); no version bump; leave #85/#62 open.
- Actions log: Dexie/`updated` in `ProjectScheme.run`; `vaultParentMeaningfullyChanged`; list-move GET only when projectIds differ; tests `tpIdleByIdZero.test.ts`; evidence `PERF-DELTA/98-slice5-idle-byid.md`.
- Validation: `npx vitest run` → **102** files, **715** passed; `npm run build` → ok.
- Problems: Live byId still open until #85 after release (`open`); failed-move with local already at destination remains a residual edge.
- To Be Done: Owner merges; bump/release; #85 re-pilot; leave #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/98, #62, #85, `CHANGELOG.md`

### Iteration 2026-10-23 07:53 UTC

- Context: Owner installed **2.0.84**; #85 asked for live `TP-IDLE-ZERO` after slice 4 empty-sweep.
- Target: Quiet sync ×2 on Thinkpad-tts-test; record real `[perf]`; update `TEST_PLAN` honestly; PR into `abyss-mapping`.
- Actions log: Obsidian CLI reload + `tts-sync` ×2; `[perf]` hook; wrote `PERF-DELTA/84-idle-zero-2.0.84.md` + INDEX; updated `TEST_PLAN` / `ABYSS_FIRST_CASES` / PROJECT_STATE / issues INDEX.
- Validation: Quiet1/Quiet2: `getTaskComments` **0**, `getTaskById` **44**, `vaultWrites` 0, `batch/check` 2, `totalMs` ~18 s; vs 2.0.83 quiet **871** / ~250–276 s.
- Problems: Idle-zero still **fail** (byId 44≠0) — comments win (`open` on #85/#62 for residual byId); do not invent pass.
- To Be Done: Owner merges docs PR; next cut quiet `getTaskById` / #84; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/85, #62, #94, `docs/pilot/results/PERF-DELTA/84-idle-zero-2.0.84.md`, `CHANGELOG.md`

### Iteration 2026-10-23 07:39 UTC

- Context: Owner merged [#95](https://github.com/semyon-alekseev-noveo/tt-sync/pull/95) (PERF/DELTA slice 4 empty-sweep / #94); tip still **2.0.83** — need bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.84** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.84` from merge tip `3242405`; `npm version 2.0.84`; PO/PROJECT_STATE install pointers; no behavior change beyond #95 already on tip.
- Validation: `npx vitest run` → **101** files, **712** passed; `npm run build` → ok (`manifest.json` **2.0.84**).
- Problems: GitHub release **2.0.84** blocked on merge (`open` until owner); live `#85` re-pilot still pending — do not invent.
- To Be Done: Owner merges this PR; then tag **2.0.84** once on `abyss-mapping` tip; update plugin; `#85` re-pilot; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/95, https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #94, #85, `CHANGELOG.md`

### Iteration 2026-10-23 07:05 UTC

- Context: After **2.0.83** live quiet still ~**871** `getTaskComments` (`PERF-DELTA/83-idle-zero-2.0.83.md`); many are empty Abyss threads / double hash-unchanged+file-sweep calls (#94).
- Target: Skip Comments GET when threads+maps empty; defer per-line comment sync on full-file checks to `sweepAbyssCommentsInFile`; no version bump.
- Actions log: `canSkipAbyssCommentNetwork` empty-fast; `deferCommentSweep` in `scan.ts`; cases `TP-IDLE-EMPTY-SWEEP`; evidence `PERF-DELTA/94-slice4-empty-sweep.md`; TEST_PLAN / ABYSS / INDEX / PROJECT_STATE.
- Validation: `npx vitest run` → **101** files, **712** passed; `npm run build` → ok.
- Problems: Live idle still open (#85) — do not invent pass; leave epic #62 open.
- To Be Done: Owner merges this PR; bump/release; #85 re-pilot; leave #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/94, #62, #85, `docs/pilot/results/PERF-DELTA/94-slice4-empty-sweep.md`, `CHANGELOG.md`

### Iteration 2026-10-23 06:54 UTC

- Context: Owner installed **2.0.83**; #85 asked for live `TP-IDLE-ZERO` after slice 3 double-sweep.
- Target: Quiet sync ×2 on Thinkpad-tts-test; record real `[perf]`; update `TEST_PLAN` honestly; PR into `abyss-mapping`.
- Actions log: Obsidian CLI reload + `tts-sync` ×2; `[perf]` hook; wrote `PERF-DELTA/83-idle-zero-2.0.83.md` + INDEX; updated `TEST_PLAN` / `ABYSS_FIRST_CASES` / PROJECT_STATE / issues INDEX.
- Validation: Quiet1/Quiet2: `getTaskComments` **871**, `getTaskById` **44**, `vaultWrites` 0, `batch/check` 2, `totalMs` ~250–276 s (`phaseMs.push` ~30 ms); vs 2.0.82 quiet **1741** / ~475 s.
- Problems: Idle-zero still **fail** (871≠0) — remaining `syncFiles` sweep (`open` on #85/#62); do not invent pass.
- To Be Done: Owner merges docs PR; next idle cuts / #84; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/85, #62, #83, `docs/pilot/results/PERF-DELTA/83-idle-zero-2.0.83.md`, `CHANGELOG.md`

### Iteration 2026-10-23 06:04 UTC

- Context: Owner merged [#91](https://github.com/semyon-alekseev-noveo/tt-sync/pull/91) (PERF/DELTA slice 3 stop double-sweep / #83); tip still **2.0.82** — need bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.83** on a release PR into `abyss-mapping`; tag/release only after owner merges.
- Actions log: Branch `chore/release-2.0.83` from merge tip `fae3fc4`; `npm version 2.0.83`; PO/PROJECT_STATE install pointers; no behavior change beyond #91 already on tip.
- Validation: `npx vitest run` → **101** files, **710** passed; `npm run build` → ok (`dist/manifest.json` **2.0.83**).
- Problems: GitHub release **2.0.83** blocked on merge (`open` until owner); live `#85` re-pilot still pending — do not invent.
- To Be Done: Owner merges this PR; then tag **2.0.83** once on `abyss-mapping` tip; update plugin; `#85` re-pilot; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/91, https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #83, #85, `CHANGELOG.md`

### Iteration 2026-10-23 05:42 UTC

- Context: Live `TP-IDLE-ZERO` still **fail** on **2.0.82** (`getTaskComments` 1741 ≈ 2× startup); epic #62 slice 3 = stop double-sweep (#83).
- Target: Quiet/manual Synchronize must not full-vault comment-sweep twice; keep BUG-COMMENT-NO-PUSH for edited/active; no version bump.
- Actions log: Narrowed `pathsForPrePullPush` (drop manual all-paths); `syncFiles` skips mods for `ctx.locallyEdited`; cases `TP-IDLE-MANUAL-SCOPE`; evidence `PERF-DELTA/83-slice3-manual-scope.md`; brought `82-idle-zero-2.0.82.md` onto tip docs.
- Validation: `npx vitest run` + `npm run build` (see PR); `bugCommentNoPush.test.ts` green.
- Problems: Live idle still open (#85) — do not invent pass; residual NO-PUSH soak on tip (#65).
- To Be Done: Owner merges this PR; bump/release; #85 re-pilot; leave #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/83, #62, #85, `docs/pilot/results/PERF-DELTA/83-slice3-manual-scope.md`, `CHANGELOG.md`

### Iteration 2026-10-23 04:47 UTC

- Context: Owner installed **2.0.82** on pilot; #85 asked for live `TP-IDLE-ZERO` re-measure after slice 2.
- Target: Quiet sync ×2 on Thinkpad-tts-test; record real `[perf]`; update `TEST_PLAN` honestly; PR into `abyss-mapping` (no merge/release; leave #85/#62 open on fail).
- Actions log: Obsidian CLI reload + `tts-sync` ×2; hooked `[perf]` into `.tickticksync/perf-pilot.log`; wrote `PERF-DELTA/82-idle-zero-2.0.82.md` + INDEX; updated `TEST_PLAN` / `ABYSS_FIRST_CASES` / PROJECT_STATE / issues INDEX.
- Validation: Quiet1/Quiet2 `[perf]`: `getTaskComments` **1741**, `getTaskById` **68**, `vaultWrites` 0, `batch/check` 2, `totalMs` ~475–478 s; startup same session comments **871** / byId **44**.
- Problems: Live idle still **fail** (only −16 vs 1757 on 2.0.81) — likely need #83 double-sweep (`open`); do not invent pass.
- To Be Done: Owner merges docs PR; comment #85/#62; implement #83; re-pilot; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/85, #62, #83, `docs/pilot/results/PERF-DELTA/82-idle-zero-2.0.82.md`, `CHANGELOG.md`

### Iteration 2026-10-23 04:05 UTC

- Context: Owner merged [#88](https://github.com/semyon-alekseev-noveo/tt-sync/pull/88) (PERF/DELTA slice 2 idle-fast + `commentCount` backfill); tip still **2.0.81** — need a bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.82** on a release PR into `abyss-mapping`; tag/release only after owner merges (no feature-branch tag, no retag).
- Actions log: Branch `chore/release-2.0.82` from merge tip `d40b7e9`; `npm version 2.0.82`; PO/PROJECT_STATE install pointers; reopen epic #62 (auto-closed by #88); no behavior change beyond #88 already on tip.
- Validation: `npx vitest run` → **101** files, **708** passed; `npm run build` → ok (`dist/manifest.json` **2.0.82**).
- Problems: GitHub release **2.0.82** blocked on merge (`open` until owner); live `#85` re-pilot still **not run** — do not invent.
- To Be Done: Owner merges this PR; then tag **2.0.82** once on `abyss-mapping` tip; update plugin; `#85` re-pilot; leave epic #62 open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/88, https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #82, #85, `CHANGELOG.md`

### Iteration 2026-10-23 03:50 UTC

- Context: Dual-analyst consensus after **2.0.81** `TP-IDLE-ZERO` fail (1757 comment GETs); epic #62 needs slice 2 + child trackers.
- Target: Brief + children under #62; implement slice 2 (`commentCount` backfill, idle-fast sync, preparePersist gate); PR into `abyss-mapping` (no bump/merge/release/close #62).
- Actions log: Wrote `PERF-DELTA/62-analyst-dual-brief.md` + INDEX; filed #82–#87 and commented on #62; `canSkipAbyssCommentNetwork` + pull echo-skip backfill; gate `preparePersistNetwork`; cases `TP-IDLE-ZERO-SWEEP`; docs INDEX/TEST_PLAN/PROJECT_STATE.
- Validation: `npx vitest run` → **101** files, **708** passed; `npm run build` → ok; PR https://github.com/semyon-alekseev-noveo/tt-sync/pull/88.
- Problems: Live idle still **fail** until re-pilot #85; double-sweep deferred to #83 (`open`).
- To Be Done: Owner merges this PR; slice 3 #83; pilots #84/#85; no invented pass rows.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, #82–#87, `docs/pilot/results/PERF-DELTA/62-analyst-dual-brief.md`, `CHANGELOG.md`

### Iteration 2026-10-23 03:17 UTC

- Context: Owner installed **2.0.81** on pilot; #62 still needed live `[perf]` / `TP-IDLE-ZERO` (unit-only after slice 1).
- Target: Quiet sync ×2 on Thinkpad-tts-test; record real `[perf]` under `PERF-DELTA/`; update `TEST_PLAN` honestly; PR into `abyss-mapping` (no merge/release/close #62).
- Actions log: Obsidian CLI `tts-sync` ×2 after reload; hooked `[perf]` into `.tickticksync/perf-pilot.log`; wrote `81-idle-zero-2.0.81.md` + INDEX; `TEST_PLAN` TP-IDLE-ZERO → fail.
- Validation: Quiet1/Quiet2 `[perf]`: `getTaskComments` **1757**, `getTaskById` **68**, `vaultWrites` 0, `totalMs` ~468–472 s; startup same session comments **879** / byId **44**.
- Problems: Live idle still far from zero comment GETs (`open` for next #62 slice); Obsidian hybrid-search MCP unavailable (`mitigated` via CLI).
- To Be Done: Owner merges docs PR; comment #62 with evidence link; next slice find remaining comment GET sites / unknown `commentCount`.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, `docs/pilot/results/PERF-DELTA/81-idle-zero-2.0.81.md`, `CHANGELOG.md`

### Iteration 2026-10-23 01:54 UTC

- Context: Owner merged [#79](https://github.com/semyon-alekseev-noveo/tt-sync/pull/79) (PERF/DELTA slice 1 idle comment-probe cut); tip still **2.0.80** — need a bump before tag (PROC-RELEASE-GATE #30).
- Target: Bump **2.0.81** on a release PR into `abyss-mapping`; tag/release only after owner merges (no feature-branch tag, no retag).
- Actions log: Branch `chore/release-2.0.81` from merge tip `eb3ad3a`; `npm version 2.0.81`; PO/PROJECT_STATE install pointers; no behavior change beyond #79 already on tip.
- Validation: `npx vitest run` → **100** files, **703** passed; `npm run build` → ok (`dist/manifest.json` **2.0.81**).
- Problems: GitHub release **2.0.81** blocked on merge (`open` until owner); live `[perf]` / `TP-IDLE-ZERO` pilot still **not run**.
- To Be Done: Owner merges this PR; then tag **2.0.81** once on `abyss-mapping` tip; comment #62; leave epic open.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/79, https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, `CHANGELOG.md`

### Iteration 2026-10-23 01:43 UTC

- Context: Epic [#62](https://github.com/semyon-alekseev-noveo/tt-sync/issues/62) PERF/DELTA first slice; quiet sync still GETed Comments for every task with Abyss threads (`vaultThreads > 0`), against TP-IDLE-ZERO / `TICKTICK_DELTA_API.md` §3.2.
- Target: Cut avoidable `getTaskComments` on idle when `commentCount` already matches vault threads; lock with vitest; scaffold `docs/pilot/results/PERF-DELTA/`; PR into `abyss-mapping` (no release).
- Actions log: Restored count/unknown/dup-only probe gate in `VaultSyncCoordinator.vaultLineBehindTask`; tests `TP-IDLE-ZERO` matched-count skip; `TEST_PLAN` / `ABYSS_FIRST_CASES` / `PROJECT_STATE` / PO pointers; issue label P0; baseline note under `PERF-DELTA/`.
- Validation: `npx vitest run` → **100** files, **703** passed; `npm run build` → ok.
- Problems: Live pilot `[perf]` / `TP-DELTA-*` / `TP-IDLE-ZERO` still **not run** (`open`); TECH-START-1 and `ensureVaultFilesRegistered` scan deferred.
- To Be Done: Pilot `[perf]` baseline on tip after merge; next slices TECH-START-1 soften, full-vault register scan, §3.5 delta pilot.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, `docs/pilot/results/PERF-DELTA/`, `CHANGELOG.md`

### Iteration 2026-10-22 12:05 UTC

- Context: Documented backlog gaps had no GitHub trackers; owner asked to file issues with **perf/delta as P0**.
- Target: Few high-signal issues on `semyon-alekseev-noveo/tt-sync`; update `docs/github-issues/INDEX.md` + `PROJECT_STATE.md` pointers; PR into `abyss-mapping` (no merge/release).
- Actions log: Created #62 (PERF/DELTA P0), #63 (product risks), #64 (pilot config), #65 (NOTE-L3b residual), #66 (post-#31 / TECH-API-1); skipped DEL-3/CTX-D2 (under #20) and items already on #15–#33.
- Validation: `gh issue view 62,63,64,65,66 --repo semyon-alekseev-noveo/tt-sync` → open with P0/P1/P2 labels; INDEX table lists them.
- Problems: No changes — tracker-only iteration (`resolved`).
- To Be Done: Owner merges docs PR; pick up #62 after #15 soft dependency allows; do not invent pilot pass rows.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/62, `docs/github-issues/INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-22 11:30 UTC

- Context: Owner merged [#60](https://github.com/semyon-alekseev-noveo/tt-sync/pull/60); release **2.0.80** from `abyss-mapping` tip (PROC-RELEASE-GATE).
- Target: One tag at merge commit; vitest+build; pilot deploy; close #27; leave #28/#29 open unless case-verified.
- Actions log: Fetched `abyss-mapping` @ `e13c195`; vitest+build; tagged `2.0.80` once; GitHub release with assets; deployed release to Thinkpad-tts-test; Synchronize; evidence `60-release-2.0.80-smoke.md`; PO install pointer → **2.0.80**.
- Validation: `npx vitest run` → **100** files, **701** passed; `npm run build` → ok; plugin **2.0.80**; `task-11-16` stays **4** Abyss bullets (no ISO twins).
- Problems: #28/#29 case pilots still **not run** — issues stay open (`open`).
- To Be Done: Case-specific pilot for #28/#29 when fixtures exist; continue #15 (#17/#18).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.80, `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/60-release-2.0.80-smoke.md`, `CHANGELOG.md`

### Iteration 2026-10-22 10:58 UTC

- Context: After release **2.0.79**, pilot `task-11-16` still had ~21 Abyss comment twins; #27 stayed open (merge collapse never ran on quiet sync).
- Target: Synchronize rewrites in-scope vault twins by `normalizedCommentKey`; ship **2.0.80** PR into `abyss-mapping`; do not release until merged.
- Actions log: Branch `fix/bug-comment-vault-dup-key-2.0.80`; `vaultHasDuplicateCommentKeys`; `vaultLineBehindTask` → `vault-comment-dup-keys` (no TT wipe); twins-only hash mismatch not sticky `local-edit`; bump **2.0.80**; docs + `27-vault-dup-key-2.0.80-unit.md`.
- Validation: `npx vitest run` → **100** files, **701** passed; `npm run build` → ok; pilot local deploy → `task-11-16` 20→4 bullets (`vault-comment-dup-keys`).
- Problems: GitHub release **2.0.80** still blocked on merge (`open` until owner).
- To Be Done: Owner merges [#60](https://github.com/semyon-alekseev-noveo/tt-sync/pull/60); release **2.0.80** from `abyss-mapping`; then close #27. Docs [#59](https://github.com/semyon-alekseev-noveo/tt-sync/pull/59) already on `abyss-mapping`.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/27, `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/27-vault-dup-key-2.0.80-unit.md`, `CHANGELOG.md`

### Iteration 2026-10-22 10:47 UTC

- Context: PR #58 merged on `abyss-mapping`; owner asked for release **2.0.79** + pilot smoke (no feature-branch tag, no retag).
- Target: Tag merge tip once; deploy Thinkpad-tts-test; record evidence; close #27/#28/#29 only if case-verifiable.
- Actions log: Fetched `abyss-mapping` @ `38e7371`; vitest+build; GitHub release **2.0.79** with assets; pilot deploy/reload/`tts-sync`; docs under `PILOT-BATCH-EDITOR-SAFETY/`.
- Validation: `npx vitest run` → **100** files, **697** passed; `npm run build` → ok; plugin **2.0.79**; `checkPoint` `1792660281617` → `1792664146187`.
- Problems: #27 live twins still on `task-11-16` after Synchronize; #28/#29 case paths not induced — issues stay **open**.
- To Be Done: Case-specific pilot for #27 (collapse/cleanup) then #28/#29; continue #15 (#17/#18).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.79, `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/58-release-2.0.79-smoke.md`, `CHANGELOG.md`

### Iteration 2026-10-22 10:26 UTC

- Context: P0 comment safety bugs #27/#28/#29 on tip **2.0.78** (vault stamp twins; empty-vault wipe; getTaskComments fail-open).
- Target: Ship **2.0.79** with failing BUG-* tests → fixes; one PR into `abyss-mapping`; do not release from feature branch.
- Actions log: Branch `fix/p0-comment-bugs-2.0.79`; merge collapse by `normalizedCommentKey`; wipe only with hash flag + vault-origin maps; `getTaskComments` → `null` on unknown; bump **2.0.79**; docs + pilot results under `PILOT-BATCH-EDITOR-SAFETY`.
- Validation: `npx vitest run` → **100** files, **697** passed; `npm run build` → ok.
- Problems: Pilot vault re-verify for #27–#29 — **not run** (unit only this iteration).
- To Be Done: Owner merges PR → release **2.0.79** from `abyss-mapping`; pilot evidence; close #27/#28/#29 after verify.
- References: issues #27/#28/#29, `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/`, `CHANGELOG.md`

### Iteration 2026-10-22 10:00 UTC

- Context: Owner decided release policy for PROC-RELEASE-GATE (#30) after retagging **2.0.78** from pre-merge tip onto the merge commit.
- Target: Encode “release only after merge to `abyss-mapping`; never retag the same `2.0.x`” in process docs/rules.
- Actions log: Updated `DEV_FLOW.md` Versioning/releases + Branches; `.cursor/rules/dev-flow.mdc`; `docs/github-issues/30-proc-release-gate.md` + INDEX; comment on #30.
- Validation: Docs-only; no `vitest` / build run required for this iteration.
- Problems: Actions gate items on #30 remain open (`open`).
- To Be Done: Owner merges this docs PR; encode `release.yml` checks when ready.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/30, `DEV_FLOW.md`, `CHANGELOG.md`

### Iteration 2026-10-22 09:29 UTC

- Context: Owner asked to bring stale comment-fix PRs #24/#26 and bump #54 into mergeable state on modularized `abyss-mapping` (release tip **2.0.77**).
- Target: One combined tip **2.0.78** — modularization + BUG-COMMENT-ABYSS-VIEW + BUG-COMMENT-DUP-STAMP; open PR into `abyss-mapping`; close obsolete #24/#26/#54; release + pilot smoke.
- Actions log: Branch `feat/comment-fixes-2.0.78` from `chore/release-2.0.77-modularization`; cherry-pick dee9569 / ab05fdf / 5b8467b with conflict resolution (keep modular structure); bump **2.0.78**; docs/PO/TEST_PLAN.
- Validation: `npx vitest run` → **100** files, **693** passed; `npm run build` → ok (`dist/main.js` **2.0.78**). Release **2.0.78** published. Pilot smoke **pass**: deploy + reload + `tts-sync` (cleared stuck `syncRunning`); `checkPoint` advanced (`55-release-smoke.md`).
- Problems: First `tts-sync` after reload left `syncRunning` stuck true until cleared via eval — **mitigated** for smoke; still open for #30 reliability.
- To Be Done: Owner merges [#55](https://github.com/semyon-alekseev-noveo/tt-sync/pull/55); BRAT Check for updates → **2.0.78**; continue PROC-RELEASE-GATE (#30); fix #27 vault dup key.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/55, https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.78, `docs/pilot/results/COMMENT-FIXES-2.0.78/`, `CHANGELOG.md`

### Iteration 2026-10-22 08:15 UTC

- Context: Epic #31 TECH-SYNC-MODULARIZATION stack (#34–#40) merged on `abyss-mapping`; owner asked for release + pilot smoke before closing the epic.
- Target: Release **2.0.77** from modularization tip; encode epic-close ⇒ release + gate; close #31 with evidence.
- Actions log: Branch `chore/release-2.0.77-modularization`; bump `package.json` / `manifest.json` / `versions.json`; update `DEV_FLOW.md`, `.cursor/rules/dev-flow.mdc`, `PO_STATUS.md`, `PROJECT_STATE.md`, `TEST_PLAN.md`, pilot results; GitHub release + pilot deploy.
- Validation: `npx vitest run` → **100** files, **688** passed; `npm run build` → ok (`dist/main.js` 2.0.77). Pilot smoke **pass**: deploy + reload + `tts-sync`; `checkPoint` advanced (`31-release-2.0.77-smoke.md`).
- Problems: GitHub releases **2.0.75**/**2.0.76** (comment fixes) are still on open PRs #24/#26 — not ancestors of this tip (`open` for #30).
- To Be Done: Owner merges version-bump PR [#54](https://github.com/semyon-alekseev-noveo/tt-sync/pull/54) into `abyss-mapping`; land #24/#26 or re-cut after merge; continue PROC-RELEASE-GATE (#30).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.77, https://github.com/semyon-alekseev-noveo/tt-sync/pull/54, `docs/pilot/results/TECH-SYNC-MODULARIZATION/`, `DEV_FLOW.md`, `CHANGELOG.md`

### Iteration 2026-10-22 07:19 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 7 — orchestrator phases still imported Dexie; store was concrete classes only.
- Target: Extract-only store ports (`FileTaskQueries` / `TaskRepository` / `SyncMeta`); no `db` in sync phases; no behavior change.
- Actions log: Added `repositories/ports/*` + `SyncMetaRepository`; typed `PluginContext`; rewired phases + deletion/ops handlers; guard `storePorts.noDexieInOrchestrator`; docs + pilot `31-pr7-store-ports.md`.
- Validation: `npx vitest run` → **100** files, **688** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #39); comment #31; next = timed `vaultDeletion` or further store extract.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr7-store-ports.md`, `CHANGELOG.md`

### Iteration 2026-10-22 07:10 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 6 — monolithic `TaskModificationDetector` (~1138 lines) after taskParser split.
- Target: Extract-only split detect vs push under `src/sync/vault-push/taskModification/`; keep `@/services/TaskModificationDetector` stable; no behavior change.
- Actions log: Added modules (types, detect, push, newTasks, scan) + mixin facade; services re-export + vault-push barrel; docs + pilot `31-pr6-task-modification-detector.md`.
- Validation: `npx vitest run` → **99** files, **687** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #38); comment #31; next = PR 7 store ports or timed `vaultDeletion`.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr6-task-modification-detector.md`, `CHANGELOG.md`

### Iteration 2026-10-22 06:54 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 5 — monolithic `taskParser.ts` (~1545 lines) after PluginContext extract.
- Target: Extract-only split by concern under `src/taskParser/`; keep `@/taskParser` imports stable; no behavior change.
- Actions log: Added concern modules (regex, tags, reminders, markers, structure, diff, notes, convertToLine/ToTask) + mixin facade; root re-export; docs + pilot `31-pr5-task-parser.md`.
- Validation: `npx vitest run` → **99** files, **687** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #37); comment #31; next = PR 6 `TaskModificationDetector` split or store ports.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr5-task-parser.md`, `CHANGELOG.md`

### Iteration 2026-10-22 06:41 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 4 — `main` ↔ `services` cycle (**TECH-CIRC-1**) after vault-io extract.
- Target: Extract-only dependency inversion via `PluginContext`; services stop importing `@/main`; no behavior change.
- Actions log: Added `src/pluginContext.ts`; `TickTickSync implements PluginContext`; retargeted services/fileOperation/taskParser/sync + service modals/settingsstore; guard test `pluginContext.noMainImport`; docs + pilot `31-pr4-plugin-context.md`.
- Validation: `npx vitest run` → **99** files, **687** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #36); comment #31; next = PR 5 `taskParser` split or store ports.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr4-plugin-context.md`, `CHANGELOG.md`

### Iteration 2026-10-22 03:42 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 3 — vault write/cache/pending-marker modules still split across `services/` and `sync/`.
- Target: Extract-only `vault-io` facade; push/pull import `@/sync/vault-io` only; no behavior change.
- Actions log: Moved `vaultWrite`, `fileRunCache`, `pendingMarkerTaskIds` under `src/sync/vault-io/`; added facade `index.ts` + thin old-path re-exports; retargeted consumers; docs + pilot `31-pr3-vault-io.md`.
- Validation: `npx vitest run` → **98** files, **686** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #35); comment #31; next = PR 4 main↔services break.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr3-vault-io.md`, `CHANGELOG.md`

### Iteration 2026-10-22 03:32 UTC

- Context: TECH-SYNC-MODULARIZATION (#31) PR 2 — Phase 2 delete still inline in `syncFiles`; handler imported pending-marker module directly.
- Target: Extract-only lifecycle boundary — `runVaultDeletionPhase` + `TaskDeletionHandler` via `SyncRunContext.isPendingMarker` only.
- Actions log: Added `src/sync/lifecycle/runVaultDeletionPhase.ts`; wired `syncFiles`/`runSyncFilesPhase` to pass ctx; removed `pendingMarkerTaskIds` import from handler; docs + pilot `31-pr2-lifecycle.md`.
- Validation: `npx vitest run` → **98** files, **686** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: PR into `abyss-mapping` (stack on #34); comment #31; next = PR 3 vault-io facade.
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-pr2-lifecycle.md`, `CHANGELOG.md`

### Iteration 2026-10-22 03:28 UTC

- Context: Resume #31 after prior agent disconnect; PR 1 extract already on `feat/tech-sync-modularization-pr1`.
- Target: Re-verify gate, open PR into `abyss-mapping`, comment evidence on #31.
- Actions log: Re-ran vitest + build; opened PR #34; commented on #31 with module map + next slice.
- Validation: `npx vitest run` → **97** files, **685** passed; `npm run build` → ok.
- Problems: - No changes
- To Be Done: Owner merges #34; next slice = PR 2 lifecycle (`runVaultDeletionPhase` out of `syncFiles`).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/pull/34, `docs/pilot/results/TECH-SYNC-MODULARIZATION/`, `CHANGELOG.md`

### Iteration 2026-10-22 03:15 UTC

- Context: Epic #31 TECH-SYNC-MODULARIZATION — sync takes ~45s on pilot; god `TickTickService` blocks safe perf/fix slices.
- Target: PR 1 extract-only — move `synchronizationInner` phase bodies into `src/sync/phases/*` with no behavior change.
- Actions log: Added projects/register/deletionGuard/push/pull/vaultReconcile/subtasks/syncFiles phase modules; thinned orchestrator; wired `SyncRunContext.projects` / `pushSinceMs` / `guardedPull`; updated SYNC_MODULARIZATION, ANALYST_REFERENCE_DIAGRAMS, PROJECT_STATE; wrote `docs/pilot/results/TECH-SYNC-MODULARIZATION/`.
- Validation: `npx vitest run` → **97** files, **685** passed; `npm run build` → ok (`dist/main.js`).
- Problems: - No changes
- To Be Done: PR into `abyss-mapping`; comment #31; next slice = lifecycle extract from `syncFiles` (PR 2).
- References: `docs/SYNC_MODULARIZATION.md`, `docs/pilot/results/TECH-SYNC-MODULARIZATION/`, `CHANGELOG.md`

### Iteration 2026-10-21 14:59 UTC

- Context: After **2.0.76**, run P0 **PILOT-BATCH-EDITOR-SAFETY** #16 open-note/editor verify; sticky `local-edit` on `2026-10-19.md`.
- Target: Record #16 pilot results; file vault-side comment twin bug if confirmed.
- Actions log: Pilot TP-EMPTY-EDITOR-DISK / TP-NO-CARET-REWRITE / TP-ACTIVE-PUSH-DURING-SYNC / TP-NO-STALE-VIEW-READ on **2.0.76**; evidence under `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/`; `gh issue create` #27 **BUG-COMMENT-VAULT-DUP-KEY**.
- Validation: Four #16 rows **pass**; vault note has 8 Abyss bullets for 4 keys (fail → #27); vitest editor-cluster subset **7 passed**.
- Problems: **BUG-COMMENT-VAULT-DUP-KEY** — **open** (analyst).
- To Be Done: #17 EMPTY-SIDE-GUARD; #18 deferred-id; fix #27 with failing test.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/16, https://github.com/semyon-alekseev-noveo/tt-sync/issues/27, `CHANGELOG.md`

### Iteration 2026-10-21 14:52 UTC

- Context: **BUG-COMMENT-DUP-STAMP** (#25) — Abyss push left stamped+plain TT Comment pairs for the same normalized key.
- Target: One TT comment per vault thread; strip stamp on all POSTs; collapse remote twins; ship **2.0.76**.
- Actions log: Failing tests in `abyssCommentSync.test.ts`; dedupe-by-key before plan; skip vaultOnly when key present; linked re-post uses plain title; bump **2.0.76**; pilot results folder.
- Validation: `npx vitest run` → **685 passed**; `npm run build` → dist **2.0.76**; pilot MCP `get_comment` on `task-11-16` → **4** plain titles (no stamped twins).
- Problems: Concurrent double-flush race still possible without mutex — **mitigated** by key-present skip + dedupe.
- To Be Done: Close #25; next P0 **PILOT-BATCH-EDITOR-SAFETY** (#15/#16).
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/25, `docs/pilot/results/BUG-COMMENT-DUP-STAMP/`, `CHANGELOG.md`

### Iteration 2026-10-21 14:41 UTC

- Context: After **BUG-COMMENT-ABYSS-VIEW** / #23 verify on `task-11-16`, owner saw TickTick Comments as stamped+plain pairs (count 8 for 4 threads).
- Target: File analyst case **BUG-COMMENT-DUP-STAMP** + GitHub issue; no code fix.
- Actions log: `gh issue create` #25 with screenshot; catalog row; `docs/github-issues/BUG-COMMENT-DUP-STAMP.md` + INDEX; comment on #23.
- Validation: Issue URL returned; case ID unique in `ABYSS_FIRST_CASES.md` (no prior DUP-STAMP).
- Problems: **BUG-COMMENT-DUP-STAMP** — **open** (analyst; hypothesized stamp/race double POST).
- To Be Done: Failing test + fix in a later PR; do not reopen #23.
- References: https://github.com/semyon-alekseev-noveo/tt-sync/issues/25, `docs/github-issues/BUG-COMMENT-DUP-STAMP.md`, `CHANGELOG.md`

### Iteration 2026-10-21 14:35 UTC

- Context: Owner approved commit + BRAT release **2.0.75** for **BUG-COMMENT-ABYSS-VIEW**; asked canonical docs to explain Abyss → vault.modify → push path.
- Target: Ship **2.0.75**; document open-note triggers vs POST body; close #23; PR into `abyss-mapping` (no merge).
- Actions log: Bump manifest/package/versions/dist; architecture notes in `ANALYST_REFERENCE_DIAGRAMS` §2b, `COMMENT_SYNC_MODEL`, `TICKTICK_DELTA_API`, `ABYSS_NOTES_ALIGNMENT`; update TEST_PLAN/PO/PROJECT_STATE/cases; `gh release create 2.0.75`.
- Validation: `npm run build` → dist **2.0.75**; prior vitest **682**; release assets match **2.0.74** pattern.
- Problems: Duplicate-comment race under syncRunning — **open** (unchanged).
- To Be Done: BRAT Check for updates on pilot; next P0 **PILOT-BATCH-EDITOR-SAFETY** (#15–#18).
- References: `docs/pilot/results/BUG-COMMENT-ABYSS-VIEW/`, `docs/ANALYST_REFERENCE_DIAGRAMS.md`, `CHANGELOG.md`

### Iteration 2026-10-21 14:27 UTC

- Context: User added comments on **task-11-16** in Abyss view (did not leave Abyss); TT Comments empty on **2.0.74**.
- Target: **BUG-COMMENT-ABYSS-VIEW** — Abyss `vault.modify` must schedule open-note push; Comments land without markdown editor.
- Actions log: Baseline evidence; fix `EventHandlerService` + `activeFilePush` (`shouldNotifyPushOnVaultModify`, flush without active-file requirement, Abyss sweep); tests; deploy pilot (no version bump); verify MCP + write-trace.
- Validation: `npx vitest run` → **682 passed**; `npm run build` ok; MCP Comments for `6ad83d…` include `comment 1`, `коммент 2`, `abyss-view-verify-*`; write-trace `push-abyss-or-background`.
- Problems: Startup sync can stick `syncRunning` and defer push briefly — **mitigated** by release-after-sync; possible duplicate TT Comments under race — **open**.
- To Be Done: Owner commit/PR when ready; optional release bump; watch duplicate-comment race.
- References: `docs/pilot/results/BUG-COMMENT-ABYSS-VIEW/`, `CHANGELOG.md`

### Iteration 2026-10-21 14:05 UTC

- Context: Owner asked to commit, push feature branch, and publish BRAT release **2.0.74**.
- Target: Ship TickTick v2 comment POST body fix + pilot gate evidence on `tt-sync`; install pointer **2.0.74**.
- Actions log: Staged code/tests/docs/pilot/github-issues; commit on `feat/comment-sync-2.0.63`; push `tt-sync`; `gh release create 2.0.74` with plugin assets; PO_STATUS install → **2.0.74**.
- Validation: Versions in manifest/package/versions/dist = **2.0.74**; release URL returned after create (see this iteration References).
- Problems: - No changes
- To Be Done: Optional PR into `abyss-mapping` (do not merge); BRAT Check for updates on pilot.
- References: `docs/BRAT_INSTALL.md`, `docs/pilot/results/PILOT-GATE-TEST-11-12/`, `CHANGELOG.md`

### Iteration 2026-10-21 13:37 UTC

- Context: Gate Comments pass on **2.0.74** already evidenced; tracker/docs still showed open.
- Target: Close #10–#14/#21; align INDEX / PO_STATUS / TEST_PLAN / gate plan to **pass**.
- Actions log: Updated results + github-issues INDEX; PO_STATUS + `PILOT-GATE-TEST-11-12.md` + TEST_PLAN rows; closed issues via `gh` with evidence links.
- Validation: `gh issue list` — #10–#14/#21 **CLOSED**; #15–#20 remain **OPEN**.
- Problems: write-trace stall after Phase 3b sync — **open** / non-blocking.
- To Be Done: Next P0 focus **PILOT-BATCH-EDITOR-SAFETY** (#15–#18); optional write-trace follow-up.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/INDEX.md`, `docs/github-issues/INDEX.md`, `CHANGELOG.md`

### Iteration 2026-10-21 13:34 UTC

- Context: **2.0.74** POST fix deployed; need Phase 3b Comments proof on `test-11-12`.
- Target: Reload + Synchronize; record Comments non-empty; link #13 / #21.
- Actions log: Deploy dist; `plugin:reload` → **2.0.74**; `tts-sync`; cookie GET + MCP `get_comment` → `comment 1` + `test-new-verision`; write `16-phase-3b-verify.md`; create issue #21; comment #13.
- Validation: Comments n=2 with `createdTime` ≈ 13:32:50 UTC; vitest **680** / build already green this cycle.
- Problems: write-trace did not append gate decision for this sync (stall) — **open** / non-blocking for Comments criterion.
- To Be Done: Optional clean sync for `in-sync` write-trace; owner close #13/#14/#21 when ready.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/16-phase-3b-verify.md`, `CHANGELOG.md`, issues #13 #21

### Iteration 2026-10-21 13:31 UTC

- Context: Phase 1b — v2 `POST /comment` HTTP 500 while Open API POST worked; Dexie maps empty.
- Target: **BUG-COMMENT-API-POST-500** — recover plugin comment write; ship **2.0.74**; re-verify gate Comments.
- Actions log: Live probe: `{title}`/`{title,content}` → 500; webapp body (`id`,`taskId`,`projectId`,`createdTime`,…) → 200 empty + comment created. `buildAddTaskCommentBody`; empty-body `makeRequest`; test `bugCommentApiPost500.test.ts`; bump **2.0.74**; evidence `15-phase-2b-post-fix.md`.
- Validation: `npx vitest run` → **680 passed** (96 files); `npm run build` ok; live cookie POST with new body → 200 + GET titles.
- Problems: Gate Phase 3b still needs reload + Synchronize evidence — **open** until Comments land.
- To Be Done: Deploy + reload + `tts-sync`; MCP/plugin GET comments on `6ad83bc…`; comment #13; create BUG issue if missing.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/15-phase-2b-post-fix.md`, `src/api/index.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 13:23 UTC

- Context: Phase 3 fail on **2.0.73** — need why `vault-comments-ahead` with empty TT Comments before any bump.
- Target: Written hypothesis + case ID; no version bump unless POST path is fixable in-plugin.
- Actions log: Read Phase 0–3 results; dump Dexie maps (empty); probe plugin `addTaskComment` → HTTP 500; MCP POST control OK; write `14-phase-1b-no-post.md`; update INDEX + `ABYSS_FIRST_CASES` (`BUG-COMMENT-API-POST-500`); comment #13.
- Validation: Plugin v2 POST 500 on multiple tasks/bodies; GET comments + task body OK; maps table writable but unused.
- Problems: TickTick v2 comment create broken for this account — **open**; gate blocked — **open**.
- To Be Done: Recover v2 POST or Open API write path; then failing test + fix + **2.0.74** only if code changes; re-run Phase 3.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/14-phase-1b-no-post.md`, `CHANGELOG.md`, issue #13

### Iteration 2026-10-21 13:22 UTC

- Context: Second agent pass on Phase 3 (#13) — corroborate fail without inventing pass.
- Target: Same gate check; enrich `13-phase-3-verify.md` if new evidence.
- Actions log: `app:reload` + `tts-sync`; Cookie GET comments → `[]`; note extra `vault-comments-ahead` at 13:18; sync often stalls after vaultReconcile (no new perf line).
- Validation: Comments still empty; body `new`; version **2.0.73**; issues left open.
- Problems: Gate still **fail**; POST path / stall after reconcile — open.
- To Be Done: New hypothesis before version bump; keep #12–#14 open.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/13-phase-3-verify.md`, `CHANGELOG.md`, issue #13

### Iteration 2026-10-21 13:12 UTC

- Context: Phase 3 (#13) after **2.0.73** deploy — agent must reload/sync without asking the human.
- Target: Verify `test-11-12` Comments on TickTick; record pass/fail with evidence.
- Actions log: `obsidian plugin:reload` + `command id=tickticksync-abyss:tts-sync`; probe `getTaskComments` via eval; write `13-phase-3-verify.md`; update INDEX, `ABYSS_FIRST_CASES`, `TEST_PLAN`.
- Validation: Loaded **2.0.73**; write-trace `vault-comments-ahead`; TT Comments **empty** (n=0); task `content`=`new`.
- Problems: Gate **fail** — comments not pushed; `syncRunning` can stick true after reload — open.
- To Be Done: New hypothesis (stale maps / empty `vaultOnly`) before next bump; do not close #12–#14.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/13-phase-3-verify.md`, `CHANGELOG.md`, issue #13

### Iteration 2026-10-21 12:58 UTC

- Context: PILOT-GATE-TEST-11-12 Phase 2 (#12) — hypothesis said no-op vault-ahead push must not report `in-sync`.
- Target: **BUG-COMMENT-RECONCILE-UPDATE** — keep `vault-comments-ahead` when `vaultWantsPush && !pushed`; ship **2.0.73** to pilot; evidence file for #12.
- Actions log: Verified coordinator + remoteOnly `changed` guard; strengthened `vaultCommentBehind` expect; bump **2.0.73**; deploy `dist/` to pilot plugin folder; write `12-phase-2-fix.md` + INDEX; update `TEST_PLAN.md` row (pilot still **not run**).
- Validation: `npx vitest run` → **677 passed** (95 files); `npm run build` ok; pilot `manifest.json` = **2.0.73**.
- Problems: Live vault Phase 3 (#13) not run — open.
- To Be Done: Human Phase 3 — reload Obsidian, Synchronize, confirm TT Comments on `test-11-12`.
- References: `docs/pilot/results/PILOT-GATE-TEST-11-12/12-phase-2-fix.md`, `CHANGELOG.md`, issue #12

### Iteration 2026-10-21 12:55 UTC

- Context: Need GitHub trackers for next P0/P1 work after comment gate #14 without dumping every BUG-*.
- Target: Sibling epic for shipped-but-unverified editor/safety pilots + Active Zone bug + Step 7 AF soak (blocked).
- Actions log: Created tt-sync #15–#20; templates `docs/github-issues/10–13`, `15`, `20` + `INDEX.md`; plan `docs/pilot/PILOT-BATCH-EDITOR-SAFETY.md`; commented sibling link on #14.
- Validation: `gh issue list -R semyon-alekseev-noveo/tt-sync --state open` shows #10–#20; no code/vitest this iteration.
- Problems: Pilot results for #15–#18 not started; #20 blocked by #14+#15 — open.
- To Be Done: Finish #14 Phase 2–3; then #16–#18 evidence under `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/`.
- References: `docs/github-issues/INDEX.md`, `CHANGELOG.md`, issues #15–#20

### Iteration 2026-10-21 12:48 UTC

- Context: Pilot results workflow should be a Cursor project rule, not only buried in docs.
- Target: Agents always see handoff rules via `.cursor/rules/`.
- Actions log: Added `.cursor/rules/pilot-results.mdc`; pointer from `dev-flow.mdc`, `AGENTS.md`; trimmed workflow duplicate from `docs/pilot/results/README.md`.
- Validation: Docs only.
- References: `.cursor/rules/pilot-results.mdc`, `CHANGELOG.md`

### Iteration 2026-10-21 12:40 UTC

- Context: Need git archive for pilot phase results so agents chain evidence without relying on issue comments.
- Target: `docs/pilot/results/` convention + migrate PILOT-GATE Phase 0–1 from GitHub comments.
- Actions log: Added `docs/pilot/results/README.md`, `PILOT-GATE-TEST-11-12/INDEX.md`, `10-phase-0-baseline.md`, `11-phase-1-hypothesis.md`; linked from `docs/pilot/PILOT-GATE-TEST-11-12.md` and issue templates.
- Validation: Docs only.
- References: `docs/pilot/results/README.md`, `CHANGELOG.md`

### Iteration 2026-10-21 12:20 UTC

- Context: Repeated pilot fixes without a closed gate; user asked for a documented plan and GitHub checklists per `DEV_FLOW.md`.
- Target: **PILOT-GATE-TEST-11-12** — freeze scope to one task; phases 0–3; no further code until Phase 0 evidence on deployed build.
- Actions log: Added `docs/pilot/PILOT-GATE-TEST-11-12.md`; GitHub issue bodies `docs/github-issues/00–04`; case + results row in `ABYSS_FIRST_CASES.md`; `PO_STATUS.md` P0 row.
- Validation: Docs only; no code or vitest run this iteration.
- Problems: Pilot gate still **not run**; `gh` not on agent PATH — issues created manually from markdown files.
- References: `DEV_FLOW.md`, `docs/pilot/PILOT-GATE-TEST-11-12.md`, `CHANGELOG.md`

### Iteration 2026-10-21 11:55 UTC

- Context: Pilot **test-11-12** still empty after **2.0.71**; trace showed `vault-comments-ahead` without TT rows, then `in-sync` with open note.
- Target: **BUG-COMMENT-DISK-READ** — reconcile reads comment bullets from disk; push on every `vaultAhead` (no `vaultHasUnpushed` gate); map-only upsert must not count as push success.
- Actions log: `vaultLineBehindTask` uses `syncRead`; `vaultHasUnpushed` single-thread vault-origin/unmapped fix; `abyssCommentSync` remoteOnly `changed` guard. Bump **2.0.72**; pilot plugin refreshed.
- Validation: `npx vitest run` → **677 passed**; `npm run build` ok.
- Problems: Pilot **test-11-12** — **not run** until **2.0.72** reload + **Synchronize**.
- References: `src/services/VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 11:18 UTC

- Context: Pilot **2.0.70** on `test-11-12` (`6ad83bc…`): vault has `comment 1` + `test-new-verision`; TT Comments empty after reload/sync; `write-trace` flipped from `vault-comments-ahead` to `behindComments` (11:11 UTC).
- Target: **BUG-COMMENT-RECONCILE-UPDATE** — vault-ahead must not open TT→Obs pull when vault still needs push (failed POST or stale maps); only TT-delete-pending uses `behindComments` when `vaultHasUnpushedCommentThreads` is false.
- Actions log: `VaultSyncCoordinator` tracks `vaultWantsPush`; `behindComments` on vault-ahead only when not pushing; warn when push returns no changes. Test `vaultCommentBehind` pilot stale-map fixture. Bump **2.0.71**; pilot plugin folder refreshed.
- Validation: `npx vitest run` → **677 passed**; `npm run build` ok; MCP `add_comment` on task succeeds (API healthy).
- Problems: Pilot **test-11-12** — **not run** until **2.0.71** reload + **Synchronize**; remove stray `mcp-probe-comment` on task if present.
- To Be Done: MCP `get_comment` after pilot sync; GitHub issues for bug + fix checklist (gh unavailable in agent shell).
- References: `src/services/VaultSyncCoordinator.ts`, `src/test/vaultCommentBehind.test.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 10:58 UTC

- Context: Pilot **2.0.69** on `test-11-12` (`6ad83bc…`): vault has `comment 1` + `test-new-verision`; TT Comments empty; `write-trace` showed `vault-comments-ahead` without MCP comments.
- Target: **BUG-COMMENT-RECONCILE-UPDATE** — comment reconcile must run when `commentCount` disagrees with vault threads; must not treat count mismatch as vault-cleared wipe; honor vault-origin stale maps; accept numeric POST `/comment` ids.
- Actions log: `VaultSyncCoordinator` `commentsNeedSync` includes `commentCountMismatch`; `pushedVaultComments` only when `syncAbyssCommentsToTickTick` returns true; `vaultHasUnpushedCommentThreads` when count > 0 and GET empty; `parseTaskCommentFromApiResponse` coerces numeric ids. Bump **2.0.70**.
- Validation: `npx vitest run` → **676 passed**; `npm run build` ok; pilot plugin folder refreshed from `dist/`.
- Problems: Pilot **test-11-12** — **not run** until **2.0.70** reload + **Synchronize**.
- To Be Done: Remove stray MCP probe comment on task if present; confirm TT Comments via MCP.
- References: `src/services/VaultSyncCoordinator.ts`, `src/sync/comments/match.ts`, `src/api/index.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 08:40 UTC

- Context: Pilot **2.0.68**: `task-11-16` gained TT Comments; `test-11-12` (`6ad83bc…`) vault bullets stayed empty on TT after **Synchronize**.
- Target: **BUG-COMMENT-RECONCILE-UPDATE** — reconcile must not skip comment push when task is already `hasChanged`; stale vault-origin maps must re-push after failed POST.
- Actions log: `VaultSyncCoordinator` calls `vaultLineBehindTask` for `update` and `none`; `vaultHasUnpushedCommentThreads` honors `origin: vault` on single stale map. Bump **2.0.69**.
- Validation: `npx vitest run` → **671 passed**; `npm run build` ok.
- Problems: Pilot **test-11-12** — **not run** until **2.0.69** deploy.
- To Be Done: Reload plugin; sync `2026-10-21.md`; MCP Comments on `6ad83bc…`.
- References: `src/services/VaultSyncCoordinator.ts`, `src/sync/comments/match.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 08:25 UTC

- Context: Pilot **2.0.67** still left TT Comments on `task-11-16` and did not push `test-11-12` after vault edits; wipe only ran on hash change and reconcile re-pulled as `behindComments`.
- Target: **BUG-COMMENT-VAULT-WIPE** (complete) — empty vault + vault-origin Dexie maps must delete all TT comments without hash change; coordinator must wipe even when notes field is `behind`.
- Actions log: `TaskCommentMap.origin`; `vaultHadSyncedCommentBullets`; coordinator `vaultClearedAllComments` path; detector comment sync on zero threads when hash matches; drop `!behind` guard for comment probe. Bump **2.0.68**.
- Validation: `npx vitest run` → **671 passed** (incl. test-11-12 `vaultCommentBehind`); `npm run build` ok; pilot plugin folder refreshed from `dist/`.
- Problems: Pilot **BUG-COMMENT-VAULT-WIPE** / **BUG-COMMENT-VAULT-AHEAD** on `test-11-12` — **not run** until Obsidian reload + manual **Synchronize**.
- To Be Done: Tag **2.0.68**; pilot sync `2026-10-19.md` and `2026-10-21.md`.
- References: `src/abyssCommentSync.ts`, `src/services/VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 08:08 UTC

- Context: Pilot `task-11-16`: user removed all comment bullets in Obsidian (only `- > коммент 6` left); **Synchronize** did not remove TickTick Comments (five rows remained).
- Target: **BUG-COMMENT-VAULT-WIPE** — vault removal of all comment bullets must delete TT Comments when line hash changes and Dexie maps exist.
- Actions log: `obsidianRemovedCommentBullets` option on `syncAbyssCommentsToTickTick`; detector passes it when hash changes and vault has zero comment threads. Bump **2.0.67**.
- Validation: `npx vitest run` → **667 passed**; `npm run build` ok.
- Problems: Deleting **one** of several comment bullets while TT has extra comments may still need a follow-up (TT-ahead delete guard).
- To Be Done: Tag **2.0.67**; pilot re-sync `2026-10-19.md`.
- References: `src/abyssCommentSync.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 07:59 UTC

- Context: Pilot after **2.0.65**: `task-11-16` comments partly in TT but Obsidian showed `14:46: 2026-10-21T12:09:07+07:00: comment 2` duplicates; `2026-10-21.md` / `test-11-12` vault `коммент 1` not in TT.
- Target: **BUG-COMMENT-PULL-DOUBLE-STAMP** — pull must not stack vault stamp on ISO text already in API `title`.
- Actions log: `formatApiCommentAsAbyssLines` uses `commentBodyWithoutStamp` before `createdTime` stamp; test added. Bump **2.0.66**.
- Validation: `npx vitest run` → **666 passed**; `npm run build` ok.
- Problems: `коммент 1` on `6ad83bc…` — **open** until post-**2.0.66** manual sync; `- > коммент 6` is description not Comments API.
- To Be Done: Tag **2.0.66**; pilot sync both notes.
- References: `src/abyssCommentSync.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 07:50 UTC

- Context: Pilot **2.0.64**: manual sync logged **27** `addTaskComment` HTTP calls but `task-11-16` still had only two TickTick Comments; vault had `comment 2`–`comment 5`.
- Target: **BUG-COMMENT-PUSH-NO-ID** — comments must actually land in TickTick after push.
- Actions log: Parse POST `/comment` responses (`ok`/`result`/`data`); push plain comment text (no ISO stamp in TT title); `vaultHasUnpushedCommentThreads` when several stale maps + TT still has other comments; refresh remote before delete phase in `syncAbyssCommentsToTickTick`. Bump **2.0.65**.
- Validation: `npx vitest run` → **665 passed**; `npm run build` ok.
- Problems: Pilot **BUG-COMMENT-PUSH-NO-ID** — **not run** (deploy **2.0.65**, sync `2026-10-19.md`).
- To Be Done: Tag **2.0.65**; verify MCP `get_comment` on `6ad83d…`.
- References: `src/api/index.ts`, `src/sync/comments/match.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 07:06 UTC

- Context: Pilot on **2.0.63**: TickTick comments pulled into Obsidian, but vault `comment 2` / `comment 3` did not reach TickTick after **Synchronize**.
- Target: **BUG-COMMENT-BOTH-WAYS** — reconcile must push vault-ahead threads before (or alongside) TT-ahead pull, not TT-ahead-only `behindComments`.
- Actions log: `VaultSyncCoordinator.vaultLineBehindTask` — push when `vaultAhead`, then still set `behindComments` when `remoteAhead`; test in `vaultCommentBehind.test.ts`. Bump **2.0.64**.
- Validation: `npx vitest run` → **659 passed**; `npm run build` ok.
- Problems: Pilot **BUG-COMMENT-BOTH-WAYS** — **not run** (deploy **2.0.64** to pilot, reload, sync `2026-10-19.md`).
- To Be Done: Tag **2.0.64**; pilot verify MCP Comments include `comment 2` and `comment 3`.
- References: `src/services/VaultSyncCoordinator.ts`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`

### Iteration 2026-10-21 06:42 UTC

- Context: Pilot on **2.0.62**: Abyss comment did not reach TT; second comment created in TickTick disappeared after **Synchronize**.
- Target: Release **2.0.63** — **BUG-COMMENT-TT-AHEAD-NO-DELETE** plus shipped **2.0.61**/**2.0.62** comment fixes.
- Actions log: Push must not `deleteTaskComment` for TT-ahead keys (`remoteCommentKeysAheadOfVault`) because push runs before pull; **BUG-COMMENT-STALE-MAPS**, **BUG-COMMENT-NO-MASS-DELETE**, coordinator comment probe. Tests **658**; pilot MCP both TT comments after sync on **2.0.63**.
- Validation: `npx vitest run` → **658 passed**; `npm run build` ok; pilot `6ad83d…` kept `comment 1` + `pilot-tt-second-comment` after manual sync.
- Problems: Vault→TT push for new Abyss-only lines — still verify in UI after **2.0.63** BRAT install.
- To Be Done: Tag **2.0.63**; PR into `abyss-mapping`.
- References: `src/abyssCommentSync.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 06:20 UTC

- Context: Pilot **Thinkpad-tts-test** `00 Inbox/2026-10-19.md` / `task-11-16`; agent ran Obsidian + **Synchronize**; MCP `get_comment` stayed empty while vault had Abyss bullets.
- Target: **BUG-COMMENT-STALE-MAPS** — push after mass TT wipe with stale Dexie maps; keep **TP-COMMENT-TT-DELETE** when TT still has other comments.
- Actions log: Rework `vaultHasUnpushedCommentThreads`; allow comment probe/push when mass-delete guard is `skip` but vault is ahead on keys; pilot line + deploy **2.0.62**. Automated **657** tests.
- Validation: `npx vitest run` → **657 passed**; pilot: `write-trace` `vault-comments-ahead` on `2026-10-19.md` (manual sync 06:17 UTC); MCP still showed only probe comment — plugin `addTaskComment` from Obsidian not confirmed in this run.
- Problems: Pilot **BUG-COMMENT-STALE-MAPS** — **partial** (reconcile push path fires; TT Comments panel not fully verified).
- To Be Done: User re-test from Abyss UI + **Synchronize** on **2.0.62**; tag release.
- References: `src/sync/comments/match.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 05:52 UTC

- Context: Pilot after **2.0.60**: add Abyss comment on `2026-10-19.md` / `task-11-16`, **Synchronize** → all TickTick Comments deleted.
- Target: Hotfix **2.0.61** — **BUG-COMMENT-NO-MASS-DELETE** on push path.
- Actions log: `syncAbyssCommentsToTickTick` uses `plan.mapWithoutVault` + vault key set; skip TT deletes when `getTaskComments` returns `[]`; regression tests in `abyssCommentSync.test.ts`. Case in `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`. Bump **2.0.61**.
- Validation: `npx vitest run` → **655 passed**; `npm run build` ok.
- Problems: Pilot **BUG-COMMENT-NO-MASS-DELETE** — **not run** (pending BRAT **2.0.61**).
- To Be Done: Tag **2.0.61**; pilot re-sync `2026-10-19.md`.
- References: `src/abyssCommentSync.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 05:38 UTC

- Context: CI failed **TP-COMMENT-TT-DELETE** after **2.0.59** `vault-comments-ahead` push treated mapped TT-deleted threads as unpushed vault edits.
- Target: Hotfix **2.0.60** on `abyss-mapping`.
- Actions log: `vaultHasUnpushedCommentThreads` — push only when vault comment bullets are not mapped deletions with `commentCount === 0`; else `behindComments` pull for merge strip. Bump **2.0.60**.
- Validation: `npx vitest run` → **653 passed**; `npm run build` ok.
- Problems: — 
- To Be Done: Tag **2.0.60**; BRAT on pilot.
- References: `commentSyncMatch.test.ts`, `CHANGELOG.md`

### Iteration 2026-10-21 05:30 UTC

- Context: Pilot `task-11-16` on `00 Inbox/2026-10-19.md` (ISO Abyss comment bullets, TT Comments empty); owner asked for push and release **2.0.59**.
- Target: Tag **2.0.59** on `abyss-mapping`.
- Actions log: **BUG-COMMENT-VAULT-AHEAD** — `VaultSyncCoordinator` pushes when vault has comment threads and TT API does not (no false `behindComments` pull). **BUG-COMMENT-MERGE-NO-STRIP** — empty Comments API without `commentCount: 0` does not drop vault bullets on merge. **BUG-COMMENT-MANUAL-PRE-PULL** — manual sync pre-pull walks all in-scope registered notes. Bump to **2.0.59**; `PO_STATUS.md`.
- Validation: `npx vitest run` → **93** files, **652 passed**; `npm run build` ok.
- Problems: Pilot NOTE-L3b / **BUG-COMMENT-VAULT-AHEAD** on Thinkpad after install — **not run** (pending BRAT **2.0.59**).
- To Be Done: BRAT **2.0.59**; re-sync `2026-10-19.md` and confirm TT Comments for `6ad83d003e30f4429d749e0a`.
- References: `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-21 05:05 UTC

- Context: PR #9 merged into `abyss-mapping`; owner asked for release **2.0.58**.
- Target: Tag **2.0.58** on `abyss-mapping`.
- Actions log: Bump `package.json`, `manifest.json`, `versions.json` to **2.0.58**; `PO_STATUS.md` install baseline. Ships PR #9: normalized comment keys (`planCommentSync`, **BUG-COMMENT-KEY-EQUIV**), no TT comment wipe when vault has no bullets (**BUG-COMMENT-NO-TT-WIPE**), active note in pre-pull push (**BUG-COMMENT-ACTIVE-NOTE**), `SyncRunContext` / `preparePhase` scaffold.
- Validation: `npx vitest run` → **93** files, **649 passed**; `npm run build` ok.
- Problems: Pilot **NOTE-L3b** / comment cases in `TEST_PLAN.md` — **not run**.
- To Be Done: `git push tt-sync 2.0.58`; BRAT **2.0.58** on Thinkpad-tts-test; pilot comment soak.
- References: `docs/COMMENT_SYNC_MODEL.md`, `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-21 04:55 UTC

- Context: Owner said go on PR B — wire comment sync model to push/pull equivalence checks.
- Target: Branch `feat/comment-sync-wire` — **BUG-COMMENT-KEY-EQUIV** + modular scaffold + pilot comment fixes (merged as PR #9).
- Actions log: Wire `apiCommentsDifferFromVault` and `syncAbyssCommentsToTickTick` to `planCommentSync` / `normalizedCommentKey`; `mergeAbyssBlock` TT-delete hints use normalized keys; `src/sync/comments/*`, `SyncRunContext`, `preparePhase`, `pushLocalPaths`.
- Validation: `npx vitest run` → **93** files, **649 passed**; `npm run build` ok.
- Problems: Pilot **NOTE-L3b** / **BUG-COMMENT-KEY-EQUIV** not run on Thinkpad-tts-test.
- To Be Done: Release **2.0.58** (done in 05:05 iteration).
- References: `docs/COMMENT_SYNC_MODEL.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-21 04:45 UTC

- Context: Owner asked for comment match model (Abyss stamp vs TickTick plain title) and failing tests before wiring push/pull.
- Target: `src/sync/comments/` + `docs/COMMENT_SYNC_MODEL.md`; no full wire to `apiCommentsDifferFromVault` yet.
- Actions log: `normalizedCommentKey`, `planCommentSync`, `commentSetsEquivalentByNormalizedKey`; tests `commentSyncKeys`, `commentSyncMatch`, `commentSyncModel` (`it.fails` wire test). Case **BUG-COMMENT-KEY-EQUIV**. Prior local fixes: **BUG-COMMENT-NO-TT-WIPE**, **BUG-COMMENT-ACTIVE-NOTE**, `preparePhase`, `pushLocalPaths`.
- Validation: `npx vitest run` → **648 passed**, **1 expected fail** (`commentSyncModel.test.ts` wire gap).
- Problems: Push/pull still use legacy fingerprints in places; pilot comments not re-validated.
- To Be Done: Wire `apiCommentsDifferFromVault` + `syncAbyssCommentsToTickTick` to `planCommentSync`; release **2.0.58**; continue sync phase extract.
- References: `docs/COMMENT_SYNC_MODEL.md`, `docs/SYNC_MODULARIZATION.md`, `CHANGELOG.md`

### Iteration 2026-10-21 04:10 UTC

- Context: Owner asked for modular sync plan after comparing with obsidian-todoist-plugin; reduce `TickTickService` god-object risk (`TECH-CIRC-1`).
- Target: Phase 0 scaffolding only — no behavior change to sync phases.
- Actions log: `src/sync/SyncRunContext.ts`; `src/sync/phases/types.ts` stub; `docs/SYNC_MODULARIZATION.md` (module map, PR 1 file list); `synchronizationInner` uses `createSyncRunContext` for pending-marker reconcile + debug `syncId`. `syncRunContext.test.ts`. `PROJECT_STATE.md` updated.
- Validation: `npx vitest run` → 89 files, **637 passed**; `npm run build` ok.
- Problems: Phase 1 extract not started; `guardedPull` / `locallyEdited` still on `TickTickService`.
- To Be Done: PR 1 per `docs/SYNC_MODULARIZATION.md`.
- References: `docs/SYNC_MODULARIZATION.md`, `PROJECT_STATE.md`, `CHANGELOG.md`

### Iteration 2026-10-21 03:58 UTC

- Context: Pilot repro **BUG-DEFERRED-ID-PHASE2-DELETE** on Thinkpad-tts-test (`00 Inbox/2026-10-21.md`, `test-10-35`) on **2.0.56**: TickTick task created while `%%[ticktick_id:: …]%%` deferred (caret on line) → false Phase 2 deletion prompt.
- Target: Release **2.0.57** on branch `feat/bug-deferred-id-phase2-delete`.
- Actions log: `pendingMarkerTaskIds` registry; `registerPendingMarkerTaskId` when marker write defers; `TaskDeletionHandler.processSyncRemovedTasks` skips pending ids; `prunePendingMarkerTaskIds` at sync start via `idsPresentInVault`. Regression `pendingMarkerDeletion.test.ts`. Docs in `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`, `PO_STATUS.md`. Bump `manifest.json`, `package.json`, `versions.json` to **2.0.57**.
- Validation: `npx vitest run` → 88 files, **635 passed**; `npm run build` ok.
- Problems: Pilot **BUG-DEFERRED-ID-PHASE2-DELETE** in `TEST_PLAN.md` is **not run**.
- To Be Done: PR into `abyss-mapping`; owner tags **2.0.57** after merge; pilot case on Thinkpad-tts-test.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-21 03:32 UTC

- Context: Owner asked for release **2.0.56** after **TP-EMPTY-EDITOR-DISK** on `feat/tp-empty-editor-disk`.
- Target: Tag **2.0.56**.
- Actions log: Merged `feat/tp-empty-editor-disk` into `abyss-mapping`. **2.0.56** ships empty-editor repair (`repairEmptyEditorFromDisk`, disk fallback in `readNoteForWrite`, `syncDiskToMatchEditor` after open patch); `PO_STATUS.md` install baseline.
- Validation: `npx vitest run` → 87 files, **634 passed**; `npm run build` ok.
- Problems: Pilot **TP-EMPTY-EDITOR-DISK** in `TEST_PLAN.md` is **not run**.
- To Be Done: BRAT **2.0.56**; pilot empty-editor case on Thinkpad-tts-test.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-21 03:25 UTC

- Context: Pilot repro **BUG-EMPTY-EDITOR-DISK** on Thinkpad-tts-test (`00 Inbox/2026-10-20.md`): disk had text, markdown view empty after reopen on **2.0.55**.
- Target: **TP-EMPTY-EDITOR-DISK** / release **2.0.56** on branch `feat/tp-empty-editor-disk`.
- Actions log: `repairEmptyEditorFromDisk` on file-open and active-leaf focus; `readNoteForWrite` disk fallback when buffer empty; `syncDiskToMatchEditor` after open-note patch; `identifiedOnly` documented as **TP-NEW-TASK-NOT-5S**. Docs in `ABYSS_FIRST_CASES.md`, `TEST_PLAN.md`, `PO_STATUS.md`.
- Validation: `npx vitest run` → 87 files, **634 passed**; `npm run build` ok. Copied `dist/main.js` (+ manifest) to Thinkpad-tts-test plugin folder.
- Problems: Pilot **TP-EMPTY-EDITOR-DISK** row still **not run** after install.
- To Be Done: Manual pilot on Thinkpad-tts-test; PR into `abyss-mapping`.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-21 02:50 UTC

- Context: Owner merged PR #6 (open note buffer rollback on 2.0.54) and asked for release **2.0.55**.
- Target: Tag **2.0.55**.
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.55**; `PO_STATUS.md` install baseline. **2.0.55** ships PR #6: `lastVaultSync` after vault save, cursor/selection defer spans, `syncRead` / `syncCachedRead`, local Abyss child keep in `mergeAbyssBlock`, optional `debugWriteTrace`, and related tests in `TEST_PLAN.md`.
- Validation: `npx vitest run` → 87 files, **631 passed**; `npm run build` ok.
- Problems: Pilot rows for **BUG-OPEN-NOTE-BUFFER** and prior **2.0.54** hotfix cases in `TEST_PLAN.md` are **not run**.
- To Be Done: BRAT **2.0.55**; pilot open-note-buffer and hotfix sections.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 15:20 UTC

- Context: On 2.0.54 the open note's editor buffer rolled back while the file on disk stayed current. It did not happen on 2.0.47. `commitVaultText` (PR #4) did not stop it.
- Target: No version bump. A local edit on the open line is pushed, not overwritten. The 5-second push is rescheduled when a sync is running. Obsidian's own `vault.read` is not replaced during a sync.
- Actions log: After a vault→TickTick save, `lastVaultSync` matches `updatedAt`. `vaultLineBehindTask` treats a hash mismatch as a local edit. A span that covers the cursor or selection is deferred while that editor has focus; the 2-second typing window still defers the whole file. One editor is patched per file. Notes large enough to skip the line diff use a prefix/suffix span while an editor is open. `lastVaultPushWallMs` is taken before the deletion-guard prefetch (that prefetch is `getUpdatedTasks`), and this run still compares files to the previous stamp. Plugin writes are excluded by path and mtime, only when the write moved the mtime. `app.vault.read` / `cachedRead` are not swapped; plugin code uses `syncRead` / `syncCachedRead` and does not cache a file open in an editor. `mergeAbyssBlock` keeps an unpushed local description or comment and does not put the old TickTick comment back beside it. The merge write-back in the 5-second push is skipped when the note changed after the push started. Setting `debugWriteTrace` (default off) logs each write and update decision to the console (`warn`, prefix `[write-trace]`) and to `<vault>/.tickticksync/write-trace.jsonl`. Reload the plugin after turning it on so the view-reload check is installed. Enable it in Settings → Write trace.
- Validation: `npx vitest run` → 87 files, **631 passed**; `npm run build` ok. The five new cases failed before the fix and pass now. Pilot rows in `TEST_PLAN.md` are **not run** (vault Thinkpad-tts-test).
- Problems: Pilot not run. A task with no `lineHash` still uses the field compare. An editor patch does not move disk mtime; a later autosave can look like a user edit. The second leaf is not patched. The `setViewData` check needs a reload.
- To Be Done: Pilot the new section. Do not tag from this branch.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `PO_STATUS.md`

### Iteration 2026-10-20 14:15 UTC

- Context: Owner merged PR #4 (stale editor write hotfix) and PR #5 (mass-deletion guard) and asked for release **2.0.54**.
- Target: Tag **2.0.54**.
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.54**; `PO_STATUS.md` install baseline. **2.0.54** ships open-note writes through `commitVaultText`, redo journal patches for editor transactions, and mass-deletion / empty-side guard (`massDeleteGuard.ts`, settings, manual modal).
- Validation: `npx vitest run` → 85 files, **625 passed**; `npm run build` ok.
- Problems: Pilot hotfix rows and `TP-EMPTY-SIDE-GUARD` in `TEST_PLAN.md` are **not run**.
- To Be Done: BRAT **2.0.54**; pilot hotfix and deletion-guard cases.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 13:50 UTC

- Context: Owner asked to record open-editor line patches in the redo journal.
- Target: `commitVaultText` writes a journal entry before an `editor.transaction` and before a re-applied span, with the buffer from before and after. Undo restores that patch with the note open or closed. A patch that does not land is not committed.
- Actions log: `setNoteJournal` from `instrumentVault`. `makeEnv.read` uses the open editor. Cases **TP-JOURNAL-EDITOR-PATCH** and **TP-UNDO-EDITOR-PATCH** in `TEST_PLAN.md` (not run on a vault).
- Validation: `npx vitest run` → 84 files, **613 passed**; `npm run build` — this iteration. `noWholeNoteWrite.test.ts` still passes.
- Problems: Pilot **TP-JOURNAL-EDITOR-PATCH** and **TP-UNDO-EDITOR-PATCH** are not run. If the file changes again after the re-applied span was journaled, that record stays uncommitted and the note is not written.
- To Be Done: Pilot the two new rows.
- References: `src/services/vaultWrite.ts`, `src/redo/obsidian.ts`, `src/test/journalEditorPatch.test.ts`, `TEST_PLAN.md`

### Iteration 2026-10-20 11:40 UTC

- Context: Owner extended the stale-editor hotfix. `completeTaskInTheFile` and `uncompleteTaskInTheFile` still wrote the whole note with `vault.modify`.
- Target: Every note that may be open goes through `commitVaultText`. No version bump.
- Actions log: Checkbox complete and uncomplete, tag and link stamps, recurring roll, detach, duplicate-id strip, subtask reorder, tag rename, project-note repair, folder merge, `forceUpdates`, and undo restore/remap use the helper. `TEST_PLAN.md` adds **TP-COMPLETE-DURING-TYPE** and **TP-UNCOMPLETE-DURING-TYPE** (not run). A source scan refuses `vault.modify`, `vault.process`, `adapter.write`, and `editor.setValue` outside the helper.
- Validation: `npx vitest run` → 83 files, **607 passed**; `npm run build` — this iteration. Pilot rows stay **not run**.
- Problems: Journal jsonl (`.tickticksync/journal`) and CSV backups are new files, not open notes. Pilot rows stay **not run**.
- To Be Done: Pilot **TP-COMPLETE-DURING-TYPE** and **TP-UNCOMPLETE-DURING-TYPE**.
- References: `TEST_PLAN.md`, `src/services/vaultWrite.ts`, `src/test/noWholeNoteWrite.test.ts`

### Iteration 2026-10-20 11:10 UTC

- Context: Open note editor was cleared or reverted while the file on disk stayed current (`BUG-STALE-EDITOR-WRITE`). A comment deleted in TickTick stayed in the note, so the stale write ran on every sync.
- Target: No version bump. Network work finishes before the write snapshot. An open note is patched on matching task lines. A quiet second sync writes nothing.
- Actions log: `commitVaultText` refuses a stale `vault.process` and uses `editor.transaction` on open files. `readFileContent` checks `activeEditor.file`. `mergeAbyssBlock` drops comments present in the previous `taskCommentMaps` and absent from the Comments API. The 5-second push skips the comment sweep. `lastVaultPushWallMs` is set after vault writes. Cases in `ABYSS_FIRST_CASES.md`. `TEST_PLAN.md` hotfix section, the missing **2.0.52** section, and **After §3.5** items 1–2 marked done in **2.0.53**.
- Validation: `npx vitest run` → 81 files, **600 passed**; `npm run build` — this iteration. Pilot rows in the hotfix section are **not run**.
- Problems: `TP-EDITOR-*`, `TP-COMMENT-TT-DELETE`, and `TP-NO-SELF-REPUSH` are not run on the pilot. `TP-DELTA-*` are still not run, while `skipPushWhenTickTickRenamedVaultLine` stays off.
- To Be Done: Owner merges. Pilot the hotfix section. Do not tag from this branch.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `ABYSS_FIRST_CASES.md`

### Iteration 2026-10-20 09:10 UTC

- Context: Owner asked to release the idle-sync change.
- Target: Tag **2.0.53**.
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.53**; `PO_STATUS.md` install baseline.
- Validation: `npx vitest run` → **589 passed**; `npm run build` ok.
- Problems: `TP-IDLE-ZERO` and `TP-DELTA-*` not run on the pilot. Daily reconcile, closed, and trash are not in this tag.
- To Be Done: BRAT **2.0.53**; read one `[perf]` line on a quiet Synchronize.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 09:05 UTC

- Context: Owner asked to implement `docs/TICKTICK_DELTA_API.md` §3. §3.5 is still not run; defaults from §3.2 are in code.
- Target: Idle sync does not call `getTaskById` per quiet task. Echo uses `etag`.
- Actions log: `pull.ts` skips a row only when etags match. `vaultLineBehindTask` reads Dexie; `getTaskComments` only if `commentCount` ≠ vault threads. `skipPushWhenTickTickRenamedVaultLine` no longer fetches the task. Tests `TP-IDLE-ZERO`, `TP-ECHO-ETAG`.
- Validation: `npx vitest run` → **589 passed**; `npm run build` ok.
- Problems: Closed/trash endpoints and the daily job are not implemented. `updateTask` still refetches the task after a push. §3.5 rows stay **not run**.
- To Be Done: Run `TP-DELTA-*`, then daily reconcile if the pilot requires it.
- References: `docs/TICKTICK_DELTA_API.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-20 08:40 UTC

- Context: Owner asked to release the comment round-trip fix after the **2.0.51** pilot fail.
- Target: Tag **2.0.52**.
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.52**; `PO_STATUS.md` install baseline.
- Validation: `npx vitest run` → 80 files, **587 passed**; `npm run build` — this iteration.
- Problems: NOTE-L3b not re-run on **2.0.52**.
- To Be Done: BRAT **2.0.52**; NOTE-L3b on the pilot.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 08:35 UTC

- Context: NOTE-L3b on **2.0.51** stripped vault comment bullets on **tt→obs** rewrite while TickTick Comments stayed empty.
- Target: A vault comment thread is the same entity as a TickTick comment: keep it across a line rewrite and push it before that rewrite.
- Actions log: `mergeAbyssBlock` keeps local comments unless they were in a synced `Comments:` block and are absent from the new block. `persistToFile` calls `syncAbyssCommentsToTickTick` before `convertTaskToLine`.
- Validation: `npx vitest run` → 80 files, **587 passed**.
- Problems: Pilot NOTE-L3b not re-run on this build.
- To Be Done: Build and re-run NOTE-L3b on the pilot.
- References: `src/abyssFormat.ts`, `src/fileOperation.ts`, `CHANGELOG.md`

### Iteration 2026-10-20 06:22 UTC

- Context: Owner installed **2.0.51** on pilot; requested tester run per `DEV_FLOW.md`.
- Target: **TP-BUG-COMMENT-NO-PUSH** / **NOTE-L3b** on Thinkpad-tts-test.
- Actions log: Added comment bullets on `gate-comment-249` (`6ad6f43a…`); **Synchronize** via Obsidian CLI (`vault=Thinkpad-tts-test`, `tickticksync-abyss:tts-sync`); MCP `get_comment`; journal `2026-10-20.jsonl`. Updated `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `PO_STATUS.md`.
- Validation: `npx vitest run` → **586 passed** (repo). Pilot NOTE-L3b → **fail**; TP1-CHILD-COMMENT → **fail**; sync completes (journal commits).
- Problems: Vault comment lines removed on **tt→obs** without TT Comments API entries; tag shuffle on `gate-comment-249` (`#note/note-l3b-gate` → `#note/abyss-active`); overlapping `sync-mvgaaegu` / `sync-mvg8smb7` at same second.
- To Be Done: Root-cause why `syncAbyssCommentsToTickTick` / sweep does not run or pull overwrites before map; consider isolated single-task note for next gate.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`

### Iteration 2026-10-20 06:15 UTC

- Context: Owner merged PR #3 into `abyss-mapping` and requested release **2.0.51**.
- Target: Tag **2.0.51** (BUG-COMMENT-NO-PUSH pre-pull push, delta `add` parsing, delta API research doc).
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.51**; `PO_STATUS.md` install baseline.
- Validation: `npx vitest run` → 80 files, **586 passed**; `npm run build` → ok.
- Problems: NOTE-L3b live gate still **not run** on **2.0.51** build.
- To Be Done: BRAT **2.0.51** on pilot; **TP-BUG-COMMENT-NO-PUSH**; **TP-DELTA-*** per `docs/TICKTICK_DELTA_API.md`.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 06:10 UTC

- Context: Owner shared delta API research (`tt-sync-ticktick-delta-api.md`); canonical copy and small code alignment.
- Target: Preserve research in repo; stop dropping `syncTaskBean.add`; pilot plan for etag/comment policy.
- Actions log: Added `docs/TICKTICK_DELTA_API.md`; `getUpdatedTasks` merges `add` into `update`; `getUpdatedTasks.deltaAdd.test.ts`; `TEST_PLAN.md` TP-DELTA-*; pointers in `PROJECT_STATE.md`, `PO_STATUS.md`, `ANALYST_REFERENCE_DIAGRAMS.md`.
- Validation: `npx vitest run` → 80 files, **586 passed**; `npm run build` ok.
- Problems: etag echo and idle zero-probe remain design-only until TP-DELTA-* pilot.
- To Be Done: Run TP-DELTA-* on pilot; NOTE-L3b with BUG-COMMENT-NO-PUSH build.
- References: `docs/TICKTICK_DELTA_API.md`, `DEV_FLOW.md`, `CHANGELOG.md`

### Iteration 2026-10-20 06:00 UTC

- Context: Owner approved fix path for **BUG-COMMENT-NO-PUSH** per `DEV_FLOW.md`.
- Target: Pre-pull push must run when vault `mtime` > last push wall time even if TickTick checkpoint is newer.
- Actions log: `SyncMeta.lastVaultPushWallMs`; `pushLocalEditsFirst` uses it instead of checkpoint; integration test `BUG-COMMENT-NO-PUSH`.
- Validation: `npx vitest run` → **585 passed** (superseded by 06:10 run, 586 with delta test); `npm run build` ok in same session as 06:10.
- Problems: NOTE-L3b live gate still **not run** on build with this fix.
- To Be Done: Release or pilot copy; NOTE-L3b on `abyss-active.md`; merge via PR.
- References: `DEV_FLOW.md`, `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-20 05:50 UTC

- Context: Owner installed **2.0.50** on pilot; requested TP-PERF performance test.
- Target: Run `TEST_PLAN.md` TP-PERF-* on **Thinkpad-tts-test**.
- Actions log: Obsidian CLI sync with session hooks on `endFull` / `console.info`; quiet-task check on `abyss-active.md` `6ad5bb47…`. Updated `TEST_PLAN.md` perf Results.
- Validation: TP-PERF-UI, TP-PERF-SAME, TP-PERF-R-SYNC-OK → pass; TP-PERF-LOG → partial (JSON line needs DevTools or single long-lived Obsidian session). `npx vitest run` perf tests → 10 passed; bench test → pass.
- Problems: Each `obsidian eval` reloads app package and clears hooks; file append hook did not fire when CLI sync ran without a stable desktop session.
- To Be Done: Sam — one manual `[perf]` JSON screenshot; TP-PERF-ACTIVE + R-FENCE/DUP/MOVE if needed.
- References: `TEST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-20 05:15 UTC

- Context: Owner merged PR #2 into `abyss-mapping` and requested release **2.0.50**.
- Target: Tag **2.0.50** (vault id index, per-sync file cache, `[perf]` sync timings).
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.50**; `PO_STATUS.md` install baseline.
- Validation: `npx vitest run` → 79 files, 584 passed; `npm run build` → ok.
- Problems: NOTE-L3b / BUG-COMMENT-NO-PUSH still open on pilot; TP-PERF-* not run live yet.
- To Be Done: BRAT **2.0.50** on pilot; TP-PERF-* rows in `TEST_PLAN.md`; return to comment push fix.
- References: `TEST_PLAN.md`, `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 04:45 UTC

- Context: Owner requested release **2.0.49**, cleanup pilot test notes/tasks, assess PR #2 merge.
- Target: Tag **2.0.49** (comment sweep + ticktick id leak fixes); remove `manual-test.md` / `tp1-cli-smoke.md` and related TT tasks on pilot vault.
- Actions log: Version **2.0.49**; push tag to `tt-sync`. Deleted pilot notes under `00 Inbox/`; deleted TickTick tasks `6ad6e474…`, `6ad6ea84…`, `6ad6ea86…`, `6ad6d78f…`, `6ad6d915…` on TTS-Inbox project.
- Validation: `npx vitest run` → 75 files, 572 passed; `npm run build` → ok.
- Problems: PR #2 branch **behind** `abyss-mapping` by 3 commits (draft); rebase before merge.
- To Be Done: BRAT **2.0.49** on pilot; re-run NOTE-L3b; rebase/merge PR #2 after owner review.
- References: `PO_STATUS.md`, `CHANGELOG.md`

### Iteration 2026-10-20 04:30 UTC

- Context: PO попросил завести три пункта в `PO_STATUS.md` и продолжить по `DEV_FLOW.md` после ручного пилота 2.0.48.
- Target: Зафиксировать P0/P1 баги; regression tests + mitigations для Comments sweep и loose `ticktick_id`.
- Actions log: `PO_STATUS.md` — BUG-COMMENT-NO-PUSH, BUG-ACTIVEZONE-COMMENT-SHUFFLE, BUG-TICKTICK-ID-LEAK; кейсы в `ABYSS_FIRST_CASES.md`. `TaskModificationDetector.sweepAbyssCommentsInFile`; `taskParser` canonical id + title strip. Tests `bugCommentNoPush.test.ts`, `bugTicktickIdLeak.test.ts`.
- Validation: `npx vitest run` → 75 files, **572 passed**; `npm run build` → ok.
- Problems: BUG-ACTIVEZONE-COMMENT-SHUFFLE open; pilot NOTE-L3b not re-run on new build.
- To Be Done: Deploy build to pilot; NOTE-L3b; repro test for Active Zone shuffle.
- References: `PO_STATUS.md`, `DEV_FLOW.md`, `CHANGELOG.md`

### Iteration 2026-10-20 03:05 UTC

- Context: Owner enabled Obsidian CLI; asked to run `TEST_PLAN.md` on pilot vault **2.0.48**.
- Target: Execute pilot rows where CLI + **Synchronize** + TickTick MCP suffice; record honest pass/fail.
- Actions log: `00 Inbox/tp1-cli-smoke.md`; `obsidian command id=tickticksync-abyss:tts-sync`; journal wait on `.tickticksync/journal/2026-10-20.jsonl`; MCP task/comment checks. Updated `TEST_PLAN.md` Results and `ABYSS_FIRST_CASES.md` gate log.
- Validation: pass — TP1-NEW-ON-SYNC, TP1-CHILD-DESC, TP1-R-SYNC-OK, TP1-R-CHECKPOINT. fail — TP1-CHILD-COMMENT, TP1-R-TITLE, NOTE-L3b (Comments API). not run — debounce/editor/modal/network rows.
- Problems: Comment bullets do not reach TickTick Comments on vault-disk + sync path (open). Title rename via `vault.modify` lost on pull (TP1-R-TITLE). `syncRunning` unreliable after manual clear; journal `commit` lines are the completion signal.
- To Be Done: UI pass for debounce rows; fix or case-id comment push from `pushLocalEditsFirst`; manual AF-5 + DEL-* gate.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`

### Iteration 2026-10-20 02:40 UTC

- Context: Owner requested release **2.0.48** then pilot tests per `TEST_PLAN.md` / `ABYSS_FIRST_CASES.md`.
- Target: Tag **2.0.48** on merged PR #1 (`fail-closed` pull, debounced open-file push, child-comment push, integration test); run automated gate and deploy build to pilot vault.
- Actions log: Bumped `package.json`, `manifest.json`, `versions.json` to **2.0.48**; `npx vitest run` and `npm run build` on `8f58d9a` + version commit; push tag `2.0.48` to `tt-sync` (GitHub Actions release zip). Copied `dist/*` into `<pilot-vault>/.obsidian/plugins/tickticksync-abyss/`. Stash `pre-PR1-merge WIP` not merged (conflicts); comment-hash sweep deferred.
- Validation: `npx vitest run` → 73 files, **569 passed**; `npm run build` → ok. Manual TP1-* / AF gate: **not run** — Obsidian was not running on the test host (`pgrep` empty); pilot plugin files updated to **2.0.48** for the next Obsidian session.
- Problems: Manual rows remain **not run** until owner opens pilot Obsidian and executes steps (or BRAT pull after release assets publish).
- To Be Done: Run live gate AF-5 → NOTE-L3b → DEL-1 → DEL-3; fill `TEST_PLAN.md` Results; set BRAT frozen version to **2.0.48** after release zip is live.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `DEV_FLOW.md`, `CHANGELOG.md`

### Iteration 2026-10-20 02:25 UTC

- Context: Owner approved merge of cloud PR #1 (`cursor/dev-flow-reliability-816a`) into `abyss-mapping`.
- Target: Land dev flow docs, fail-closed sync, integration test, and analyst reference diagrams without reverting PR #1 PO statuses.
- Actions log: Fast-forward merge to `0a9b805`; added `docs/ANALYST_REFERENCE_DIAGRAMS.md`; linked from `PO_STATUS.md` and `DEV_FLOW.md`. Local pre-merge WIP remains in git stash `pre-PR1-merge WIP` (not applied).
- Validation: `npx vitest run` → 73 files, 569 passed; `npm run build` → ok.
- Problems: Version still **2.0.47** in `manifest.json` until owner tags next release; stash may contain comment-hash sweep to replay in a follow-up branch.
- To Be Done: Push `abyss-mapping`; pilot TP1-* and AF gate (`TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`); optionally cherry-pick stash comment fixes.
- References: `DEV_FLOW.md`, `docs/ANALYST_REFERENCE_DIAGRAMS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 17:24 UTC

- Context: First slice of the large-vault performance review. Do not change sync results. The `getTaskById` / `getTaskComments` probe in `vaultLineBehindTask` stays for a later PR.
- Target: Per-run timings and counters; an id→path index with the same hits as `String.includes`; a per-run cache of file text and `NewFileMap`.
- Actions log: Branch `cursor/sync-perf-index-cache-aa83`, rebased onto `abyss-mapping` after PR #1 and **2.0.49**. No version bump. No tag. No merge.
- Validation: `npx vitest run` → 77 files, 581 passed; `npm run build` → ok. Synthetic vault 2000 notes / 5000 tasks: id scan 555.8 ms → 5.1 ms, file reads 6000 → 4000, reconcile 586.9 ms → 22.3 ms. Idle-sync `getTaskById` baseline stays 3. Live vault and pilot Obsidian were **not** run.
- Problems: RISK-LARGE-VAULT is only partly mitigated. `ensureVaultFilesRegistered` still walks every markdown file, and a quiet task is still probed with `getTaskById`.
- To Be Done: Owner merges PR #2; run TP-PERF-* on `<pilot-vault>`.
- References: `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md` PERF-INDEX, PERF-CACHE, PERF-COUNTERS, `CHANGELOG.md`

### Iteration 2026-10-19 16:55 UTC

- Context: Owner rule — every behavior change is recorded in the test plan, in the same PR.
- Target: `TEST_PLAN.md` for PR #1; the rule in `DEV_FLOW.md`, `AGENTS.md`, `.cursor/rules/dev-flow.mdc`.
- Actions log: Manual cases for the open-note debounce, child comment/description push, fail-closed pull, load notice, comment fingerprints, comment-map cleanup, and the regressions those must not break. Pilot status is **not run**.
- Validation: docs only; `npx vitest run` and `npm run build` re-run on this commit.
- Problems: None in code. Startup sync still runs auto-cleanup after a failed pull; manual and scheduled sync skip it. The test plan says so.
- To Be Done: A person or a local agent runs the TP1-* rows on `<pilot-vault>`.
- References: `TEST_PLAN.md`, `DEV_FLOW.md`

### Iteration 2026-10-19 15:30 UTC

- Context: Owner asked for one development flow and the P1/P2 reliability fixes before another live soak. Version stays **2.0.47** until the owner releases.
- Target: `DEV_FLOW.md`; fail-closed pull; honest notice; parent push on a child comment line; debounced open-file push; API comments in `vaultLineBehindTask`; comment-map cleanup; `synchronizationInner` integration test; docs aligned to the code.
- Actions log: Branch `cursor/dev-flow-reliability-816a`. No tag. No merge.
- Validation: `npx vitest run` → 73 files, 569 passed; `npm run build` → ok. Live vault and pilot Obsidian were **not** run.
- Problems: GAP-COMMENT-EDIT, untagged Abyss Inbox, `tp_…` revoke, NOTE-L3b / AF gate still open. Stamp test in `abyssCommentSync.test.ts` now expects the local wall-clock of `createdTime` so UTC CI matches a +07 machine.
- To Be Done: Owner merges. Human or local agent runs the one live gate on `<pilot-vault>`.
- References: `DEV_FLOW.md`, `PO_STATUS.md`, `ABYSS_FIRST_CASES.md`, `src/test/synchronizationInner.integration.test.ts`

### Iteration 2026-10-19 14:10 UTC

- Context: Release **2.0.47** shipped; three read-only analysts reviewed Abyss tasks, plugin architecture, sync stability.
- Target: Tag/push 2.0.47; consolidate findings into `PO_STATUS.md`.
- Actions log: Committed 47505f5; tagged `2.0.47`; pushed `abyss-mapping` + tag to `tt-sync`; rewrote `PO_STATUS.md`; refreshed `PROJECT_STATE.md`.
- Validation: `npx vitest run` → 67 files, 550 passed; `npm run build` → ok; `git ls-remote tt-sync` shows branch and tag at 47505f5.
- Problems: First branch push got `remote: fatal error in commit_refs`; retry succeeded (resolved). Analyst P0 claim (checkpoint skip) downgraded to P1 BUG-SYNC-SILENT-FAIL after code check.
- To Be Done: Fail-closed pull + honest notice; child comment-line push; integration test for `synchronizationInner`.
- References: `PO_STATUS.md`, `PROJECT_STATE.md`, `CHANGELOG.md`

### Iteration 2026-10-19 13:40 UTC

- Context: Pilot — comments not in TT Comments UI; duplicate `note/`/`proj/` tags (BUG-COMMENT-1, BUG-TAG-1).
- Target: **2.0.47** fixes + smoke IDs NOTE-L3b, NOTE-C1, CTX-D1/D2 in `SMOKE_TESTS.md`.
- Actions log: Comment sync on hash-unchanged path; tag mirror strip/dedupe; automated NOTE-C1 / CTX-D1.
- Validation: `npx vitest run` → 550 passed; `npm run build` → ok.
- Problems: Live CTX-D2 on polluted tasks needs one re-sync after upgrade.
- To Be Done: BRAT **2.0.47**; run NOTE-L3b on «юбка» task.
- References: `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 13:10 UTC

- Context: PO needs Abyss comments in TickTick **Comments** UI, not embedded in task body.
- Target: **2.0.46** — Phase 1 `syncAbyssCommentsViaApi` (default on with Abyss format).
- Actions log: Tick API `get/add/delete` comment; `abyssCommentSync.ts`; Dexie `taskCommentMaps`; push in `TaskModificationDetector`; pull in `fileOperation` + `convertTaskToLine`; setting in `NotesSettings.svelte`.
- Validation: `npx vitest run` → 545 passed; `npm run build` → ok.
- Problems: Comment edit = delete+recreate; live NOTE-L3 on pilot vault still manual.
- To Be Done: BRAT **2.0.46**; re-sync tasks with old `Comments:` in `content` to migrate.
- References: `TT_ABYSS_ROADMAP.md` Phase 1, `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 12:52 UTC

- Context: PO reported comment sync “not working”; need smokes for 2.0.40–2.0.45 behaviour.
- Target: Document **content**-field comments vs TT Comments API; automate NOTE-A*; extend live matrix.
- Actions log: `src/test/notesSmoke.test.ts`; `SMOKE_TESTS.md` (UX, COMMENT expectations, NOTE-L*); `GTD_SYNC_CASES.md` §10 CASE-AN*.
- Validation: `npx vitest run src/test/notesSmoke.test.ts` → 5 passed; full suite 541 passed.
- Problems: Native TT comment UI still **open** (Phase 1); live NOTE-L3 not executed in vault this iteration.
- To Be Done: PO run NOTE-L3 on disk + MCP `content`; implement Phase 1 if Comments UI required.
- References: `TT_ABYSS_ROADMAP.md`, `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 12:50 UTC

- Context: PO wants one palette sync command; full pull duplicated startup behavior.
- Target: **2.0.45** — remove **Synchronize (full pull from TickTick)**; keep **Synchronize** + ribbon.
- Actions log: Dropped `tts-sync-full` from `registerSyncUi()`; updated `SMOKE_TESTS.md`, `PROJECT_STATE.md`.
- Validation: `npm run build` ok.
- Problems: Manual full pull only via reload Obsidian (startup still uses `synchronization(true)`).
- To Be Done: Optional setting for manual full pull if needed later.
- References: `src/main.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 12:42 UTC

- Context: User saw renamed palette entries; ribbon sync icon missing while startup sync blocked `pluginLoad`.
- Target: **2.0.44** — restore **Synchronize** naming; register ribbon in `onload` with commands.
- Actions log: `registerSyncUi()` adds ribbon + both commands; removed duplicate ribbon from `pluginLoad`.
- Validation: `npx vitest run` → 536 passed; `npm run build` → ok.
- Problems: No changes.
- To Be Done: BRAT **2.0.44** + reload.
- References: `src/main.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 12:28 UTC

- Context: Palette had no sync commands while startup sync blocked deferred `pluginLoad`.
- Target: **2.0.43** — register sync commands synchronously in `onload`.
- Actions log: `registerSyncPaletteCommands()`; names **TickTickSync: Synchronize** / **Full synchronize from TickTick**.
- Validation: `npx vitest run` → pass; `npm run build` → ok.
- Problems: Startup sync still blocks other features until it finishes; commands now visible immediately.
- To Be Done: BRAT **2.0.43**; search palette `TickTick` or `sync`.
- References: `src/main.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 12:15 UTC

- Context: Docs and smokes for notes/context tags; palette lost one-shot full TickTick pull.
- Target: **2.0.42** — restore command; document NOTE-* / CTX-*; automated SYNC-12.
- Actions log: `tts-sync-full` in `src/main.ts`; `SMOKE_TESTS.md` sections; `syncSmoke.test.ts` SYNC-12; version bump.
- Validation: `npx vitest run` → 536 passed; `npm run build` → ok; MCP `test 3` still `obsidian` only until vault re-sync with **2.0.41+**.
- Problems: Live CTX-1/2 need Obsidian push after **2.0.41+**; `40 KB/` out of default scope.
- To Be Done: BRAT **2.0.42**; user re-sync Active Zone child for `proj/` tag; Phase 1 comments.
- References: `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 12:02 UTC

- Context: PO asked for TickTick filter tags mirroring Abyss grouping by source note (and project MOC), not only `parentId`.
- Target: **2.0.41** — push `note/<slug>` / `proj/<slug>` on sync; strip on pull.
- Actions log: `src/contextTags.ts`; hook in `convertLineToTask` / `convertTaskToLine`; setting `syncNoteContextTags` (Abyss format); UI in `NotesSettings.svelte`; preset `TTS-data-preset.json`.
- Validation: `npx vitest run` → 535 passed; `npm run build` → ok.
- Problems: `40 KB/` still outside default `syncScopeFolders` — add folder to push log tasks.
- To Be Done: Phase 1 TT Comments API; re-sync lines to attach tags in TickTick.
- References: `TT_ABYSS_ROADMAP.md`, `CHANGELOG.md`

### Iteration 2026-10-19 11:45 UTC

- Context: PO confirmed L1+L3; TT tasks lack project/note context vs Abyss grouping.
- Target: Document Abyss UI grouping vs TT `parentId`/lists; propose C1–C6 in roadmap.
- Actions log: Expanded `TT_ABYSS_ROADMAP.md` Phase 2b; verified `test 3` has `parentId` on TTS-Projects.
- Validation: MCP `get_task_by_id` for Active Zone child shows parent link; inbox tasks do not.
- Problems: Empty `project:` on task notes breaks `resolveForFile` (`open` in vault).
- To Be Done: Implement C2 `projectContextTag`; Phase 1 comments API.
- References: `TT_ABYSS_ROADMAP.md`, `CHANGELOG.md`

### Iteration 2026-10-19 11:30 UTC

- Context: Pilot confirmed Abyss comments need Enter to persist; descriptions sync in 2.0.40; user wants TT Comments UI, task↔note model, subtask smokes.
- Target: Three-phase roadmap (API comments, Abyss note topology, subtask matrix).
- Actions log: Added `TT_ABYSS_ROADMAP.md`; verified TickTick `add_comment`/`get_comment`/`delete_comment` via MCP; updated `PROJECT_STATE.md` backlog.
- Validation: MCP probe comment on `6ad5c3c3…` created and deleted; `get_task_by_id` still has description-only `content`.
- Problems: No `update_comment` in MCP — edit sync may be delete+recreate (`open`).
- To Be Done: Implement Phase 1 (`syncAbyssCommentsViaApi`); PO sign-off Phase 2 (L1+L3 recommended).
- References: `TT_ABYSS_ROADMAP.md`, `ABYSS_NOTES_ALIGNMENT.md`, `CHANGELOG.md`

### Iteration 2026-10-19 09:28 UTC

- Context: Pilot smokes — Abyss description on **тест-синк** did not reach TickTick; TT body on **task-13-43-vault-r3** did not refresh Obsidian when `modifiedTime` was stale.
- Target: **2.0.40** — Obs→TT push and TT→Obs pull for single-line Abyss notes (`- >`).
- Actions log: Line-hash includes note text when `syncNotes` and `taskLines.length > 0` (was `> 1`); `vaultLineBehindTask` parses full Abyss block and compares `content`/`desc` to live TT.
- Validation: `npx vitest run` → 530 passed; root cause matched journal pushes with `"content":""` while vault had `- >` children.
- Problems: Comments (`- stamp:`) still need soak; Abyss UI must flush child lines to `.md` before sync.
- To Be Done: Reload **2.0.40** on pilot vault; re-sync **тест-синк** and a TT-only body edit.
- References: `src/services/TaskModificationDetector.ts`, `src/services/VaultSyncCoordinator.ts`, `ABYSS_NOTES_ALIGNMENT.md`, `CHANGELOG.md`

### Iteration 2026-10-19 07:25 UTC

- Context: Save Abyss↔TT notes analysis; refocus pilot on project scheme and subtask sync.
- Target: Durable docs for notes alignment and for projects / Active Zone / subtask order.
- Actions log: Added `ABYSS_NOTES_ALIGNMENT.md`, `SYNC_PROJECTS_AND_SUBTASKS.md`; linked from `GTD_SYNC_CASES.md` and `PROJECT_STATE.md`.
- Validation: No code change.
- Problems: CASE-P3/P4/P6 and subtask-order live smokes still open.
- To Be Done: Execute §5 in `SYNC_PROJECTS_AND_SUBTASKS.md` on `Thinkpad-tts-test`.
- References: `ABYSS_NOTES_ALIGNMENT.md`, `SYNC_PROJECTS_AND_SUBTASKS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 07:18 UTC

- Context: Full-sync progress modal blocked the vault; user wanted the same top-right toast style as other plugin Notices.
- Target: **2.0.39** — replace modal with persistent `Notice` for full and inline sync progress.
- Actions log: `SyncProgressNotice`; removed `SyncProgressModal`; inline activity uses the same notice stack (not status bar).
- Validation: `npm run build` → ok.
- Problems: open until release.
- To Be Done: Release **2.0.39**.
- References: `src/modals/SyncProgressNotice.ts`, `src/services/SyncActivityIndicator.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 07:08 UTC

- Context: Progress UI should cover inline TickTick updates; scheduled full sync should be optional noise.
- Target: **2.0.38** — `SyncActivityIndicator` (modal + status bar); setting `showSyncProgressOnScheduledSync` (default off).
- Actions log: Wired inline indicator on line push, checkbox, subtask, check database; full sync respects trigger `manual` / `scheduled` / `startup`.
- Validation: `npx vitest run src/test/syncActivityIndicator.test.ts` → 3 passed; `npm run build` → ok.
- Problems: open until release.
- To Be Done: Release **2.0.38**; reload plugin on pilot vault.
- References: `src/services/SyncActivityIndicator.ts`, `AutoSyncIntervalSection.svelte`, `CHANGELOG.md`

### Iteration 2026-10-19 06:58 UTC

- Context: Phase B live smokes with vault open; operator wanted visible sync activity during long runs.
- Target: Ship **2.0.37** progress modal; log Phase B results; skip Phase C.
- Actions log: `SyncProgressModal` + steps in `synchronizationInner`; Phase B agent pass (pull, TT→Obs rename, R7); R3 not automated (disk edit ≠ editor push).
- Validation: `npx vitest run` → pass; live `agent-phase-b-*` + `test-3-phase-b-tt` on pilot vault.
- Problems: Shipped in **2.0.37** (reload plugin to see modal). R3/R8 still need in-editor edits by user.
- To Be Done: Release **2.0.37**; user R3 in Obsidian editor; optional R5/R6.
- References: `src/modals/SyncProgressModal.ts`, `src/services/index.ts`, `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 06:52 UTC

- Context: Close rename investigation; document what agents can automate vs deletion modals in Obsidian.
- Target: `SMOKE_TESTS.md` rename matrix R1–R8, phased plan A–D, result log; align `PROJECT_STATE` / `PO_STATUS` with **2.0.36** pilot status.
- Actions log: User **R1/R2 pass** on 2.0.36; agent `npx vitest run` → 527 pass, smoke bundle 51 pass; MCP live pull skipped when vault inactive.
- Validation: `npx vitest run` → 527 passed (2026-10-19).
- Problems: CASE-DEL-* still need human **Confirm** on `TaskDeletionModal` (agent cannot click UI).
- To Be Done: Phase B R3/R7/R8; Phase C deletion suite; Phase D AF-* soak.
- References: `SMOKE_TESTS.md`, `TaskDeletionModal.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 05:36 UTC

- Context: Delta pull skipped title-only TT renames when `modifiedTime` stayed unchanged; `pushLocalEditsFirst` then overwrote TT from stale `abyss-active` lines (see sync journal `obs->tt` on `6ad5ab55…`).
- Target: **2.0.36** — never push a stale vault title when live TickTick is ahead; still rewrite vault when the checkbox lags.
- Actions log: `skipPushWhenTickTickRenamedVaultLine` in `TaskModificationDetector`; `vaultLineBehindTask` + fresh `getTaskById` in `VaultSyncCoordinator`; cleaned pilot probes in TT and vault (`AF-dup-*`, regression task, LOGIC-A32, FOOL-TT).
- Validation: `npx vitest run` → 527 passed; `npm run build` → ok; `main.js` copied to Thinkpad-tts-test plugin folder.
- Problems: Shipped in **2.0.36**.
- To Be Done: No changes (R1/R2 verified by user on 2.0.36).
- References: `src/services/TaskModificationDetector.ts`, `src/services/VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 05:32 UTC

- Context: TT rename on TTS-Inbox did not update `abyss-active.md`; inflated `updatedAt` after vault push made pull keep stale Dexie rows.
- Target: Prefer TickTick `modifiedTime` in conflict resolution; refresh vault lines when checkbox text lags the DB task.
- Actions log: `effectiveTaskRevision` in `conflicts.ts`; `vaultLineBehindTask` in `VaultSyncCoordinator`; `upsertTask` uses TT `modifiedTime`; removed bogus `modifiedTime` stamp in `forceUpdates`. Pilot vault/TT smoke probes removed.
- Validation: `npx vitest run src/test/conflicts.test.ts` → pass.
- Problems: mitigated in **2.0.36** (see iteration above).
- To Be Done: No changes.
- References: `src/sync/conflicts.ts`, `src/services/VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 04:56 UTC

- Context: Pull wrote `#obsidian` on TickTick-born lines when `stopInjectingTickTickTag` was on; that tag should mean vault birth only.
- Target: On pull, `#obsidian` only when TickTick still carries the `obsidian` tag; otherwise `#ticktick`.
- Actions log: Fixed `convertTaskToLine` source-tag branch; extended `taskParser.sourceTag.test.ts`; noted SYNC-L6 in `SMOKE_TESTS.md`.
- Validation: `npx vitest run src/test/taskParser.sourceTag.test.ts src/test/syncSmoke.test.ts` → pass; `npm run build` → ok.
- Problems: Shipped in **2.0.35**.
- To Be Done: BRAT → 2.0.35; reload plugin; re-sync TT-born lines to rewrite `#obsidian` → `#ticktick` where appropriate.
- References: `src/taskParser.ts`, `src/test/taskParser.sourceTag.test.ts`, `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 03:45 UTC

- Context: A pause while typing pushed half-finished lines such as `%%`.
- Target: Push a line when the cursor leaves it. Keep checkbox clicks and manual Synchronize.
- Actions log: Removed the editor-change timer. `lineNumberCheck` calls `lineSettledCheck`, which creates or updates the line that was left.
- Validation: Typecheck not gated; `lineSettledCheck` is wired from the existing cursor-move path.
- Problems: Shipped in **2.0.34**. A line is pushed when the cursor leaves it, or on Synchronize.
- To Be Done: Install 2.0.34. Type a checkbox, pause, then press Enter. The task appears only after Enter.
- References: `src/services/EventHandlerService.ts`, `src/main.ts`, `src/services/index.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 03:40 UTC

- Context: A new TTS-Inbox task was going to `30 Tasks/TickTick/TTS-Inbox.md`. That broke Abyss capture.
- Target: Inbox tasks born in TickTick land in the Abyss capture note with `#inbox`.
- Actions log: `fileForNewTickTickTask` uses `abyss-tasks` `taskFilePath` (`00 Inbox/abyss-active.md`). The line gets `#inbox`.
- Validation: `npx vitest run src/test/syncScope.test.ts src/test/projectParentKeep.test.ts` → 20 passed.
- Problems: Shipped in **2.0.33**.
- To Be Done: Install 2.0.33, create a task in TTS-Inbox, confirm the line in `abyss-active.md`.
- References: `src/services/VaultSyncCoordinator.ts`, `src/taskParser.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 03:35 UTC

- Context: Smoke list did not cover the inbox-tag drop, the unfinished `%%` line, or the 5s editor wait.
- Target: Those rows run with the existing unit suite.
- Actions log: Added LOGIC-10–12 and live LOGIC-E/F to `SMOKE_TESTS.md`. A project list keeps a stage tag that is not `inbox`.
- Validation: `npx vitest run src/test/logicSmoke.test.ts src/test/listMapping.test.ts src/test/projectParentKeep.test.ts src/test/foolCases.test.ts` → 18 passed.
- Problems: LOGIC-E and LOGIC-F need a reload and a task created in the TickTick app (`open`).
- To Be Done: Reload, create a task in TTS-Inbox, move it to TTS-nextAction, confirm the line and the missing `inbox` tag.
- References: `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-19 03:30 UTC

- Context: `#inbox` stayed on a task after it left TTS-Inbox. A task created in TTS-Inbox had no file to land in. Editor sync fired after 1s and saved lines like `%%`.
- Target: Drop `inbox` off a task that is not on the inbox list. Write a new allow-listed task into `30 Tasks/TickTick/<list>.md`. Wait 5s and skip an unfinished `%` line.
- Actions log: `tagsForCurrentList` on pull and push; `dropStaleStageTags` updates TickTick; `determineTargetFile` registers a list file; editor debounce 5s; `isUnfinishedCapture`.
- Validation: `npx vitest run src/test/foolCases.test.ts src/test/listMapping.test.ts src/test/services/VaultSyncCoordinator.test.ts` → 33 passed.
- Problems: The task already titled `%%` stays until deleted (`open`). Needs a plugin reload.
- To Be Done: Reload Obsidian. Create a task in TTS-Inbox and confirm a line in `30 Tasks/TickTick/TTS-Inbox.md`. Move a task off the inbox and confirm the `inbox` tag is gone.
- References: `src/services/EventHandlerService.ts`, `src/services/VaultSyncCoordinator.ts`, `src/listMapping.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 02:30 UTC

- Context: LOGIC-B2 title updated on TTS-Inbox while the local record already said TTS-nextAction, so no project move was sent.
- Target: Move from the project TickTick actually reports, and do not keep a destination list locally when that move fails.
- Actions log: `listMoveSource` in the modification path; `moveTaskProject` returns false when `projectMove` fails; empty project-move responses count as failure.
- Validation: `npx vitest run src/test/syncScope.test.ts src/test/listMapping.test.ts` → 20 passed.
- Problems: Live move confirmed after reload (`resolved`). LOGIC-B2 `6ad4df192f54922b67e55fa4` is on TTS-nextAction.
- To Be Done: Add `inbox = TTS-Inbox` only if `#inbox` should be a mapped stage.
- References: `src/syncScope.ts`, `src/services/TaskModificationDetector.ts`, `src/services/TicktickRestAPI.ts`, `CHANGELOG.md`

### Iteration 2026-10-19 00:50 UTC

- Context: Re-run the logic smokes on 2.0.32 in the open test vault.
- Target: `#inbox` stays on TTS-Inbox. Adding `#type/next` moves the task to TTS-nextAction.
- Actions log: Updated `SMOKE_TESTS.md` rows A–D. Ran the unit files. Created LOGIC-A32 and edited LOGIC-B2, then synchronized.
- Validation: `npx vitest run` on logicSmoke, listMapping, projectParentKeep → 13 passed. LOGIC-A32 on TTS-Inbox. LOGIC-B2 title updated on TTS-Inbox; list did not change (`open`).
- Problems: List move is still not applied on the live task (`open`).
- To Be Done: Trace `moveTaskProject` for LOGIC-B2 `6ad4df192f54922b67e55fa4`.
- References: `SMOKE_TESTS.md`, `CHANGELOG.md`

### Iteration 2026-10-18 15:10 UTC

- Context: `#inbox` created tasks on the real Inbox list. Adding `#type/next` later did not move a task, because the stage tag is stripped before the tag-diff.
- Target: Unmapped tags stay on the file's default list. A mapped stage still moves the TickTick list.
- Actions log: Skip list-name matching when `tagListMappings` is set. Move the task when `projectId` changes even if the remaining tags match.
- Validation: `npx vitest run src/test/listMapping.test.ts` → 4 passed.
- Problems: Shipped in **2.0.32**.
- To Be Done: Install 2.0.32 and re-sync a line whose tag changes from none to `#type/next`. Add `inbox = TTS-Inbox` if that tag should select the pilot inbox.
- References: `src/taskParser.ts`, `src/services/TaskModificationDetector.ts`, `CHANGELOG.md`

### Iteration 2026-10-18 14:55 UTC

- Context: The settled task, folder, mapping, and pull rules were scattered across chat notes.
- Target: One logic section, a smoke list, and a run of the rows that do not need the Obsidian UI.
- Actions log: Updated `ABYSS_FIRST_PLAN.md` §6 and `SMOKE_TESTS.md`; added `src/test/logicSmoke.test.ts`.
- Validation: `npx vitest run src/test/logicSmoke.test.ts src/test/listMapping.test.ts src/test/projectParentKeep.test.ts` → 12 passed. TickTick: test 3 `6ad4902e…` and test 4 `6ad4b062…` are children of Phase C on TTS-Projects.
- Problems: LOGIC-A, LOGIC-B, and LOGIC-C need a click-through in Obsidian (`open`).
- To Be Done: Run LOGIC-A–C in `Thinkpad-tts-test` after 2.0.31 is installed.
- References: `SMOKE_TESTS.md`, `ABYSS_FIRST_PLAN.md`, `src/test/logicSmoke.test.ts`, `CHANGELOG.md`

### Iteration 2026-10-18 14:45 UTC

- Context: Template bullets `- [[]]` under related-articles sections were read as checkboxes.
- Target: A wiki-link placeholder is not a task. Real checkboxes `[ ]`, `[x]`, `[/]` still are.
- Actions log: Tightened `checkboxRegex` in `src/taskParser.ts` so the status character cannot be `[` or `]`.
- Validation: `npx vitest run src/test/foolCases.test.ts` → 3 passed.
- Problems: Abyss Tasks uses the same loose pattern and still lists these lines (`open`, not our plugin). Shipped in **2.0.31**.
- To Be Done: Install 2.0.31. Abyss will keep showing these lines until its own matcher changes.
- References: `src/taskParser.ts`, `CHANGELOG.md`

### Iteration 2026-10-18 14:15 UTC

- Context: GTD stages can be TickTick lists or TickTick tags used by filter views. Moves must work both ways.
- Target: Setting `gtdStageVia` = `list` (default) or `tag`, same mapping table.
- Actions log: Helpers in `listMapping.ts`; push and pull in `taskParser.ts`; select in GTD settings.
- Validation: `npx vitest run src/test/listMapping.test.ts src/test/projectParentKeep.test.ts` → 6 passed.
- Problems: Filter views are created in the TickTick app, not by the plugin (`open` as a manual step). Shipped in **2.0.30**.
- To Be Done: Install 2.0.30; choose Tag → list or Tag → tag and sync one `#type/next` line.
- References: `src/listMapping.ts`, `src/taskParser.ts`, `ABYSS_FIRST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-18 12:20 UTC

- Context: Pull of new TickTick tasks should be list OR `tts-test`, not both. Birth tags stay. Date views share the due date.
- Target: `tickTickTaskEntersVault` uses OR; plan §6 matches that, and C/D/E are checked.
- Actions log: OR gate in `src/syncScope.ts` and the Obsidian update check; rewrote `ABYSS_FIRST_PLAN.md` §6.A–E.
- Validation: `npx vitest run` on syncScope, listMapping, projectParentKeep, projectSchemePushContext → 22 passed. TickTick: test 3 and test 4 are subtasks on TTS-Projects; no TTS task due 2026-10-18 through 2026-10-25.
- Problems: Installed plugin is still 2.0.29, so the OR gate is not live (`open`).
- To Be Done: Release when asked; add `📅` on a pilot line and confirm TickTick Today.
- References: `src/syncScope.ts`, `ABYSS_FIRST_PLAN.md`, `CHANGELOG.md`

### Iteration 2026-10-18 12:10 UTC

- Context: Abyss 2.1.2 inbox is untagged top-level lines; `#obsidian` ejects them while they remain on TTS-Inbox.
- Target: A written order for the next alignment, after the tag and view rules were checked in the plugin.
- Actions log: Added `ABYSS_FIRST_PLAN.md` §6; pointed `PROJECT_STATE.md` Target at that order.
- Validation: Read Abyss `main.js` inbox rule (`depth===0 && tags.length===0`) and test-vault `data.json`.
- Problems: No code change in this iteration (`open` work remains §6.A–B).
- To Be Done: Release the linked-line pull; drop the `tts-test` gate on later edits of linked lines; stop writing `#obsidian` on the checkbox.
- References: `ABYSS_FIRST_PLAN.md`, `PROJECT_STATE.md`, `CHANGELOG.md`

### Iteration 2026-10-18 11:50 UTC

- Context: Completing test 2 on TTS-Inbox left the Active Zone line unchecked. The task only has the tag `obsidian`.
- Target: A line that already has `ticktick_id` follows TickTick completion on sync. New unlinked tasks still require SyncTag.
- Actions log: `allowVaultUpdate` used by `VaultSyncCoordinator` so linked tasks on an allow-listed list are written back.
- Validation: `npx vitest run src/test/syncScope.test.ts src/test/services/VaultSyncCoordinator.test.ts` → 39 passed.
- Problems: Installed 2.0.29 still skips these updates (`open` until the next release).
- To Be Done: Release and sync again; the test 2 line should become checked.
- References: `src/syncScope.ts`, `src/services/VaultSyncCoordinator.ts`, `CHANGELOG.md`

### Iteration 2026-10-18 09:40 UTC

- Context: Active Zone lines on a project note sometimes landed on TTS-Inbox; a later line became a subtask on TTS-Projects.
- Target: File-save push uses the same project parent and list as a full sync; a later parent attach also moves the list.
- Actions log: `ProjectSchemeService.ensurePushContext` before new-task and modification scans; `moveTaskProject` before `parentMove` when the list id changes; skip non-string tags in `addTagsToLine`.
- Validation: `npx vitest run` → 500 passed (2 new cases in `projectSchemePushContext.test.ts`).
- Problems: Shipped in **2.0.29** (`resolved` once BRAT installs that release).
- To Be Done: Install 2.0.29 on `Thinkpad-tts-test`; re-add an Active Zone line and confirm it appears under the project on TTS-Projects.
- References: `src/services/ProjectSchemeService.ts`, `src/services/TaskModificationDetector.ts`, `src/taskParser.ts`, `CHANGELOG.md`

### Iteration 2026-10-17 12:05 UTC

- Context: Need repeatable pilot proof that Obsidian line removal deletes on TickTick after 2.0.28.
- Target: Smoke checklist and formal `CASE-DEL-*` scenarios.
- Actions log: Added `SMOKE_TESTS.md`; `GTD_SYNC_CASES.md` §8 deletion cases; updated `PROJECT_STATE.md` validation pointers.
- Validation: Doc-only; execute on `Thinkpad-tts-test` with plugin 2.0.28.
- Problems: DEL-* status **open** until tester fills result log (`open`).
- To Be Done: Run DEL-1 through DEL-5; mark pass/fail in `SMOKE_TESTS.md`.
- References: `SMOKE_TESTS.md`, `GTD_SYNC_CASES.md`, `CHANGELOG.md`

### Iteration 2026-10-17 11:45 UTC

- Context: Obs→TT delete UX failed bulk cleanup; Step/1/2/3 still on TTS-Projects while lines remain in pilot notes.
- Target: One confirm per sync for all removed/orphan tasks; longer modal timeout; orphan scan; clearer notices (2.0.28).
- Actions log: `processSyncRemovedTasks`, `collectTaskIdsAbsentFromVault`, scaled `deletionPromptTimeoutMs`; phase 2 calls vault-wide pass once.
- Validation: `npm test -- --run` → 498 passed; `npm run build` ok.
- Problems: Tasks still in vault (e.g. pilot Active Zone `- [ ] 1/2/3`) stay on TT until lines removed (`open`).
- To Be Done: Install 2.0.28 in test vault; remove template lines from project notes if unwanted on TT.
- References: `CHANGELOG.md`, `src/services/TaskDeletionHandler.ts`, `src/modals/TaskDeletionModal.ts`

### Iteration 2026-10-17 11:01 UTC

- Context: Pilot vault Step 1/2/3 cleanup; owner saw repeated “Tasks will not be deleted… rectify” with no delete dialog on later syncs.
- Target: Clear UX for Obs→TT delete prompts; each manual sync should re-offer deletion after timeout/cancel.
- Actions log: `TaskDeletionModal` returns `DeletionPromptResult`; `clearPendingDeletions()` at sync Phase 2; clearer notices in `TaskDeletionHandler`.
- Validation: `npm test -- --run src/test/modalTimeout.test.ts src/test/services/deletionGuard.test.ts` → 3 passed.
- Problems: Leftover TT orphans still need Confirm on dialog or manual TT delete until build deployed (`open`).
- To Be Done: Build 2.0.28; reload plugin in test vault; sync with Confirm Deletion on each prompt.
- References: `CHANGELOG.md`, `src/modals/TaskDeletionModal.ts`, `src/services/TaskDeletionHandler.ts`

### Iteration 2026-10-16 15:55 UTC

- Context: Owner asked to execute Abyss-first Step 4 (lines stay put; scope push without mandatory `#ticktick`).
- Target: `abyssTasksFormat` + configured `syncScopeFolders` track/push in-place; pull prefers vault `presentAt`; no file move on TT list change.
- Actions log:
  - `syncScope.ts` — `scopePushWithoutMarker()`, `hasConfiguredPushScope()`.
  - `taskParser.ts` — `isLineTrackedForSync`, `#obsidian` on push when `stopInjectingTickTickTag`; no `#ticktick` injection in convert.
  - Wired tracking into `TaskModificationDetector`, `syncModule.forceUpdates`, `index` checkDB, `TaskOperationsService`, `NewFileMap`.
  - `VaultSyncCoordinator` — pull target: vault location wins over list-file/DB.
  - `fileOperation.ts` — skip markdown relocate on list tag change when `abyssTasksFormat`.
  - Tests: `src/test/step4ScopeSync.test.ts`, extended `taskParser.sourceTag.test.ts`.
- Validation: `npm test -- --run` → 498 passed; `npm run build` ok.
- Problems: Phase D pilot spot-check in Obsidian still owner verify (`open`).
- To Be Done: Deploy build to test vault; normal Sync on `TTS-PILOT-tag-routing`; Step 5 settings copy + P6 regression doc.
- References: `CHANGELOG.md`, `ABYSS_FIRST_PLAN.md` Step 4, `src/taskParser.ts`, `src/syncScope.ts`

### Iteration 2026-10-16 15:51 UTC

- Context: Reset tasks hollowed project parent lines and pushed live Projects; owner asked to fix reset/repair.
- Target: Safe reset path, vault repair, pilot-only push for out-of-list tasks.
- Actions log:
  - `repairProjectNoteTasks` hoists synced children into Active Zone; drops parent-id lines.
  - `forceUpdates` skips/removes scheme parents, duplicate parent lines, out-of-`syncedLists` tasks.
  - Reset runs `repairAllProjectNotes` first; modification push respects same limits.
  - Repaired test vault `10 Projects/*.md` via repair helper.
- Validation: `npm test -- --run` → 494 passed; sample note `оборудовать рабочее место.md` Active Zone only.
- Problems: TickTick live **Projects** may still need manual check after prior reset (`open`).
- To Be Done: Reload Obsidian 2.0.26; normal sync (not reset) on test vault.
- References: `CHANGELOG.md`, `src/projectScheme.ts`, `src/services/syncModule.ts`

### Iteration 2026-10-16 15:36 UTC

- Context: Owner reported P6 on pilot project note (duplicate parent checkbox; subtasks under Metadata); continue Step 4–5 hardening.
- Target: Scheme parents never sync as lines; children insert into Active Zone, not under duplicate parent / callout.
- Actions log:
  - `projectScheme.ts` — `isProjectParentDuplicateLine`, `stripProjectParentDuplicateLines`.
  - `ProjectSchemeService` — strip duplicate parent line on scheme run; `lineDuplicatesProjectParent`.
  - `NewFileMap` — do not nest under scheme parent id; Active Zone insert on parent move.
  - `taskParser`, `TaskModificationDetector`, `fileOperation` — ignore/push-skip duplicate parent lines.
  - Tests in `projectScheme.test.ts`.
- Validation: `npm test -- --run` → 493 passed; `npm run build` ok.
- Problems: Existing mis-placed lines need one sync after plugin deploy to relocate (`open` on test vault).
- To Be Done: Copy `dist/` to test vault; sync; Step 4 scope-based push without line tag.
- References: `CHANGELOG.md`, `GTD_SYNC_CASES.md` CASE-P6, `src/projectScheme.ts`

### Iteration 2026-10-16 15:30 UTC

- Context: Owner chose Step 3 Option B (untagged inbox + ignore sync marker in Abyss); asked to record presets and explain `taskIgnoreQuery`.
- Target: Close §3.1 in plan; apply B on test vault; document in pilot runbook.
- Actions log:
  - `ABYSS_FIRST_PLAN.md` §3.1 — **Option B** + one-liner.
  - Test vault: `TTS-abyss-preset.json`; `abyss-tasks/data.json` `taskIgnoreQuery` → `#ticktick`.
  - `TTS-PILOT-RUN.md` Phase A — Abyss preset step; `TODO.md`, `PROJECT_STATE.md` updated.
- Validation: `abyss-tasks/data.json` contains `"taskIgnoreQuery": "#ticktick"`; preset file present under `00 Inbox/`.
- Problems: Inbox UI behavior after reload still needs owner verify (`open`).
- To Be Done: Reload Obsidian; Inbox (`I`) spot-check; Step 4 no-tag sync in plugin.
- References: `CHANGELOG.md`, `ABYSS_FIRST_PLAN.md`, test vault `00 Inbox/TTS-abyss-preset.json`, `TTS-PILOT-RUN.md`

### Iteration 2026-10-16 14:12 UTC

- Context: Owner asked to execute Abyss-first Step 2 and expand Step 3 inbox options.
- Target: Align test vault Abyss config with sync; document Step 3 A/B/C in depth.
- Actions log:
  - Test vault: `abyss-tasks/data.json` — `membershipQuery` `10 Projects/`, project insert `## Active Zone`, `taskFilePath` `00 Inbox/abyss-active.md`; created `00 Inbox/abyss-active.md`.
  - Expanded `ABYSS_FIRST_PLAN.md` Step 3 (variants, comparison table, preset note).
- Validation: Settings match MOC template Active Zone heading; capture path inside `syncScopeFolders`.
- Problems: Step 3 decision still open; Option B needs UI verify for `taskIgnoreQuery`.
- To Be Done: Reload Obsidian; verify Abyss Projects + add task in MOC; pick Step 3 A/B/C.
- References: `CHANGELOG.md`, `ABYSS_FIRST_PLAN.md`, test vault `abyss-tasks/data.json`

### Iteration 2026-10-16 14:05 UTC

- Context: Owner confirmed Abyss-first principles P1–P6 for the sync plan.
- Target: Close Step 1 in `ABYSS_FIRST_PLAN.md`; record PO sign-off.
- Actions log: Marked Step 1 done in plan, `PO_STATUS.md`, `PROJECT_STATE.md`, `TODO.md`.
- Validation: Owner message "confirmed" in chat.
- Problems: Step 3 inbox/marker choice still open.
- To Be Done: Step 2 (Abyss vault config on test vault); Step 3 decision.
- References: `CHANGELOG.md`, `ABYSS_FIRST_PLAN.md`, `PO_STATUS.md`

### Iteration 2026-10-16 13:55 UTC

- Context: Owner overwhelmed by topology R complexity; wants sync aligned with Abyss Tasks logic, planned in steps.
- Target: Single phased plan; park CASE-T4 / canonical list-file requirement for v1.
- Actions log:
  - Added `ABYSS_FIRST_PLAN.md` — principles P1–P6, Steps 1–8, inbox options A/B/C, scope cut, AF-* case outline.
  - Updated `PROJECT_STATE.md`, `PO_STATUS.md` (step 4 / T4), `TODO.md` checklist.
- Validation: No code changes; plan cross-check with `GTD_SYNC_RESEARCH.md` §2.
- Problems: Step 3 inbox choice and Step 3.1 still pending owner input (`open`).
- To Be Done: Owner Step 1 + 3; vault Step 2 on test vault.
- References: `CHANGELOG.md`, `ABYSS_FIRST_PLAN.md`, `PROJECT_STATE.md`

### Iteration 2026-10-16 12:20 UTC

- Context: Owner asked for detailed real-world GTD sync cases, not a short summary.
- Target: Single catalog testers and implementers can execute and sign off against.
- Actions log:
  - Added `GTD_SYNC_CASES.md` — vocabulary, pilot preset, 22 CASE-* scenarios (safety, project scheme, topology R tasks, pull, negatives, migration), pilot matrix, engineering sequence.
  - Linked from `PO_STATUS.md`, `PROJECT_STATE.md`, `GTD_SYNC_RESEARCH.md`; test vault `TTS-PILOT-RUN.md` phase → case map.
- Validation: Cross-check against pilot journal ids and `TTS-PILOT-RUN.md` outcomes (2026-10-16).
- Problems: **CASE-T4** (list-file mirror) and **CASE-P6** (parent as duplicate checkbox) remain open.
- To Be Done: Implement CASE-T4 for **2.0.25**; exercise untested cases in §9 matrix.
- References: `CHANGELOG.md`, `GTD_SYNC_CASES.md`, `PO_STATUS.md`, `GTD_SYNC_RESEARCH.md`

### Iteration 2026-10-16 08:15 UTC

- Context: Owner asked for hands-on pilot testing (Phases C–E) on `Thinkpad-tts-test` after **2.0.24**.
- Target: Verify sync end-to-end against `TTS-PILOT-RUN.md` success criteria.
- Actions log:
  - Created `10 Projects/TTS-PILOT- Phase C test.md` and `30 Tasks/TTS-PILOT-tag-routing.md`; triggered sync via `obsidian://adv-uri` + `tickticksync-abyss:tts-sync`.
  - Phase C pass: parent `6ad1dc711befa8582aceadd7` in **TTS-Projects**, `ticktick_id` on note, no link in TT title.
  - Phase D partial: task `6ad1dc721befa8582aceadd8` in **TTS-nextAction**; vault line in source file only (list stub still empty).
  - Phase E spot: `syncedLists=[]` sync did not append journal pulls; preset restored.
  - Updated test vault `TTS-PILOT-RUN.md` checkboxes; `PO_STATUS.md` pilot table.
- Validation: TickTick MCP task/list lookup; redo journal `sync-mvaowegq-l-tv6y` at 08:12 UTC.
- Problems: Per-list file mirror for obs-created tasks (`open`); legacy vault root stubs from first unlimited sync (`open`).
- To Be Done: Product decision on list-file vs source-file; optional soak; live `Thinkpad` still blocked.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `00 Inbox/TTS-PILOT-RUN.md` (test vault)

### Iteration 2026-10-16 07:58 UTC

- Context: Settings UI duplicated GTD/project controls under Notes and legacy Limit sync conflicted with synced lists.
- Target: Phase A — single canonical GTD surface, clearer tab names, advanced filters only when needed.
- Actions log:
  - Removed `projectSchemeEnabled` and `tagListMappings` from Notes; hid legacy project mapping when scheme on; renamed tab to **Task & note format** with cross-link to GTD.
  - Added **Sync tag** to `GtdSection`; Limit section renamed **Extra filters (advanced)** when lists are ticked; disabled legacy single-list dropdown.
  - Sync Control opens **GTD and projects** by default; intro blurb at top.
- Validation: `npm test` — 492 passed; `npm run build` OK.
- Problems: No changes.
- To Be Done: BRAT **2.0.24**; reload plugin; confirm Notes tab no longer shows scheme/tag→list.
- Version **2.0.24**.
- References: `CHANGELOG.md`, `GtdSection.svelte`, `NotesSettings.svelte`, `LimitSyncSection.svelte`, `SettingsTabs.svelte`

### Iteration 2026-10-16 07:38 UTC

- Context: After every BRAT upgrade, GTD settings (lists, mappings) disappeared in UI and often in `data.json`.
- Target: Upgrades must not rewrite GTD from in-memory defaults; checkpoint/login saves must not trigger stray full-file writes.
- Actions log:
  - `buildPersistedSettings`: merge disk + GTD-safe memory on every `saveSettings`.
  - Version bump on load patches only `data.json` `version`, no full `saveSettings`.
  - Removed `settingsStore.set` auto-save; `updateSettings` defaults to store-only (`persist: true` opt-in).
  - Startup/sync paths use `updateSettings(..., { persist: false })` + explicit `saveSettings`.
  - Version **2.0.23**.
- Validation: `npm test` — 492 passed.
- Problems: Vaults already wiped need one-time preset merge (`TTS-data-preset.json`) (`open`).
- To Be Done: Release **2.0.23**; BRAT update; disable/enable + upgrade smoke test.
- References: `CHANGELOG.md`, `src/settingsMerge.ts`, `src/main.ts`, `src/ui/settings/settingsstore.ts`

### Iteration 2026-10-16 07:25 UTC

- Context: Disabling and re-enabling the plugin cleared GTD keys in `data.json` (`syncedLists`, mappings) even when disk had a full preset.
- Target: No `data.json` rewrite on enable unless version migration actually changed; sync/init must not run before settings load completes.
- Actions log:
  - `ensureSettingsLoaded()` single-flight promise; `onLayoutReady` awaits it before `pluginLoad()` / `initDB`.
  - `loadSettings`: save only when `merged.version !== versionBefore` (not every enable).
  - `settingsStore.set`: auto-save only when `plugin.settingsReady`.
  - `trackDeviceInSettings`: `updateSettings(..., { persist: false })`.
  - Version **2.0.22**.
- Validation: `npm test` — 491 passed; `npm run build` OK.
- Problems: Prior wipes on disk need preset merge once (`open` for affected vaults).
- To Be Done: BRAT to **2.0.22**; disable/enable plugin twice; confirm GTD section and `data.json` unchanged.
- References: `CHANGELOG.md`, `src/main.ts`, `src/ui/settings/settingsstore.ts`, `src/db/dexie.ts`

### Iteration 2026-10-16 07:12 UTC

- Context: On **2.0.20**, Thinkpad test vault `data.json` had six `syncedLists` and four `tagListMappings` on disk but GTD UI showed empty checkboxes and tag textarea (API list fetch empty + Svelte store still on defaults).
- Target: Show disk-backed GTD config in UI before any save; block writes that would wipe on-disk GTD; release **2.0.21**.
- Actions log:
  - `GtdSection`: `loadFields()` from `getSettings()` on mount; `checkboxLists` merges API projects with saved `syncedLists`; status line for loaded count vs preset hint; `wouldWipeGtdFromDisk` guard on UI save; `refreshSettingsStore` when store lags module settings.
  - `wouldWipeGtdFromDisk` in `settingsMerge.ts`; `saveSettings` blocks persist and re-hydrates when wipe detected.
  - Vitest extended; merged `TTS-data-preset.json` into test-vault `data.json` (session fields kept); `dist/` → `tickticksync-abyss`.
  - Version **2.0.21**.
- Validation: `npm test --run` — 491 passed; `npm run build` OK; vault merge → six lists, four mappings.
- Problems: Empty checkbox UI when TickTick login fails is mitigated by showing saved list names (`mitigated`).
- To Be Done: Owner reload plugin in Obsidian; open GTD section and confirm status + mappings.
- References: `CHANGELOG.md`, `src/ui/settings/svelte/sections/GtdSection.svelte`, `src/settingsMerge.ts`, `src/main.ts`

### Iteration 2026-10-16 07:00 UTC

- Context: After BRAT upgrade to **2.0.19** + TickTick login on `Thinkpad-tts-test`, GTD tab showed empty lists/mappings; vault `data.json` on disk was also empty (not UI-only).
- Target: Durable fix so login/early `saveSettings(true)` cannot overwrite GTD keys; restore test-vault preset; release **2.0.20**.
- Actions log:
  - Root cause: race — `saveSettings(true)` on login (or `settingsStore.set` before `loadSettings` completes) wrote in-memory `DEFAULT_SETTINGS` over `data.json`; `loadSettings` then persisted the already-wiped file.
  - `preserveGtdFromDisk` / `hydrateSettingsFromDisk` in `settingsMerge.ts`; `saveSettings` hydrates from disk on forced pre-load saves and merges GTD arrays from disk/snapshot before every write.
  - `GtdSection`: `gtdHydrated` gate — no persist until `plugin.settingsReady`; import GTD JSON from clipboard; token/projectsVersion only reload list checkboxes.
  - Login paths use `updateSettings(loginPatch, { persist: false })` so `settingsStore.set` cannot auto-save before GTD hydrate; `NotesSettings` same hydration gate.
  - Vitest: `settingsPreserveGtd.test.ts`; merged `00 Inbox/TTS-data-preset.json` into test vault `data.json` (session fields kept); `dist/` → test vault.
  - Version **2.0.20**.
- Validation: `npm test --run` — 490 passed; `npm run build` OK; vault merge script → six `syncedLists`, `SyncTag=tts-test`, scheme on.
- Problems: Prior wipe already committed to disk until preset merge (`resolved` for test vault).
- To Be Done: Owner reload plugin **2.0.20** in Obsidian; confirm GTD tab; re-run pilot step 2 if needed.
- References: `CHANGELOG.md`, `src/settingsMerge.ts`, `src/main.ts`, `src/ui/settings/svelte/sections/GtdSection.svelte`, test vault `TTS-data-preset.json`

### Iteration 2026-10-16 06:52 UTC

- Context: Phase B pilot **FAIL** on scoped pull — `SyncTag=tts-test` did not bound project scheme; 16 legacy `10 Projects/` notes touched via live **Projects** list id.
- Target: Scheme parents only from allow-listed `projectsListName` + `syncedLists` + SyncTag; no re-bind of out-of-scope notes; MOC placeholder cleanup; `TTS-Projects.md` stub; release **2.0.18**.
- Actions log: Added `taskMatchesSyncLimit`, `resolveProjectsList`, `isSchemeParentTask`; tightened `ProjectSchemeService.run`; shared filter in `VaultSyncCoordinator`; scheme Projects list gets list stub; `stripActiveZonePlaceholders` in template render; Vitest; version bump.
- Validation: `npm test --run` — 486 passed.
- Problems: Prior pilot note touch-ups in vault not auto-reverted (`open`, manual if needed).
- To Be Done: Re-run Phase B on **2.0.18**; Phases C–E per `TTS-PILOT-RUN.md`.
- References: `CHANGELOG.md`, `src/syncScope.ts`, `src/projectScheme.ts`, `src/services/ProjectSchemeService.ts`

### Iteration 2026-10-16 06:55 UTC

- Context: Owner ran Phase B pilot sync (`sync-mvalv6fr-1-ezhs`) on `Thinkpad-tts-test`; agent verified vault + TickTick MCP.
- Target: Confirm checklist step 2 (TT parent → project note + per-list stubs) without widening scope to live lists.
- Actions log: Read pilot note, `data.json` (secrets redacted), journal `2026-10-16.jsonl`; TickTick MCP `get_task_by_id`, `get_project_with_undone_tasks`, `filter_tasks` tag `tts-test`.
- Validation:
  - Plugin preset: six `syncedLists`, `SyncTag=tts-test`, scheme + `tagListMappings` match `TTS-data-preset.json` — pass.
  - TT task `6ad1c7878f0841315e89a10c`: title `TTS-PILOT: Dishwasher project`, tags `tts-test`/`project`/`obsidian`, no `obsidian://` in title — pass.
  - `TTS-Projects` undone: only pilot parent — pass.
  - Obsidian: `10 Projects/TTS-PILOT- Dishwasher project.md` created with `ticktick_id`, `system/project`, `## Active Zone`, MOC body — pass.
  - List stubs: five files under `30 Tasks/TickTick/` (no `TTS-Projects.md`); pilot sync created no new vault-root list files (root `Inbox.md` mtime predates sync) — partial.
  - Same sync updated 16 existing `10 Projects/*.md` notes tied to live list `69569c948f087c3908f43b93` (added `#ticktick` / metadata) — fail scoped pull.
  - Phases C–E (Obs→TT project, `#type/next` inline, empty `syncedLists`) — not run (no file evidence).
- Problems:
  - `SyncTag` did not limit project-scheme refresh of vault notes already mapped to live **Projects** (`open`).
  - MOC template left placeholder Active Zone checkboxes `1`/`2`/`3` in pilot note; TT `childIds` null (`open`, risk on next Obs→TT).
  - Missing per-list stub for `TTS-Projects` (`open`).
- To Be Done: Fix scope (project scheme + tag filter); strip template placeholders or skip empty template tasks; run Phases C–D; optional cleanup of 16 note touch-ups.
- References: `CHANGELOG.md`, `PO_STATUS.md`, test vault `00 Inbox/TTS-PILOT-RUN.md`, `.tickticksync/journal/2026-10-16.jsonl`

### Iteration 2026-10-16 06:50 UTC

- Context: Owner confirmed settings UI on plugin 2.0.17; pilot soak on `Thinkpad-tts-test` next.
- Target: Harden vault `data.json`, one TT pilot parent, operator runbook, PO checklist status.
- Actions log:
  - Merged `00 Inbox/TTS-data-preset.json` into test-vault `tickticksync-abyss/data.json` (kept session fields); fixed drift (`syncedLists` empty, scheme off, wrong `projectsListId`).
  - Verified vault `manifest.json` **2.0.17** and `main.js` matches repo `dist/`.
  - TickTick MCP: created parent **TTS-PILOT: Dishwasher project** in `TTS-Projects` (`6ad1c7878f0841315e89a10c`, tags `tts-test`, `project`, `obsidian`).
  - Added `00 Inbox/TTS-PILOT-RUN.md`; updated `PO_STATUS.md` pilot checklist table.
- Validation: `node` merge script printed expected GTD keys; `cmp` dist vs vault `main.js` identical.
- Problems: `data.json` had regressed to pre-pilot defaults before merge (`open`, mitigated).
- To Be Done: User runs Phases B–E in `TTS-PILOT-RUN.md`; optional commit/push docs on `tt-sync`.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `00 Inbox/TTS-PILOT-RUN.md` (test vault), `TTS-data-preset.json` (test vault)

### Iteration 2026-10-16 06:45 UTC

- Context: Thinkpad-tts-test Obsidian 1.13.7 — plugin 2.0.16 enabled but no gear on Installed row; vault `main.js` matched release build.
- Target: Settings tab registers on enable; fallback command; release 2.0.17.
- Actions log:
  - Root cause: 2.0.16 still `await loadSettings()` before `addSettingTab` — slow or stuck `loadData`/`saveSettings` blocked tab registration for the gear and sidebar entry.
  - `addSettingTab` runs synchronously at start of `onload`; `loadSettings` moved to `completeSettingsLoad()`; `refreshSettingsStore()` after async load.
  - Command `tickticksync-abyss:open-settings`; ribbon + notice when tab registration throws; docs for 1.13 left-sidebar entry.
  - Version 2.0.17.
- Validation: `npm test -- --run`; `npm run build`; copied `dist/` to test vault.
- Problems: No changes.
- To Be Done: Push `abyss-mapping`, tag `2.0.17`, reload plugin in Obsidian and confirm gear + sidebar entry.
- References: `CHANGELOG.md`, `src/main.ts`, `docs/BRAT_INSTALL.md`

### Iteration 2026-10-16 06:30 UTC

- Context: BRAT install 2.0.15 on Thinkpad-tts-test — no settings gear on **Settings → Community plugins → Installed** row.
- Target: Settings tab registers on enable; release 2.0.16 with same install layout as 2.0.15.
- Actions log:
  - Vault check: folder `tickticksync-abyss`, `community-plugins.json` id match, `data.json` present, `main.js` 649 KiB, `node --check` OK.
  - Release 2.0.15 assets: flat `manifest.json` + `main.js` + `styles.css`; zip `tickticksync-abyss/{main.js,manifest.json,styles.css}` (not a wrong folder name).
  - Root cause: `addSettingTab` ran only inside `onLayoutReady` after `waitForObsidianSync` → gear absent until layout + sync idle (sync can wait indefinitely).
  - `registerSettingsTab()` in `onload` before deferred work; `pluginLoad` no longer loads settings or adds tab; try/catch on deferred load.
  - Version 2.0.16; `docs/BRAT_INSTALL.md` notes Installed-list gear vs catalog page.
- Validation: `npm test -- --run` 481 passed; `npm run build` OK; copied `dist/` to test vault.
- Problems: Users on 2.0.15 need BRAT **Check for updates** or tag `2.0.16` release (`open`).
- To Be Done: Push `abyss-mapping`, publish GitHub release `2.0.16`, reload plugin in Obsidian and confirm gear on Installed row.
- References: `CHANGELOG.md`, `src/main.ts`, `docs/BRAT_INSTALL.md`

### Iteration 2026-10-16 06:22 UTC

- Context: BRAT v1.1+ installs from GitHub release assets; `tt-sync` had no releases and no CI on `abyss-mapping`.
- Target: GitHub Actions CI + release workflow; BRAT install docs aligned with release-based installs.
- Actions log:
  - Added `.github/workflows/ci.yml` (push/PR to `abyss-mapping`: `npm ci`, test, build).
  - Reworked `.github/workflows/release.yml` for `tickticksync-abyss`, tag `v*` / semver, `workflow_dispatch`, release assets.
  - Updated `docs/BRAT_INSTALL.md` (releases vs branch, first-release steps).
- Validation: `npm test` 57 files / 481 passed; `npm run build` OK locally.
- Problems: No GitHub release until workflow runs on `tt-sync` (`open`).
- To Be Done: Run release workflow or push version tag; BRAT add beta plugin after first release.
- References: `CHANGELOG.md`, `docs/BRAT_INSTALL.md`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`

### Iteration 2026-10-16 06:05 UTC

- Context: Community plugin id `tickticksync` would be overwritten by catalog updates; Abyss fork needs a distinct id for BRAT installs.
- Target: Plugin id `tickticksync-abyss`, BRAT install docs, test vault on new folder path with preserved `data.json`.
- Actions log:
  - Updated `manifest.json` (id, name, version 2.0.15), `package.json`, `versions.json`, dev `vite.config.mts` out path.
  - Added `docs/BRAT_INSTALL.md`; README install pointer.
  - Codebase: no runtime plugin-id strings; vault redo log stays `.tickticksync/journal` (not plugin folder).
  - Thinkpad-tts-test: `community-plugins.json` → `tickticksync-abyss`; moved plugin dir; copied `dist/` to new path.
- Validation: `npm test -- --run` 57 files / 481 passed; `npm run build` OK; `dist/manifest.json` id `tickticksync-abyss`.
- Problems: Branch `abyss-mapping` must be pushed to GitHub before BRAT can pull (`open` until push).
- To Be Done: Push branch; BRAT add repo + branch; disable/remove community `tickticksync` on other vaults.
- References: `CHANGELOG.md`, `docs/BRAT_INSTALL.md`, `manifest.json`, `PO_STATUS.md`

### Iteration 2026-10-16 05:45 UTC

- Context: Thinkpad-tts-test vault showed no TickTickSync settings tab (only Disable/Uninstall on community card).
- Target: Settings tab must register even when `loadSettings` or login fails; load errors must not abort `pluginLoad`.
- Actions log:
  - Root cause: `pluginLoad` returned before `addSettingTab` when `loadSettings` returned false (migration or `loadData` failure).
  - Always call `addSettingTab` after `loadSettings`; continue initialization with a notice on partial load.
  - `loadSettings`: migration errors keep in-memory merge without auto-save; total failure falls back to defaults and sets `settingsReady`.
  - Copied `dist/` to `<pilot-vault>/.obsidian/plugins/tickticksync/`.
- Validation: `npm test -- --run` 57 files / 481 passed; `npm run build` OK.
- Problems: Test vault `manifest.json` still lists `author: thesamim` (fork); community browser may show upstream X-isfor-Adam if BRAT points elsewhere (`open`).
- To Be Done: Reload plugin in Obsidian; open settings via gear on plugin row in Settings → Community plugins.
- References: `CHANGELOG.md`, `src/main.ts`

### Iteration 2026-10-16 05:36 UTC

- Context: Re-enabling TickTickSync in Obsidian wiped GTD preset fields (`syncedLists`, `tagListMappings`, etc.) in test vault `data.json`.
- Target: Enable/disable must only merge missing keys from defaults; never persist in-memory defaults over an existing `data.json`.
- Actions log:
  - Root cause: `updateSettings` always called `settingsStore.set`, which auto-saved; settings tab was registered before `loadSettings`, so `DeviceIdentitySection` could `updateSettings({ devices })` while module settings were still `DEFAULT_SETTINGS` and overwrite disk.
  - `loadSettings` before `addSettingTab`; `settingsReady` gate on `saveSettings`; load uses `mergeSettingsWithDefaults` + `updateSettings(..., { persist: false })` then one save after merge.
  - `settingsLoad` always refreshes `currentPlugin` and re-hydrates the Svelte store without save on re-enable.
  - Added `src/settingsMerge.ts` and `src/test/settingsMerge.test.ts`; `DeviceIdentitySection` uses non-persisting device merge then explicit save.
  - Re-merged `00 Inbox/TTS-data-preset.json` into test-vault `data.json` (kept token, checkPoint, inbox, devices); copied `dist/` to Thinkpad-tts-test.
- Validation: `npm test -- --run` 57 files / 481 passed; `npm run build` OK.
- Problems: Real Obsidian re-enable with settings tab open not re-tested in UI yet (`open`).
- To Be Done: Disable and re-enable plugin with GTD tab open; confirm `data.json` keeps six `syncedLists` and tag mappings.
- References: `CHANGELOG.md`, `src/main.ts`, `src/settings.ts`, `src/settingsMerge.ts`, `src/ui/settings/settingsstore.ts`

### Iteration 2026-10-16 05:30 UTC

- Context: Test vault owner wants login at plugin start (stored username/password), lists in GTD section without a click on Login.
- Target: On load auto-authenticate, then refill list cache and refresh GtdSection; preset applied to test vault `data.json`.
- Actions log:
  - Found: no auto-login existed (`initializePlugin` only said "Please login from settings"); creds were never stored.
  - Added `src/autoLogin.ts` (`ensureSession`): no token + creds -> login; token rejected (`getUserStatus` null) + creds -> re-login; no creds -> old behavior.
  - `main.ts`: `ensureLoggedIn()` at the start of `initializePlugin()`; applies `loginPatch` (GTD settings kept); `bumpProjectsVersion()` after `saveProjectsToCache`.
  - New `src/projectsVersion.ts` store; `GtdSection.svelte` reloads lists on it (+ re-run if a reload was in flight).
  - New optional settings keys `username`, `password` (plaintext in `data.json`); `AccessControlLogin.svelte` prefills and saves them on change; banner text updated.
  - Merged `00 Inbox/TTS-data-preset.json` into test-vault `data.json` (token, checkPoint, inboxID, inboxName, devices kept); backup `/tmp/tts-data.json.bak`.
  - Built and copied `dist/main.js`, `styles.css`, `manifest.json` to Thinkpad-tts-test.
- Validation: `npm test -- --run` 56 files / 478 passed (new `autoLogin.test.ts`); `npm run build` OK; `tsc --noEmit` clean; `cmp dist/main.js` = vault copy.
- Problems: test-vault `data.json` has no `username`/`password` yet, so auto-login only re-logs in once they are added (`open`); Obsidian was running during edit, a running plugin can overwrite `data.json` (`open`, reload plugin).
- To Be Done: Add `username`/`password` (settings or data.json), reload plugin, check lists appear in GTD section; then pilot checklist in `PO_STATUS.md`.
- References: `CHANGELOG.md`, `src/autoLogin.ts`, `src/main.ts`, `src/projectsVersion.ts`, `src/ui/settings/svelte/AccessControlLogin.svelte`, `<pilot-vault>/.obsidian/plugins/tickticksync/data.json`

### Iteration 2026-10-16 05:25 UTC

- Context: GTD table (synced lists, tag→list mapping) empty after every login; preset in `data.json` was gone (`syncedLists`/`tagListMappings` = `[]`).
- Target: Login and settings UI never clear GTD settings; failed list fetch shows an error.
- Actions log:
  - `GtdSection.svelte`: fill inputs from store before the async list fetch; save one field per edit (was: all inputs, empty ones overwrote `tagListMappings`/`syncScopeFolders`/`projectTemplatePath`); no save before mount; reload lists on token change + button; error text on fetch failure.
  - `main.ts` `migrateData`: dropped `saveSettings()` that wrote in-memory DEFAULT_SETTINGS over `data.json` on load.
  - `loginSettings.ts` + `AccessControlLogin.svelte`: login patches only token/inbox/checkpoint.
  - Added `src/test/loginSettings.test.ts`; deployed `dist/main.js`, `styles.css` to Thinkpad-tts-test.
- Validation: `npm test` 471 passed; `npm run build` OK. `data.json` not touched (re-apply preset).
- Problems: root cause of the file wipe was two paths (GtdSection full-field save after failed `onMount`; default-settings save in `migrateData`); real-UI re-check pending (`open`).
- To Be Done: Re-apply GTD preset in `data.json`, restart plugin, login again, confirm table stays filled.
- References: `CHANGELOG.md`, `src/ui/settings/svelte/sections/GtdSection.svelte`, `src/main.ts`, `src/loginSettings.ts`

### Iteration 2026-10-16 06:10 UTC

- Context: GTD MVP code landed; test vault needed deploy and `TTS-*` preset before pilot.
- Target: Build plugin and align test-vault `data.json` with list-file mode (not hub).
- Actions log: `npm run build`; copied `dist/` to test vault; set `syncedLists`, `syncScopeFolders`, `projectTemplatePath`, `TTS-*` tag mappings, `projectsListName`/`projectsListId`; cleared `newTasksFile`; updated `TTS-PILOT.md`, `PO_STATUS.md` checklist.
- Validation: `npm run build` OK.
- Problems: Hub mode and per-list files remain mutually exclusive (`open`).
- To Be Done: Owner runs pilot steps in `PO_STATUS.md` §6.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `1e62ac3c-b7eb-4c25-ac0c-60e7e5cbacb9`

### Iteration 2026-10-16 05:00 UTC

- Context: Owner said "go" on GTD MVP (`GTD_SYNC_RESEARCH.md` §6.3–6.4); branch `abyss-mapping`, not committed.
- Target: No stub files for non-synced lists; `syncedLists` / `syncScopeFolders` / `projectTemplatePath`; source-tag fix; GTD settings UI; safe fork defaults.
- Actions log:
  - Added `src/syncScope.ts` (allow-list match by name/id, rename heal, `SyncProject` migration, folder prefix scope).
  - G1: `ProjectSyncService` and `VaultSyncCoordinator.ensureProjectFilesExist` create entries/stubs only for allow-listed lists (never the scheme Projects list).
  - Pull gate: `VaultSyncCoordinator.matchesFilter` + `syncModule` filter + `ProjectSchemeService` (skips when Projects list not allowed); empty list = nothing + notice.
  - Push scope: `TaskModificationDetector` (new, modify, file scan), `TaskDeletionHandler`, checkbox handler in `main.ts`; tasks folder/projects folder/hub file always in scope.
  - R1/AC-9: `TaskParser.hasTickTickTag` accepts `#obsidian` when `ticktick_id` is present.
  - `projectScheme.renderProjectTemplate` (skips `<%*` blocks, fills title/id/date, forces tags/ticktick_id/Active Zone); used when `projectTemplatePath` is set.
  - New UI section "GTD and projects" (`GtdSection.svelte`); defaults: `fileLinksInTickTick=noLink`, `stopInjectingTickTickTag=true`, interval 0, `syncedLists=[]`.
  - Tests: new `syncScope.test.ts`, `taskParser.sourceTag.test.ts`; extended `ProjectSyncService`, `VaultSyncCoordinator`, `projectScheme` tests.
- Validation: `npm test` → 54 files, 468 tests passed; `npx tsc --noEmit` clean; `npm run build` OK. Not run in Obsidian.
- Problems:
  - Existing installs with `SyncTag` but no `SyncProject` now get `syncedLists=[]` (pull nothing) until lists are ticked (`open`, by design).
  - Hub mode (`newTasksFile`) writes every allowed list into one file; pilot vault has it set (`open`, owner choice).
  - Reverse `projectMappings` still unwired (`open`).
- To Be Done: Install build in test vault, tick `TTS-*` lists, run plan A/B; then decide hub vs per-list files.
- References: `CHANGELOG.md`, `TODO.md`, `src/syncScope.ts`, `src/services/ProjectSyncService.ts`, `src/services/VaultSyncCoordinator.ts`, `src/ui/settings/svelte/sections/GtdSection.svelte`

### Iteration 2026-10-16 05:15 UTC

- Context: GTD research subagent finished; test vault `data.json` had drifted to unlimited sync.
- Target: Re-harden test vault before any manual sync; align Abyss project folder with `10 Projects/`.
- Actions log: Set `SyncTag=tts-test`, scheme on, tasks path `30 Tasks/TickTick`, `tagListMappings` for `type/*`; Abyss `membershipQuery` and Active Zone insertion; updated `PO_STATUS.md` §6.
- Validation: Read back test-vault `data.json` keys; no `npm test` (no code changes).
- Problems: Stub files for all lists still land under `30 Tasks/TickTick/` on sync until G1 fix (`open`).
- To Be Done: Owner confirms `GTD_SYNC_RESEARCH.md` §9; implement MVP items in `TODO.md` GTD section.
- References: `CHANGELOG.md`, `GTD_SYNC_RESEARCH.md`, `PO_STATUS.md`, `<pilot-vault>/.obsidian/plugins/tickticksync/data.json`

### Iteration 2026-10-16 05:35 UTC

- Context: Owner answered GTD research §9; pilot can use isolated TickTick lists.
- Target: Record decisions; create `TTS-*` lists; align test vault hub path.
- Actions log: Updated `PO_STATUS.md` §6 confirmations; MCP `create_project` for seven `TTS-*` lists; `newTasksFile` → `00 Inbox/TickTick-capture.md`; wrote `00 Inbox/TTS-PILOT.md` in test vault.
- Validation: TickTick MCP returned ids for all seven lists.
- Problems: `tagListMappings` still target production list names until soak remapped (`open`).
- To Be Done: Implement G1 + `syncedLists`; remap pilot to `TTS-*`; `projectTemplatePath` for MOC template.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `GTD_SYNC_RESEARCH.md`, `<pilot-vault>/00 Inbox/TTS-PILOT.md`

### Iteration 2026-10-16 04:45 UTC

- Context: Owner wants GTD objects (tasks, projects), no root-level list files, clear settings, configurable folder/tag ↔ list/tag mapping.
- Target: One research report: how the plugin works, how Abyss defines a project, PO acceptance criteria, hypotheses A/B, recommended model.
- Actions log:
  - Read `PO_STATUS.md`, `ABYSS_MAPPING.md`, `PROJECT_STATE.md`, `src/settings.ts`, sync/routing/scheme code, settings UI, test vault templates and Abyss `data.json`.
  - Wrote `GTD_SYNC_RESEARCH.md` (analyst sections, gaps G1–G13, hypotheses A/B, recommendation R, test plans, open questions).
  - Added PO decision section to `PO_STATUS.md`; added next steps to `TODO.md`; refreshed `PROJECT_STATE.md` pointers.
- Validation: `npm test` → 52 files, 437 tests passed. No plugin code or vault files changed.
- Problems:
  - Root stubs come from `ProjectSyncService.checkProjectRename` for every list, regardless of Sync Tag/Project (`open`).
  - `projectMappings` reverse path (`pathForProjectId`) is not wired in pull routing (`open`).
  - Test vault `data.json` has empty `SyncTag`/`SyncProject` and scheme off, unlike `PO_STATUS.md` §2 (`open`, do not Sync now).
  - Obsidian-born project lines with `#obsidian` may lack the `#ticktick` marker needed for detection (unverified, `open`).
- To Be Done: Owner answers §9 questions in `GTD_SYNC_RESEARCH.md`; then stubs fix, `syncedLists`, `syncScopeFolders`, GTD settings UI; soak per §4.3.
- References: `CHANGELOG.md`, `GTD_SYNC_RESEARCH.md`, `PO_STATUS.md`, `TODO.md`, `PROJECT_STATE.md`

### Iteration 2026-10-16 04:10 UTC

- Context: Owner does not want a sync when the plugin is enabled; settings come first.
- Target: Interval stays 0; remove the one-shot sync from plugin load.
- Actions log: Dropped the enable-time `scheduledSynchronization` call; rebuilt and copied into the test vault.
- Validation: `npm run build` OK; test-vault interval is 0.
- Problems: - No changes
- To Be Done: Enable the plugin, set options, then use Sync now.
- References: `CHANGELOG.md`, `src/main.ts`

### Iteration 2026-10-16 04:08 UTC

- Context: Owner wants no repeating sync, and one sync when the plugin is enabled.
- Target: Default interval 0; `pluginLoad` runs one sync if a token is saved.
- Actions log: Default `automaticSynchronizationInterval` set to 0; one-shot sync after `reloadInterval`; test-vault `data.json` interval set to 0; rebuilt and copied into the test vault.
- Validation: `npm run build` OK.
- Problems: - No changes
- To Be Done: Disable and enable TickTickSync in the test vault to run that one sync.
- References: `CHANGELOG.md`, `src/main.ts`, `src/settings.ts`

### Iteration 2026-10-16 03:59 UTC

- Context: Owner asked for missing Projects parents, missing subtasks, and a source tag.
- Target: Every root task in list Projects becomes a project note; children land in Active Zone; source tag `ticktick` or `obsidian`.
- Actions log: `isListRoot` replaces the `project`-tag gate; VaultSyncCoordinator prefers the parent note over a stale list file; notes stamped with source tag; child lines show `#obsidian` or `#ticktick`. Rebuilt and copied `main.js` into the test vault.
- Validation: `vitest run` projectScheme + projectParentKeep → 9 passed; `npm run build` OK.
- Problems: Checklist items inside a TickTick task are still not child tasks (`open`).
- To Be Done: Reload the test vault plugin and Sync Now; confirm Годовые задачи / PKM notes and Active Zone children.
- References: `CHANGELOG.md`, `src/projectScheme.ts`, `src/services/ProjectSchemeService.ts`, `src/services/VaultSyncCoordinator.ts`

### Iteration 2026-10-16 03:02 UTC

- Context: Owner confirmed PO §1 target scheme for projects.
- Target: Record approval; keep next step as Projects-only limited soak.
- Actions log: Updated `PO_STATUS.md` §5 and `PROJECT_STATE.md` Target.
- Validation: Owner message — “1 - yes, target scheme for projects is like that.”
- Problems: - No changes
- To Be Done: Configure test vault for Projects-only sync; try one parent task ↔ one note.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `PROJECT_STATE.md`

### Iteration 2026-10-16 01:55 UTC

- Context: Restore TickTick after sync pollution; deliver PO brief for project-scheme direction.
- Target: Clean TT titles/tags; delete TTS samples; document desired TT↔Obsidian Projects flow for PO.
- Actions log:
  - Cleaned ~120 tasks via TickTick MCP `batch_update_tasks` (strip Obsidian title links, drop `ticktick` tag).
  - Deleted TTS samples A/B via MCP `delete_task`.
  - Hardened test-vault plugin settings (SyncTag `tts-test`, noLink, stopInject tag, 24h interval).
  - Wrote `PO_STATUS.md` for product-owner analysis.
- Validation: MCP `filter_tasks` tag=`ticktick` → empty; probe task title clean; samples deleted.
- Problems: Web-session `batch/task` POST returned 403 earlier (`resolved` via MCP Open API).
- To Be Done: PO review of `PO_STATUS.md`; then limited Projects-only soak.
- References: `CHANGELOG.md`, `PO_STATUS.md`, `PROJECT_STATE.md`

### Iteration 2026-10-16 01:30 UTC

- Context: Parse live test-vault settings and compare Obsidian copy vs TickTick account after first sync.
- Target: Clear inventory of settings effect and cross-side mutation.
- Actions log: Read `data.json`; counted vault `ticktick_id`s; queried TickTick projects/tasks via plugin session.
- Validation: Obsidian ~123 synced ids in 8 files; TickTick ~224 open tasks across lists; 123 TT tasks now have `ticktick` tag + Obsidian title links; samples A/B in Inbox with empty note body.
- Problems:
  - Sync limits still empty → full mirror behavior remains (`open`).
  - TickTick titles/tags polluted by bidirectional link injection (`open` for cleanup).
  - Abyss note lines on A not present in TT `content`/`desc` (`open`).
- To Be Done: Set SyncTag / raise interval; decide cleanup of TT title links + `ticktick` tags; optional re-sync notes.
- References: `CHANGELOG.md`, `<pilot-vault>/.obsidian/plugins/tickticksync/data.json`

### Iteration 2026-10-15 11:12 UTC

- Context: User ran first sync on Thinkpad-tts-test after login.
- Target: Assess limited-sync soak result and real-vault safety.
- Actions log: Inspected `data.json`, `TTS-Test.md`, new root project notes, backup CSV; compared real Thinkpad vault.
- Validation: Local samples A/B got `ticktick_id` + Inbox links; ~123 `ticktick_id` lines across 8 files; real vault has no TTS plugin / no `Inbox.md`.
- Problems:
  - Sync limits wiped: `SyncTag`/`SyncProject` empty, Abyss off, interval 300s → full list pull into test vault (`open` for settings UX).
  - Root notes `Inbox.md`, `Projects.md`, etc. + empty numbered stubs created in test vault only (`mitigated` by copy isolation).
- To Be Done: Re-apply SyncTag `tts-test` + raise interval in UI before next sync; disable plugin or pause sync; decide cleanup of pulled list files in copy.
- References: `CHANGELOG.md`, `<pilot-vault>/00 Inbox/TTS-Test.md`

### Iteration 2026-10-15 11:03 UTC

- Context: Resume Abyss fork soak-test after TickTick web backup; user created Open API token.
- Target: Safe test vault with rebuilt plugin and limited-sync defaults (no full account pull).
- Actions log:
  - Rebuilt `abyss-mapping` (`npm ci` + `npm run build`).
  - Copied vault `<live-vault>` → `<pilot-vault>`.
  - Installed plugin into copy; enabled in community-plugins; registered vault in Obsidian.
  - Wrote limited-sync `data.json` (SyncTag `tts-test`, Abyss on, 24h interval) + `00 Inbox/TTS-Test.md` / `TTS-SETUP.md`.
- Validation: `npm run build` → dist `main.js`/`styles.css` OK; plugin files present under test vault plugins dir.
- Problems:
  - Open API `tp_…` token does not auth this plugin (session login only); token was pasted in chat — revoke recommended (`open`).
- To Be Done:
  - User: revoke/rotate exposed API token.
  - User: open Thinkpad-tts-test → plugin login → tag 2–3 TT tasks `tts-test` → Sync Now.
  - Observe first sync; only then widen Sync Project/Tag.
- References: `CHANGELOG.md`, `TODO.md`, `ABYSS_MAPPING.md`, `<pilot-vault>/00 Inbox/TTS-SETUP.md`
