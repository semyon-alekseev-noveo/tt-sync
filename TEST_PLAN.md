# Test plan

Manual cases for behavior changes. Automated tests do not replace a row here.

`ABYSS_FIRST_CASES.md` is the acceptance catalog (AF-*, the one live gate). This file is the per-PR test plan. A PR that changes behavior adds a section in the same PR: steps, expected result, pilot status. Reviewers and tester agents reject the PR when that section is missing or does not cover the diff. Process: `DEV_FLOW.md`.

Pilot means `<pilot-vault>`, manual **Synchronize**, plugin id `tickticksync-abyss`. Do not use `<live-vault>`. A cloud agent does not mark a row passed. Status stays **not run** until a person or a local agent on that Obsidian records what they saw.

## TECH-START-1 — startup full pull deferred + register scan indexed (#86)

Issue [#86](https://github.com/semyon-alekseev-noveo/tt-sync/issues/86). Startup sync no longer blocks `pluginLoad`: settings/commands/events register first, then `startStartupSync` waits for layout/Obsidian Sync/delay and runs the same full sync. Register phase reads the files table once instead of one IDB get per `.md`. Units: `startupSync.test.ts`, `TickTickService.test.ts` (#86 batch test).

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| TECH-START-1 load | Reload plugin / open vault (automatic sync on, large vault). | Settings gear, commands and events are available before startup sync finishes; startup full sync still runs after delay. | unit **pass**; pilot **not run** |
| TECH-START-1 register | Unit: two markdown files, one already in files table. | Files table read once; only the unseen path is registered. | unit **pass** |
| TECH-START-1 off | Automatic sync off; reload. | No startup sync; loaded notice still shown. | unit **pass**; pilot **not run** |

## AF-PROJECT-AS-TAG — project = marker + tag; stage = list

Decision 2026-12-13 (owner): a project is a **marker task** in the Projects list carrying `project/<slug>`; project tasks are **flat** (no `parentId`), linked by the same tag and living on stage lists. Stage is the **list** (`statusListMappings`); `! ? = ~` do not emit `status/*` tags. `#inbox` is not a tag — Inbox is the default list. Description (`description:` ↔ `desc`) and project status (`status:` → `project-status/<name>`) live on the marker.

This branch covers the **guards** (stage tag suppression, `#inbox` off), the **#357** fix, and the **project marker/tag/flat** model (marker metadata, description 3-way, status tag).

Unit: `syncSmoke.test.ts` (AF-STAGE-LIST-NO-STATUS-TAG, AF-INBOX-NO-TAG), `af357Modtime.test.ts`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| AF-STAGE-LIST-NO-STATUS-TAG | Settings: `abyssTasksFormat` on, `statusListMappings` `! = TTS-nextAction`, `statusMappings` `! = status/next`. Line `- [!] next`. Synchronize. | TickTick list = nextAction; **no** `status/next` tag. | unit **pass**; pilot **pass 2026-12-13** |
| AF-INBOX-NO-TAG | Line `- [ ] capture #inbox`; pull a bare default-list task. | `#inbox` is not pushed; pull does not add `#inbox`. | unit **pass**; pilot **pass 2026-12-13** |
| AF-357-MODTIME | Change only tags via REST; then read `modifiedTime` / next delta. | `modifiedTime` bumps; delta sees the change; no revert. | probe + pilot **pass 2026-12-13** (`docs/pilot/results/PROJECT-AS-TAG/2026-12-13-probes.md`, `2026-12-13-live.md`) |
| AF-PROJ-MARKER / AF-PROJ-TAG-PUSH / AF-PROJ-TAG-PULL / AF-PROJ-FLAT-NO-PARENT / AF-PROJ-DESC / AF-PROJ-STATUS-TAG | See `docs/pilot/PROJECT-AS-TAG-PLAN.md` §3–§5. | Marker + tag; flat children; description/status on marker. | unit **pass**; pilot **pass 2026-12-13** (`2026-12-13-live.md`) |

### AF-PROJ-FLAT-NO-PARENT — flat means indent 0 (live regression)

Live pass 2026-12-13 found a new TT-born task carrying `project/<slug>` written at indent 0, then re-read as a child (`\t- [!] …`) on the next pull. Root cause: `repairProjectNoteTasks` treated the note’s trailing empty line as an indented child on **every** pass (`\t`, then `\t\t`), and `NewFileMap.addTask` appended the flat task after those whitespace-only lines. Abyss/list parsers can read a task line after an indented blank as a child.

Unit: `afProjFlatNoParent.test.ts` (repair idempotence, legacy `\t` does not grow, flat insert before trailing blanks); `persistToFile` flattens any task carrying `project/<slug>`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| AF-PROJ-REPAIR-NO-GHOST | Unit: project note ending with the final newline; run repair twice. | No `\t`-only line is produced; a legacy `\t` line does not multiply. | unit **pass** |
| AF-PROJ-FLAT-INSERT | Unit: note ends with tab-only lines; add a `parentId:''` task. | New line is written at indent 0, before the trailing blanks. | unit **pass** |
| AF-PROJ-FLAT-PULL | Pilot: create a flat task in TickTick with `project/<slug>`; Synchronize twice. | Line appears at indent 0 and stays flat on the next Synchronize. | pilot **pass ×2 2026-12-13** (`2026-12-13-flat-rerun.md`) |

## AF-PROJECT-MIGRATION — one-time move to the flat project/<slug> model

Legacy projects kept their tasks as children of the marker (hidden in the Projects list), stage lived in `status/*` or `gtd/*` tags, and Inbox tasks could carry an `inbox` tag. The one-time command **Migrate projects to tags (one-time)** plans the changes, shows a dry run, writes a JSON backup to `.tickticksync/backups/`, then applies them and sets `projectAsTagMigrationVersion: 1`. Re-running is safe: already-migrated tasks produce no plan entries.

Unit: `projectAsTagMigration.test.ts`; the planner is pure, apply is a thin loop over the plan.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| AF-PROJ-MIGRATE-CHILD | Unit: task with `parentId` = a project marker; note line symbol `!`. | Plan: detach, add `project/<slug>`, move to the list mapped for `!`; marker untouched. | unit **pass** |
| AF-PROJ-MIGRATE-STAGE | Unit: root task with `status/next` (and flattened `status-next`), `gtd/next`. | Tag removed; task moves to the mapped list; configured `status/in-progress` stays. | unit **pass** |
| AF-PROJ-MIGRATE-INBOX | Unit: task with `inbox` tag. | Tag removed; list unchanged. | unit **pass** |
| AF-PROJ-MIGRATE-IDEMPOTENT | Unit: rerun the planner on migrated tasks. | Empty plan. | unit **pass** |
| AF-PROJ-NO-FLAT-DUPLICATE | Unit: line inside a project note already has `#project/p`. | Pushed tags contain `project/p`, not `project-p`; no duplicate. | unit **pass** |
| AF-PROJ-NO-NOTE-MIRROR | Unit + pilot: flat project task whose note is its project note. | No `note/<slug>` mirror in TickTick; a stale mirror on the vault line is removed on the next push. | unit **pass**; pilot **pass 2026-12-13** |
| AF-PROJ-MOVE-TASK | Unit: line moved into a project note, `[!]` symbol, no stage tag. | `project/<slug>` added, `parentId` empty, list = mapped nextAction (not the file default). | unit **pass** |
| AF-STAGE-LIST-ROOT | Unit: root line `[!]` with no project. | List = mapped nextAction; no `status/next` tag. | unit **pass** |
| AF-PROJECT-MIGRATION-LIVE | Pilot: legacy child + root `status/waiting` + `inbox`; run the command, confirm, Synchronize; run the command again. | Child flat with `project/<slug>` on the stage list; root on waitingFor with no tags; backup exists; second run finds nothing. | pilot **pass 2026-12-13** (`2026-12-13-migration-live.md`) |

## AF-PROJECT-QUERY — project membership comes from Abyss `membershipQuery`

Decision 2026-12-11 (owner): a project is whatever Abyss says it is. TTS stops using a separate folder+tag rule when Abyss data exists, and no longer follows `project:` frontmatter links (option a — the owner does not use them). Project status stays unsynced (TT has no project status).

- `src/projectQuery.ts` — parser/evaluator for `and/or/not`, parentheses, `#tag` (+ children), `key=value`, `folder/`, glob.
- `src/abyssPluginData.ts` — reads `.obsidian/plugins/abyss-tasks/data.json` (`projects.membershipQuery`, `projects.createFolder`, `inbox`).
- `ProjectSchemeService` — hydrates the query in `ensurePushContext`/`run`; `isProjectPath` = query, else folder + `system/project`; `resolveForFile` no longer follows `project:`. Created/adopted notes: `creationFolder()` uses a single path prefix from the query; `ensureNoteMatchesQuery()` adds required tags/frontmatter and warns when the query has `or`/`not`/glob.

Unit: `projectQuery.test.ts`, `projectSchemeQuery.test.ts`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| AF-PROJECT-QUERY | Unit: query grammar matrix (tag/child, key=value, prefix, glob, and/or/not, parentheses, broken input). | Matches Abyss semantics; broken query → `undefined` (fallback). | unit **pass** (red → green) |
| AF-PROJECT-QUERY-WIRING | Unit: Abyss query `#myproj`; note outside `10 Projects/` with that tag and `ticktick_id`. | `resolveForFile` returns the parent. A folder+`system/project` note rejected by the query is **not** a project. | unit **pass** |
| AF-PROJECT-NO-LINK | Unit: ordinary note with `project: [[Kitchen]]` and `ticktick_id`. | `resolveForFile` is `undefined` (option a). | unit **pass** |
| AF-PROJECT-CREATE-MATCH | Unit: `projectQueryRequirements` + source assert on the creation path. | A created/adopted project note is checked against the query; required tags/frontmatter are added; a single query prefix becomes the folder; `or`/`not`/glob → warning, not a silent miss. | unit **pass** |
| AF-PROJECT-QUERY-LIVE | Pilot: with the Abyss query active, resolve a project note and synchronize a child. | Project parent link still resolves; no `project:` routing; no duplicate parents. | pilot **pass 2026-12-13** (query `#system/project and "10 Projects/"`; fixture marker + flat child in `2026-12-13-migration-live.md`) |

## AF-5 B — `tagMappings` (tag↔tag) pilot run (2.0.102)

Formalizes the tag-mapping scenario from `docs/pilot/TAG-MAPPING-AND-FMT-OFF.md` §5. `tagMappings` is a transport rename and is independent of `abyssTasksFormat`; this run covers push, pull and the stage guard.

Setup: `abyssTasksFormat: true`, status→list map set, `tagMappings: [{ obsidian: "area/work", ticktick: "work" }]`. Fixture: `TAGMAP-1 #area/work`, `TAGMAP-2 #gtd/next #area/work`.

Evidence: `docs/pilot/results/TAG-MAPPING/2026-12-11-af5b.md`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| AF-TAG-MAP-PUSH | Create the fixture → Synchronize; read TickTick tags. | `work`, not `area/work` / `area-work`; vault keeps `#area/work`. | **pass** 2026-12-11 |
| AF-TAG-MAP-PULL | Set TT tags to `office` (unmapped) **with a title change** → Synchronize. | Vault `#office` replaces `#area/work`; next sync keeps `office`. | **pass** 2026-12-11 |
| AF-TAG-MAP-STAGE-GUARD | `#gtd/next` + `[ ]` with status→list SoT. | Stage tag stripped, never pushed; list stays Inbox. | **pass** 2026-12-11 |
| AF-TAG-MAP-PULL (tag-only API edit) | Change only tags via REST, no other field → Synchronize. | Not covered by the mapping; the remote edit is lost → **#357**. | **fail / filed** |

## BUG-COMMENT-TT-ONLY-WRITE-SKIP — TT-only comment dropped before the vault write (#348 follow-up)

AF-6 failed live on 2.0.100; #349 fixed the probe, but the 2.0.101 pilot re-run still lost the comment. `write-trace.jsonl` showed `reason: "behindComments"`, so the GET ran — the write dropped it.

Root cause: `canSkipAbyssCommentNetwork` returned `true` for “empty vault + no maps” regardless of a known positive `remoteCommentCount`, so `preparePersistNetwork` skipped the GET and `_apiComments` never reached `convertTaskToLine`.

Fix: the empty-vault skip fires only when the count is `0` or unknown. Unknown still skips (TP-IDLE-ZERO quiet sweep); a known positive count means TT-only comments and must be fetched.

Unit: `bugCommentTtOnlyWriteSkip.test.ts` + tightened cases in `abyssCommentSync.test.ts`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| BUG-COMMENT-TT-ONLY-WRITE-SKIP predicate | Unit: `canSkipAbyssCommentNetwork([], [], n)`. | `1` / `3` → false; `0` / `undefined` → true. | unit **pass** (red → green) |
| BUG-COMMENT-TT-ONLY-WRITE-SKIP wiring | Source assert on `fileOperation.ts`. | Predicate still gates `preparePersistNetwork`; idle skip still `continue`s. | unit **pass** |
| BUG-COMMENT-TT-ONLY-WRITE-SKIP live | Pilot: title edit + one TT comment → **one** Synchronize; control: title only. | A/B: title and comment line on the first run; C: no comment line. | **pass ×2 + control** 2026-12-11 (`2026-12-11-af6-reproof.md`) |
| BUG-COMMENT-TT-ONLY-WRITE-SKIP live-vault | Same fixture on `<live-vault>` with 2.0.102. | Same as pilot. | **not run** |

## UX-MODAL-COPY — deletion modals say what the buttons do (AF-4 follow-up)

Live finding (Step 8, AF-4, 2.0.100): the modal appeared and behaved correctly, but the copy was unclear — internal codenames in the lead, “Apply once” without a count, a Russian fragment inside English, and a timeout Notice that always said 15 s even when the timer was longer (`deletionPromptTimeoutMs` up to 180 s).

Fix: `massDeleteGuard.ts` owns plain copy (`Sync discrepancies — confirm deletions`, `Don’t delete anything`, `Rebind vault lines (TickTick unchanged)`, `Delete in TickTick`), `deletionCountLabel(n)`, and `guardReasonText()`. `TaskDeletionModal` leads with the count, hides `Reason:` under “Technical details”, initializes `result = false`, and uses `deletionPromptSeconds()` in the footer and Notice. `MassDeleteGuardModal` shows a human reason and no longer marks Rebind as CTA. The Settings deletion glossary uses the same labels.

Unit: `src/test/uxModalCopy.test.ts`; existing copy asserts updated in `archSyncIntentIdentity`, `uxSyncOneFlow`, `uxSyncConfirmRebind`, `massDeleteGuard`, `idChain233Honesty`, `uxSetPhase1.settingsCopy`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-MODAL-COPY lead | Unit: `SYNC_DISCREPANCY_MODAL_LEAD` + `CONFIRM_LEAD`. | Says “Nothing has been deleted yet”; no `PullStripVault` / `PushDeleteTT` / `DetachMarker` / “identity work” / “wipe candidates”. | unit **pass** (red → green) |
| UX-MODAL-COPY count | Unit: `deletionCountLabel(1)` / `(3)`. | `Delete 1 task in TickTick` / `Delete 3 tasks in TickTick`; skip says “Don’t delete”. | unit **pass** |
| UX-MODAL-COPY timeout | Unit: `deletionPromptSeconds(500)`. | Equals `Math.round(deletionPromptTimeoutMs(500)/1000)` (180), not the 15 s floor; modal source no longer divides `PROMPT_TIMEOUT_MS` directly. | unit **pass** |
| UX-MODAL-COPY wiring | Source assert on `TaskDeletionModal.ts` / `MassDeleteGuardModal.ts`. | Count label used; `result = false`; guard reason rendered via `guardReasonText`. | unit **pass** |
| UX-MODAL-COPY live | Pilot: delete a synced line → Synchronize → modal. | Lead reads as plain language; buttons `Don’t delete anything` / `Rebind vault lines (TickTick unchanged)` / `Delete 1 task in TickTick`; footer shows real seconds. | **not run** |

## UX-SET-STATUS-OFF-RO — status → list table read-only while the flag is OFF (R3, #332)

Issue [#332](https://github.com/semyon-alekseev-noveo/tt-sync/issues/332), R3 of `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md` (accepted 2026-11-22). Previously the status → list editor lived only inside `{#if abyssTasksFormat}`, so turning the flag OFF hid it. R3: keep it **visible but read-only** when the flag is OFF and the Abyss config is present, with an «inactive» badge; rows become editable again when the flag is back on.

Fix: `statusListTableInactive` / `statusListTableVisible` in `settingsUxVisibility.ts` reuse `fmtOffWarnPredicate` (single source with R1, no drift). `NotesSettings.svelte` moves the table outside the format-only block; the textarea binds `readonly` / `aria-disabled` while inactive and the label switches to «(inactive)». No sync behavior change.

Unit: `src/test/uxSetStatusOffRo.test.ts` (predicate matrix, R1-agreement, visibility, source asserts).

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-SET-STATUS-OFF-RO predicate | Unit: flag OFF/ON × scheme × map × scope. | Inactive only when OFF + all three config parts; matches `fmtOffWarnPredicate`. | unit **pass** (red → green) |
| UX-SET-STATUS-OFF-RO visible | Unit: `statusListTableVisible`. | True when ON; true when OFF+config; false when OFF without config. | unit **pass** |
| UX-SET-STATUS-OFF-RO wiring | Source assert on `NotesSettings.svelte`. | Table outside the format-only block; `readonly={statusListInactive}`, `aria-disabled`, inactive label/banner present. | unit **pass** |
| UX-SET-STATUS-OFF-RO live | Pilot with the flag OFF: open Settings → Notes; flip the format flag ON. | While OFF: table visible, read-only, «inactive» badge. After ON: editable, no badge. | **pass** 2026-12-06 (owner glance, 2.0.100): visible, «(inactive)», read-only; editable after ON |

## BUG-NOTE-BODY-ACCUMULATE — Abyss `- >` body must be replaced, not appended, on relink (#334)

Issue [#334](https://github.com/semyon-alekseev-noveo/tt-sync/issues/334). Real shape: task `6ae42373d07c7a23f9eed4e5` in `00 Inbox/abyss-active.md` held **5 copies** of the `# Context / # Plan / Result Review` body (98 lines) plus the legacy classic-format block (`noteDelimiter` + two-space prefix, with whitespace-only blank lines), while TickTick had one clean copy with an unchanged etag. Two defects:

1. `abyssRegionEnd` stopped at the first whitespace-only line (`'  '`), so only the first `- >` copy was in the region; the classic block and every later copy stayed orphaned and untouched.
2. `classifyChildren` used `Math.min(indent)` (2, from the classic block), so the real `- >` lines at indent 4 were classified `keep` and could never be collapsed.

Fix (this PR): the region continues through whitespace-only lines indented deeper than the task; `classifyChildren` accepts the generated block's base indent; `mergeAbyssBlock` classifies against that base and drops the duplicated classic-dialect lines (delimiter + body copies) at a shallower indent. Genuine local description edits are still kept.

Unit: `src/test/bugNoteBodyAccumulate.test.ts` (region span, classification beside the classic block, replace-not-append, idempotency, local-edit keep).

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| BUG-NOTE-BODY-ACCUMULATE region | Unit: task line + one Abyss copy + classic block (blank lines `'  '`) + two more Abyss copies + sibling task; `abyssRegionEnd`. | Region ends at the sibling task, not at the classic block's first blank line. | unit **pass** (red → green) |
| BUG-NOTE-BODY-ACCUMULATE replace | Unit: `mergeAbyssBlock` with the TickTick body above. | Exactly one `- >` copy; classic delimiter and raw two-space body gone; nested `- [ ]` and `---` kept once; a second merge is unchanged. | unit **pass** |
| BUG-NOTE-BODY-ACCUMULATE local edit | Unit: add a local `- >` line absent from TickTick before the region; merge with base. | Local line kept; no duplicate resurrection. | unit **pass** |
| BUG-NOTE-BODY-ACCUMULATE live | Pilot: force a full pull (checkpoint 0) → **Synchronize**, twice, on the affected note. | `- >` copies = 1 after each run; classic block gone; TickTick body unchanged; no task ids lost. | **pass ×2 + control** 2026-12-05 (`55-note-body-accumulate-prove.md`): stale build grew 4→5, fixed build 5→1, second pull stayed 1 |

## BUG-TT-TAGFILTER-INBOX — task from a TT tag-filtered view lands in the note (#299)

Issue [#299](https://github.com/semyon-alekseev-noveo/tt-sync/issues/299). Case `BUG-TT-TAGFILTER-INBOX`. Live-read verdict 2026-11-12: task `test-task-10-34` (`6aee9c60ec5e9b3831175146`) created in the tag-filtered view of note `don-253` → **scenario A confirmed** (TT kept the filter tag `note/don-253` on the new task; `parentId` null; project inbox).

**2.0.97 was inert.** Live prove on the pilot vault: a TT task tagged `note/don-253` landed in `00 Inbox/abyss-active.md` and `DON-253.md` was never written. Two defects:

1. `FileMetadataService.getFilepathForNoteTag` compared the tag slug (`don-253`) against a `db.files` basename that still carried `.md` (`don-253.md`) → always `undefined`.
2. The routing was only wired into the orphan-Add **modal** (`checkDatabase.ts`); a normal pull places new inbox tasks via `VaultSyncCoordinator.determineTargetFile` → `fileForNewTickTickTask`, which went straight to the capture file.

Fix (this PR): both sides of the lookup go through `slugForContextTag`; `fileForNewTickTickTask` takes a resolved `contextNoteFile` ahead of the capture/list file and `determineTargetFile` resolves it from the task's `note/` · `proj/` tag.

Unit: `src/test/bugTagfilterInbox.test.ts` (real lookup with `.md` paths + capture-file precedence), `src/test/vaultImportEligibility.test.ts` (`contextTagSlug`, `resolveOrphanAddFilepath` precedence). Wiring: `src/contextTags.ts`, `src/repositories/FileMetadataService.ts`, `src/syncScope.ts` (`fileForNewTickTickTask`), `src/services/VaultSyncCoordinator.ts` (`determineTargetFile`), `src/services/checkDatabase.ts` (modal path, unchanged).

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| BUG-TT-TAGFILTER-INBOX lookup | Unit: `getFilepathForNoteTag('note/don-253')` with `db.files` holding `30 Tasks/301 Noveo_tasks/DON-253.md`; plus `proj/work-x` → `10 Projects/Work X.md`, parked/partial/non-context → `undefined`. | Resolves the note path; no prefix/partial matches. | unit **pass** (red → green) |
| BUG-TT-TAGFILTER-INBOX precedence | Unit: `fileForNewTickTickTask` with/without `contextNoteFile`. | Context note wins over the inbox capture; blank path ignored; no context → capture unchanged. | unit **pass** |
| BUG-TT-TAGFILTER-INBOX live (2.0.97) | Pilot vault on 2.0.97: TT task tagged `note/don-253` in Inbox → **Synchronize**. | Line in `DON-253.md`. | **fail** 2026-11-13 — line went to `abyss-active.md` (journal `tt->obs line create`, file `00 Inbox/abyss-active.md`) |
| BUG-TT-TAGFILTER-INBOX live (2.0.98 build) | Same, twice, on the 2.0.98 pilot build. | Line in `DON-253.md`; `abyss-active.md` untouched. | **pass ×2** 2026-11-13 (`PROVE-299-C` → `DON-253.md:98`, `PROVE-299-D` → `DON-253.md:99`; `abyss-active.md` stayed 76 160 B) |

Regression: `resolveOrphanAddFilepath` precedence (filepath → parentNote → contextNoteFile → projectMappedFile → newTasksFile → default project file → abyss capture → abyss-active) unchanged for all other callers; tasks with no context tag still use the capture file.

## UX-SET-TASKS-FOLDER-COPY — GTD «Tasks folder» help on the Abyss path (#202)

Issue [#202](https://github.com/semyon-alekseev-noveo/tt-sync/issues/202). Case `UX-SET-TASKS-FOLDER-COPY`. Unit: `src/test/uxSetTasksFolderCopy.test.ts`. Copy only — no sync change.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-SET-TASKS-FOLDER-COPY abyss | Pilot config (project scheme + Abyss format + non-empty push scope). Settings → GTD and projects → **Tasks folder**. | Help says no per-list files are created and that the folder is always inside the push scope. No «Folder for list files», no «Move Existing Files». | owner glance **pass** 2026-11-22 (pilot, 2.0.99 — Abyss copy rendered) |
| UX-SET-TASKS-FOLDER-COPY classic | Turn Abyss format off (or clear push scope). Reopen the same setting. | Classic copy returns («Folder for list files … Move Existing Files in Defaults»). | **not run** (needs flag OFF — unit covers the predicate) |
| UX-SET-TASKS-FOLDER-COPY save | Edit the folder value, blur. | Value saves as before; no new validation or placeholder change. | **not run** (30s if owner is in Settings) |

## UX-SET-PROJECT-LAYERS — project identity vs filter tags vs GTD stage (#243)

Issue [#243](https://github.com/semyon-alekseev-noveo/tt-sync/issues/243). Case `UX-SET-PROJECT-LAYERS`. Unit: `src/test/uxSetProjectLayers.test.ts`. Copy/visibility only — no sync change. Doc: `docs/PROJECT-LAYERS.md`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-SET-PROJECT-LAYERS copy | Settings → Notes (Abyss format on): read source filter tags; Settings → GTD and projects: read Project scheme, GTD stage heading, and Notes → Project mapping. | Source filter tags are labeled as filter annotations, not project identity; Project scheme names `projectTaskTags` vs `proj/<slug>`; GTD stage has its own separated heading; project mapping says it is the default list for notes without the scheme. | unit **pass**; pilot **not run** |

## GTD-ARRAY-KEYS — `statusListMappings` survives the GTD wipe-guard (#213)

Issue [#213](https://github.com/semyon-alekseev-noveo/tt-sync/issues/213). Case `GTD-ARRAY-KEYS`. Unit: `src/test/settingsPreserveGtd.test.ts`. Guard: `src/settingsMerge.ts` (`GTD_ARRAY_KEYS`, `preserveGtdFromDisk`, `wouldWipeGtdFromDisk`, `buildPersistedSettings`).

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| GTD-ARRAY-KEYS login race | Configure **Status → list** (`!` → TTS-nextAction). Reload the plugin and let a login / early save run before settings finish loading. Reopen Settings. | Mapping still listed; `data.json` still has the entry; no `Blocked saveSettings` error. | **soak pass 2026-11-22** — ~10 plugin reloads + two full data.json restore cycles on the pilot 2.0.99, all four arrays byte-identical to the pre-experiment backup (hash-compared). **Not** a contrived early-save race — labeled honestly. |
| GTD-ARRAY-KEYS defaults | data.json has `statusListMappings`; memory still holds `DEFAULT_SETTINGS` (empty). Save settings. | Persisted `data.json` keeps the disk mapping, not the empty default. | **soak pass 2026-11-22** — same observation (reload ⇒ `loadSettings` from disk; no array ever came back shorter across the #306/#54 experiments); controlled race remains unit-only |
| GTD-ARRAY-KEYS regression | Same as above for `syncedLists`, `tagListMappings`, `syncScopeFolders`. | All four arrays behave the same; no new warning for a matching in-memory copy. | unit **pass** |

Note: an **explicit clear** of the table while `data.json` still has rows is restored by the same guard — identical to `tagListMappings`. Changing that is out of scope for #213.

## BUG-SYNC-OFF-REACTIVE-CREATE — Sync off must not create/update TT (#296)

Issue [#295](https://github.com/semyon-alekseev-noveo/tt-sync/issues/295). Residual after `UX-SET-SYNC-MASTER-OFF` (#287/#288). Unit: `src/test/bugSyncOffReactiveCreate.test.ts`. Evidence: `docs/pilot/results/UX-OBS-TT-SOAK/52-sync-off-reactive-create.md`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| BUG-SYNC-OFF-REACTIVE-CREATE off | Master **off** (`syncEnabled: false`). On DON-253 (or throwaway): edit/add in-scope checkbox / tags; leave line; wait ≥5s. Do **not** run Synchronize. | No TT create; no `Task … updated: tags`; no `#status/…` conflict toast from push. Journal has no new `edit-` create/update. | tip@`76cf71c` **pass ×2** on fully initialized runtime (unmarked line + marked tag edit) + reload-from-fixed silence. Initial hot-swap **fail** from stale pre-fix handler retained (`52-…`); use full vault reload for that upgrade proof. |
| BUG-SYNC-OFF-REACTIVE-CREATE manual | Master still **off**. Maintenance **Synchronize**. | Sync still runs (create/update allowed under `syncRunning`). | unit covers `mayPush…(syncRunning)`; optional live **not run** this session |
| UX-SET-SYNC-MASTER-OFF (regression) | Toggle Sync off/on as in #288. | Off silences reactive; Synchronize stays. | prior **owner pass** (`49-…`) |

## UX-SET-SYNC-MASTER-OFF — Sync off kill switch

Issue [#287](https://github.com/semyon-alekseev-noveo/tt-sync/issues/287). Case `UX-SET-SYNC-MASTER-OFF`. Unit: `src/test/uxSetSyncMasterOff.test.ts`. Pilot stub: `docs/pilot/results/UX-OBS-TT-SOAK/49-ux-set-sync-master-off.md`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-SET-SYNC-MASTER-OFF off | Sync Control → Automatic sync → uncheck **Enable automatic and reactive sync**. Edit an identified task in an open in-scope note; wait ≥5s. Reload/disable-enable plugin. | No «Updating open note…»; no startup full sync; scheduled timer does not fire even if interval ≥20. | **owner pass** (`49-…`); residual create → #295 |
| UX-SET-SYNC-MASTER-OFF manual | With master still **off**, run Maintenance **Synchronize** (or Synchronize command). | Sync completes (vault↔TT as usual). | **owner pass** (`49-…`) |
| UX-SET-SYNC-MASTER-OFF on | Re-check **Enable automatic and reactive sync**. Edit open note; wait ≥5s (or reload with interval ≥20). | Open-note / scheduled / startup paths work again. | owner overall OK; re-enable not separately logged |
| UX-SET-INTERVAL-ZERO (regression) | Master **on**, interval = 0. | Progress-on-scheduled grey; open-note/startup still allowed (interval alone ≠ Sync off). | unit **pass**; pilot **not run** |

## UX-NOTICE — Modal / create vs re-attach copy + orphan clarity

Review: `docs/pilot/results/UX-OBS-TT-SOAK/36-modal-notice-copy-review.md`. Units: `uxNoticeReattach.test.ts`, `vaultImportEligibility.test.ts`.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-NOTICE-REATTACH | Tip install. Strip `%%[ticktick_id::…]%%` from one existing line (same title). Sync or settle line so push runs. | Toast **Reattached existing TickTick task…** with old ID — not «created». | **not run** |
| UX-NOTICE-REATTACH create | New checkbox title never seen in TT. | Toast **New TickTick task created…** with new ID. | **not run** |
| UX-NOTICE-ORPHAN-CLEAR | Check sync cache → orphan modal. | Iter 2 copy: no matching id; paths = Add targets; Leave alone. | owner OK «вроде лучше» |
| UX-ORPHAN-SKIP-DONE | Check sync cache after completed recurring (e.g. Румяна). | Completed / closed occurrences **not** listed as orphans. | **not run** |
| BUG-SYNC-SKIP-COMPLETED-IMPORT | Synchronize with completed TT-only tasks (no vault id). | No new vault lines for status≠0 / recurrence instances. | **not run** |
| UX-ORPHAN-SYNCED-LISTS | Synced lists: HappyBirthdays (or any) **unticked**. Check sync cache. | That list’s tasks do **not** appear in orphan modal. | **not run** |
| BUG-CHECK-CACHE-CHECKPOINT | Note `checkPoint` in data.json. Check sync cache twice (Leave alone both times). | Same orphan set (or empty); `checkPoint` unchanged by Check. | **not run** |
| BUG-ORPHAN-ADD-STICKY | Check → Add to vault for orphans. Check again. | Same ids not re-listed; lines appear under capture/abyss-active (or mapped project note). | **not run** |
| BUG-ORPHAN-STALE-REMATCH | After Rematch: vault lines have new ids; Check lists old titles (e.g. Подумать над… / Румяна). Run Check again (no Add). | Modal empty or without those titles; no duplicate lines; completed (Румяна) not listed. | **not run** |
| BUG-ORPHAN-NO-SETTINGS-CYCLE | `npm run check:cycles` after orphan eligibility module changes. | No new cycle via `vaultImportEligibility` ↔ `settings`. | unit **pass** (2.0.96) |
| UX-SYNC-ONE-FLOW | Tip. Read Maintenance Synchronize vs Check help. Manual Synchronize when a large mismatch holds. | Sync help = day-to-day; Check = rare. Modal title **Sync discrepancies**; primary safe = Don’t delete / Rebind on **held and Confirm**. Toast-only (scheduled) says run Synchronize. Editor line delete does not Confirm (`BUG-OPENNOTE-DELETE-CONFIRM`). | **not run** |
| BUG-OPENNOTE-DELETE-CONFIRM | Tip after this PR. Open in-scope note; delete one marked Active Zone line (Backspace/Delete). Wait for optional «Updating open note…» toast. | No Sync discrepancies / PushDeleteTT Confirm. TT tasks unchanged. Deletion Confirm only after manual Synchronize. | unit **pass**; live **pass ×2** (`42-…`, 2026-11-17, 2.0.98) |
| UX-SYNC-CONFIRM-REBIND | Tip. Under-threshold PushDeleteTT Confirm with vault lines that still have id+filePath (or Check residual Confirm). | Sync discrepancies shows **Rebind**; choosing it rebinds markers and does **not** delete TickTick. No id/filePath → no Rebind. Same-title live sibling → Link displace (`BUG-CONFIRM-REBIND-DUP`). | unit **pass**; live **not run** |
| BUG-CONFIRM-REBIND-DUP | Tip after this PR. Confirm PushDeleteTT «missing marker» where note already has same-title lines with other live markers → choose **Rebind**. | Markers **Link-displaced** (one line per title); no InsertLine twins; displaced ids Link-tombstoned; TT tasks not deleted. Held Rematch still does not steal for true multi-task same-title. | unit **pass**; live **pass ×2** (`41-…`, 2026-11-17, 2.0.98) |
| BUG-TT-DUP-CREATE-ON-STRIP-SYNC | Tip after this PR. On `PKM - journaling.md` (or throwaway): strip `ticktick_id` from one line while another same-title live marker remains **or** leave multi Dexie orphans for the title; Synchronize. Also: brand-new unique title checkbox. | No new TT id for same-title peer cases — **Reattached** (unique orphan) or **Skipped creating…** Notice (incl. inbox-inferred parent vs project orphans). Unique new title still **created**. Prove ×2 different fixtures. | unit **pass**; live **pass** ×2 `44-…` (after parent-bypass fix; tip@`8528baa` first prove fail) |
| BUG-TT-CREATE-PATH-BYPASS | Tip after this PR. (A) Project note without frontmatter `ticktick_id` while exactly one open same-title Projects-list parent exists → Synchronize. (B) Same with ≥2 same-title open parents. (C) Confirm strip→`checkFileForNewTasks` still skip/reattach (no new path). | (A) frontmatter reattached to existing parent id — **no** new TT parent. (B) no createParent; Notice skipped. (C) same as BUG-TT-DUP-CREATE-ON-STRIP-SYNC. | unit **pass**; pilot **not run** |
| BUG-LISTROOT-NOTE-PROMOTE | Tip after #285 (`358690e` / 2.0.96). Clean Projects roots with `note/<slug>` + no `project`; Synchronize. Also smoke `obsidian`-only PKM. | Note-context roots do **not** get new `#system/project` notes. PKM kept. No Deduplicate UI / no mass wipe. | unit **pass**; live **pass** ×2 (`47-…`) |
| BUG-GHOST-MARKER-AFTER-RESET | Tip after #293 (`a1946a6` / 2.0.96). Synchronize (or Reset→Sync) on notes with vault markers whose TT ids 404 (DON-253-style). Prove ×2 different fixtures. | Ghost markers detach (`%%tt-detached%%`, text kept); live ids kept; no invent TT; no Apply once. | unit **pass**; live **pass** ×2 (`51-…`) |
| BUG-CREATE-MATCH-UNDEF | Tip after #293. Strip marker on in-scope open line (title may include backticks); settled create. | At most one of: create Notice **or** Failed Notice — not both. If create succeeds, marker write completes without `.match` toast. | unit **pass**; live **pass ×2** (`53-…`, 2026-11-17, 2.0.98) |
| ARCH-SYNC-INTENT-IDENTITY | Unit: types (#256) + tombstones (#257) + Detach (#258) + Sync discrepancies UI (#259) + Check enumerator (#260) in `archSyncIntentIdentity.test.ts`. Live prove ×2 — #261. Confirm Rebind gap → `UX-SYNC-CONFIRM-REBIND`. | Link ≻ … ≻ PushDeleteTT; Check = same `enumerateSyncPlannedDeletions`; empty Dexie / checkPoint 0 fail-closed residual; Confirm offers Rebind when rematchable. | unit **pass** (#256–#260 + confirm-rebind); live **pass** ×2 (`39-…`); Confirm Rebind live **not run** |
| ARCH-SYNC-CONFLICT-CATALOG | Read `UX-OBS-TT-SOAK/43-conflict-resolution-tt-dedupe.md` conflict table + locked **1A/2A/3A** (historical). | Catalog documents Don’t delete / Rebind / Apply once / DetachMarker; Deduplicate fourth peer was proposed then **won't-fix**. | docs **cancelled** with #276; pilot **not run** |
| UX-SYNC-TT-DEDUPE | **Cancelled.** No Deduplicate UI after prevention tip + orphan cleanup. Spec `43-…` historical. | N/A — case closed won't-fix ([#276](https://github.com/semyon-alekseev-noveo/tt-sync/issues/276)). | **won't-fix / cancelled** |
| UX-SYNC-TT-DEDUPE-NO-KEEPER | **Cancelled** with `UX-SYNC-TT-DEDUPE`. | N/A. | **won't-fix / cancelled** |
| UX-NOTICE-MODAL-COPY | Maintenance → Check sync cache (or open Orphan / Clean up cache if offered). | Orphan Leave alone / Add may duplicate / Delete; cleanup = local sync cache. | **not run** |

## UX-SET — Settings UX redesign (epic #189 / Phase 1 #191 / Phase 2 #192 / Phase 3 #193 / Phase 4 #194)

Phase 1: **copy / layout**. Phase 2 (#192): **visibility / merge** when Abyss/GTD mode is active. Phase 3 (#193): **names / safer defaults / warnings**. Phase 4 (#194): **cold-start strip & polish** (no sync logic change). Glossary/plan: `docs/pilot/results/UX-OBS-TT-SOAK/27-settings-ux-redesign-plan.md`. Catalog: `ABYSS_FIRST_CASES.md` `UX-SET-*`. Units: `uxSetPhase1.settingsCopy.test.ts`, `uxSetPhase2.settingsVisibility.test.ts`, `uxSetPhase3.settingsNames.test.ts`, `uxSetPhase4.settingsColdStart.test.ts`. Pilot stays **not run** until Settings UI is installed and exercised on the pilot vault.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-SET-GLOSSARY | Maintenance: ~4-row **Deletion glossary** (Sync discrepancies / Don’t delete / Rebind / Purge soft-deleted / Reset) + Guard chips. Also **Check sync cache** orphan help. | ≤30s; no Dexie / no «Purge trash (DB)» / no Skip-only held jargon. | **not run** (checklist `32` rewritten) |
| UX-SET-SYNCTAG-EMPTY | Sync Control → GTD: clear **Pull filter tag**. Read badge `pull ALL` / tooltip. | Empty = pull **all** allow-listed lists; not “filter safely off.” | **not run** |
| BUG-SYNC-TAG-CLEAR | Clear Pull filter tag; wait 1s; reload plugin / reopen Settings. | Field stays empty; data.json `SyncTag` is `""`; no bounce to old value. | **not run** |
| UX-SET-MANAGE-DELETED | Maintenance: **Purge soft-deleted cache rows** — when soft-delete appears; local sync cache; ≠ held/TT wipe. | Clear when/what; no Dexie in UI. | **not run** (see checklist `32` A4) |
| UX-SET-RESET-ONE | Maintenance → **Danger zone** only. Tasks/Notes have no Reset. | One **Reset local sync cache**; vault + TickTick intact. | **not run** (checklist `32` A5) |
| UX-SET-SYNCED-LISTS-LAYOUT | GTD Synced lists full-width; **Remove from allow-list** on stale/unknown. | Layout usable; stale removable. | **not run** (checklist `32` B2) |
| UX-SET-TAB-OWNERSHIP | Maintenance vs Sync Control tab intros; Full vault under Sync Control as rule. | Roles clear. | **not run** (checklist `32` A1/B1/B10) |
| UX-SET-DEFAULTS-MODE | Defaults: Abyss ON/OFF blurb; Default Project (fallback list). | Dual-mode text present. | **not run** (checklist `32` B4) |
| UX-SET-SYNCED-LISTS-HELP | Read Synced lists help under GTD. | Allow-list; empty → nothing pulled; new TT list ≠ synced until ticked. | **not run** |
| UX-SET-MAINT-SYNC-PRIMARY | Open Maintenance. | **Synchronize** is the sole primary (`mod-cta`); Check / Backup / Purge secondary. | **not run** |
| UX-SET-HIDE-DEFAULTS | Abyss/GTD path on (UX-STUB-1: `projectSchemeEnabled` + `abyssTasksFormat` + non-empty `syncScopeFolders`). Open Sync Control → Defaults. | Default folder location hidden; note points to GTD **Tasks folder** (same key). | unit **pass**; pilot **not run** |
| UX-SET-EXTRA-FILTERS | Non-empty `syncedLists`. Open Sync Control. | Extra filters / Limit sync section omitted (not a competing allow-list). | unit **pass**; pilot **not run** |
| UX-SET-STATUS-VS-STAGE | Non-empty `statusListMappings`. Open GTD. | **GTD tag → list mapping (inactive)** banner (no «stage» jargon); Status → list remains SoT. | unit **pass**; pilot **not run** (checklist `32` B6) |
| UX-SET-SYNC-NOTES | Notes: find **Sync task descriptions** (was Sync Notes). Compare to Sync TickTick Notebook. | Label ≠ Notebook; help mentions NOTE-BODY / descriptions. | unit **pass**; pilot **not run** |
| UX-SET-NOTEBOOK-WARN | Enable Sync TickTick Notebook; set Notebook folder to `00 Inbox` (or Inbox/capture). | Warning: Notebook ≠ Inbox/capture; prefer dedicated folder. No forced rewrite of existing path. | unit **pass**; pilot **not run** |
| UX-SET-BKUP-DEFAULT | New install / DEFAULT: backup folder. Existing vault with `/`: open Maintenance → Backup folder. | Default `TickTickSync/backups`; warn when value is vault root `/`. | unit **pass**; pilot **not run** |
| UX-SET-LEAN-WARN | GTD → Project note template = `60 templates/MOC.md`. | Lean/MOC warn (soak P0 / 1/2/3); empty or lean path has no warn. No MOC engine. | unit **pass**; pilot **not run** |
| UX-SET-COLD-START | Open Sync Control. Read cold-start strip. | Projects note + `#system/project` + Active Zone + Synchronize; new TT list must be ticked. | unit **pass**; pilot **not run** |
| UX-SET-DEVICE-PRUNE | Sync Control → Device Identity → Known devices. | Clear labels; **Remove** prunes non-current only. | unit **pass**; pilot **not run** |
| UX-SET-INTERVAL-ZERO | Set automatic sync interval = 0. | Progress-on-scheduled grey/disabled + hint. Interval help still notes open-note/startup unless master off. | unit **pass**; pilot **not run** |
| UX-SET-SYNC-MASTER-OFF | Sync Control → Automatic sync: uncheck **Enable automatic and reactive sync**. Edit open note; reload plugin; leave interval > 0 if set. Then run Maintenance **Synchronize**. | No open-note toast / no startup sync / no scheduled runs while off. Synchronize still completes. Re-enable restores reactive paths. | unit **pass**; pilot **owner pass** (`UX-OBS-TT-SOAK/49-…`; #288) |
| UX-SET-PW-CONFIRM | Access Control → enter/change Regular Login password. | Explicit plaintext confirm before store; cancel does not save. | unit **pass**; pilot **not run** |

Regression (still **not run** here): `UX-RESET-1`, `BUG-RESET-CACHE-DELETE`, `EMPTY-SIDE-GUARD` / held modal Skip path (`26`), `DEL-1` / `DEL-3`, `AF-1` empty `syncedLists`.

## UX-RESET-1 — Reset local sync database (this PR)

Settings → **Maintenance** → Danger zone → **Reset local sync database** (Phase 1 #191 moved Reset here; not Tasks/Notes). Pilot only. Do not use DevTools IndexedDB delete for the restore sequence.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-RESET-1 | Note a vault note with `%%[ticktick_id:: …]%%`. Confirm settings `checkPoint` ≠ 0 and sync has run before. Click **Reset local sync database** → confirm. | Notice that local DB cleared; vault note file still present; `checkPoint` is `0`. No TickTick task deleted by the button itself. | **not run** |
| UX-RESET-1 restore seq | (1) Reset local sync database. (2) Restore TickTick from backup (owner). (3) **Synchronize**. | Clean full pull; vault markers re-link; empty-Dexie guard holds invented deletes; no need for DevTools IndexedDB wipe. | **not run** |
| BUG-RESET-TASKS-PARTIAL | After reset, inspect that Dexie is empty of tasks/maps (unit) / next sync does not keep pre-reset stale task rows. | Not checkPoint-only; tables cleared. | unit **pass**; pilot **not run** |
| BUG-RESET-CACHE-DELETE | After Reset + Synchronize, vault note still has `%%[ticktick_id:: …]%%` for a pre-wipe / out-of-scope id that is not in Dexie and 404s on TT. | No Confirm Deletion modal for «task not found in local cache»; line stays. If a modal still appears → **Cancel** only. | unit **pass**; tip #187 **installed** (`25-reset-cache-delete-prove.md`); Reset-path pilot prove **blocked** (owner must click Reset, then Sync ×2) |

Unit: `src/test/uxReset1.clearLocalSyncDatabase.test.ts`, `src/test/bugResetCacheDelete.test.ts`.

## UX-STATUS-MAP — Abyss checkbox → TickTick list

Settings: `abyssTasksFormat` + non-empty `statusListMappings` (pilot: space/!/?/=/~// → TTS-* lists). `#gtd/*` must not drive list placement.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-STATUS-MAP-1 | In-scope `- [!] …` Synchronize | TT list TTS-nextAction; line stays | **pass** (`16-status-map-prove.md`; tip #182) |
| UX-STATUS-MAP-2 | In-scope `- [/] …` Synchronize | TT list TTS-WIP | **pass** (`16-status-map-prove.md`; tip #182) |
| UX-STATUS-MAP-3 | `- [ ] … #gtd/next` Synchronize | stays TTS-Inbox; `#gtd/next` stripped | **not run** |
| UX-STATUS-MAP-4 | `- [x]` / `- [-]` | complete / cancel; list unchanged | **not run** |
| UX-STATUS-MAP-PULL | Move task to TTS-waitingFor in TT; Synchronize | vault checkbox `[?]`; no new `#gtd/*` | **not run** |
| AF-5 legacy | Empty `statusListMappings` + `#gtd/next` | still nextAction (regression) | **not run** (unit covers tag path) |

Unit: `src/test/statusListMapping.test.ts` (named by case IDs).

## UX-ABYSS-STATUS-SRC — read statuses from Abyss Tasks (#185)

Analyst stubs only. **Not DoR** until the owner confirms (a) overlay vs derived lists, (b) fallback, (c) project status → TickTick entity. Spec: `docs/pilot/UX-ABYSS-STATUS-SRC.md`. No plugin behavior in this PR. Pilot **not run**. `<pilot-vault>` only.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| UX-ABYSS-STATUS-SRC-TASK | Abyss symbol `!` (open) + TTS overlay to TTS-nextAction. Synchronize `- [!] …`. | Vault line stays `[!]`. TT list TTS-nextAction. | **not run** |
| UX-ABYSS-STATUS-SRC-UNMAPPED | Open Abyss symbol with no overlay. Synchronize. | Same TT list. No new list. Notice. | **not run** |
| UX-ABYSS-STATUS-SRC-STALE | Overlay symbol removed in Abyss. Sync existing line, then a new line. | Existing line not rewritten. New line not placed by the stale row. | **not run** |
| UX-ABYSS-STATUS-SRC-TERM | `- [x]` / `- [-]` (Abyss types done / cancelled). | Complete / cancel. List unchanged. | **not run** |
| UX-ABYSS-STATUS-SRC-PULL | Move task to TTS-waitingFor. Synchronize. | Vault `[?]` if that symbol is still in Abyss. No `#gtd/*`. | **not run** |
| UX-ABYSS-STATUS-SRC-OFF | Format off. AF-5 `#gtd/next`. | Tag path. No Abyss read required. Sync succeeds. | **not run** |
| UX-ABYSS-STATUS-SRC-MISS | Format on, Abyss `data.json` missing, overlay set. | Notice. Sync completes. Overlay list (else tags). | **not run** |
| UX-ABYSS-STATUS-SRC-PROJ-OPEN | Project `status: wip`. Synchronize. | Parent open on projects list. AZ checkbox uses task path. | **not run** |
| UX-ABYSS-STATUS-SRC-PROJ-DONE | Project `status: done`. Synchronize. | Parent completed on projects list. | **not run** |
| UX-ABYSS-STATUS-SRC-PROJ-UNKNOWN | `status: 🟢 In Progress` not in Abyss. Quiet sync. | Frontmatter unchanged. Parent stays open. | **not run** |
| UX-ABYSS-STATUS-SRC-PROJ-WRITE | Create note from TT parent; complete; reopen. | `status` uses Abyss default name and `done`, not emoji. | **not run** |
| UX-ABYSS-STATUS-SRC-PROJ-MIG | `projects.statusMigration` set. | No guessed status string. Current done-detection only. | **not run** |
| UX-ABYSS-STATUS-SRC-UI | Toggle Abyss Tasks format. Read settings copy. | On: statuses from Abyss, list table is overlay. Off: no Abyss-source claim. | **not run** |

Regression after implementation (still **not run** here): UX-STATUS-MAP-* when Abyss symbols match the overlay; AF-5 when format is off or the map is empty; AF-2 / AF-3 / AF-4 parent stays on the projects list.

## PR #1 — fail-closed sync, open-note push, comments

Branch `abyss-mapping` (PR #1 merged). Release build under test: **2.0.48** (tag on `tt-sync`). Manual rows below stay **not run** until executed on `<pilot-vault>` with that build installed.

Preconditions unless a case says otherwise: logged in, `syncNotes` and `abyssTasksFormat` on, `syncAbyssCommentsViaApi` on, the note is inside `syncScopeFolders`, sync is manual.

### TP1-DEBOUNCE — open note pushes 5 seconds after the last keystroke

1. Open an in-scope note. Edit the title of a line that already has `ticktick_id`. Keep the caret in that note.
2. Wait 4 seconds. Do not run Synchronize.
3. Wait until 5 seconds after the last keystroke.

Expected: nothing is pushed at 4 seconds. After 5 seconds of quiet the edited task updates in TickTick. Another keystroke before 5 seconds restarts the wait. One pause produces one push, not one push per keystroke.

### TP1-ID-ONLY — the debounced push ignores lines with no TickTick id

1. In the same open note, add a new checkbox with a real title and no `ticktick_id`. Leave the caret in the note.
2. On another line, change a task that already has `ticktick_id`.
3. Wait 5 seconds without leaving the note and without Synchronize.

Expected: the existing task updates in TickTick. The new checkbox is not created in TickTick and is not deleted from the note. It gains an id only later (TP1-NEW-ON-LEAVE or TP1-NEW-ON-SYNC).

### TP1-CARET-UNFINISHED — an open `%%` on the caret line is not pushed

1. On a task line that already has `ticktick_id`, start an Obsidian comment and stop with an odd number of `%` (type `%%` once, or a bare `%`). Leave the caret on that line.
2. Wait 5 seconds.
3. On a different line in the same note, change another task that already has an id. Wait 5 seconds with the caret still on the unfinished line.

Expected: the unfinished line is not sent to TickTick (no half-typed title, no new task from `%`). The other identified line does update. A finished line under the caret is not skipped: if the caret sits on a complete task with an id, that task is included in the debounced push.

### TP1-DURING-SYNC — no debounced push while a sync is running

1. Start **Synchronize** (or reload so startup sync is running).
2. While it is running, edit an identified task in the open note and let 5 seconds pass before sync finishes.

Expected: that pause does not push. The notice for the in-flight sync is the only sync notice. After sync ends, a new edit plus another 5 seconds of quiet does push. The pause that elapsed during sync does not fire a late push by itself.

### TP1-SWITCH-FILE — leaving the note before 5 seconds

1. Edit an identified task and switch to another note before 5 seconds.

Expected: the debounced push for the note you left does not run. This does not cancel the older paths: moving the caret off a new checkbox still creates it (TP1-NEW-ON-LEAVE), and saving a note that is no longer active can still create new tasks through the existing file-modify handler.

### TP1-NEW-ON-LEAVE — a new checkbox is created when the caret leaves the line

1. On a new line type `- [ ] pilot debounce task` with a finished title. Do not add `ticktick_id`.
2. Stay on that line for more than 5 seconds.

Expected: TickTick does not gain the task yet.
3. Move the caret to another line.

Expected: the task is created and the line receives `ticktick_id`. **Synchronize** on a note that contains a finished new checkbox also creates it (TP1-NEW-ON-SYNC).

### TP1-NEW-ON-SYNC — Synchronize still creates a finished new checkbox

1. Add a finished checkbox with no id. Do not leave the line and do not wait for a create.
2. Run **Synchronize**.

Expected: the task is created and the line receives `ticktick_id`. An unfinished line (`- [ ] %%` or a blank title) is still not created.

### TP1-CHILD-COMMENT — a child comment line pushes the parent

1. Under a synced task, edit only a child comment bullet (`- 2026-10-19 20:00: hello`). Do not change the parent title.
2. Leave that child line, or wait 5 seconds in the note.

Expected: TickTick’s Comments panel shows the new text on that same task. The parent title is unchanged. The description stays in the task body.

### TP1-CHILD-DESC — a child description line pushes the parent

1. Edit only the `- >` description under a synced task.
2. Leave that line, or wait 5 seconds.

Expected: TickTick task content/description updates. The line is not created as a separate task and does not appear as a comment.

### TP1-SIBLING-COMMENTS — neighbouring comment bullets stay separate

1. Under one synced task write two comment bullets:
   `- alpha`
   `- beta`
2. Synchronize.

Expected: TickTick shows two comments, `alpha` and `beta`. It does not show one comment whose text is both lines joined. A continuation line (deeper indent, no bullet) stays part of the comment above it.

### TP1-PULL-FAIL — a failed pull is visible and does not skip ahead

1. Note the plugin `checkPoint` (settings data; do not copy `data.json` into git). Turn off the network or use a bad session.
2. Change a task in TickTick that this vault already has.
3. Run **Synchronize**.

Expected: a notice starting with `Sync failed:` and the error text. The notice is not `Sync completed.`. The vault line does not change. `checkPoint` is unchanged. Auto-cleanup does not run for this manual sync (a tombstone you can still recover stays recoverable).
4. Restore the network and Synchronize again.

Expected: notice `Sync completed.` The TickTick change from step 2 arrives. A checkpoint that had moved ahead would have dropped that change.

Scheduled sync uses the same failure notice and also skips auto-cleanup. Startup is different: after a failed startup sync you still get `Sync failed: …`, the checkpoint stays, and auto-cleanup **does** run once because load always calls it after startup sync. Do not treat that startup cleanup as a failure of this case.

### TP1-LOAD-NOTICE — load notice follows the backup setting

1. Set skip-backup off. Reload Obsidian after a successful login.
2. Set skip-backup on. Reload again.

Expected: step 1 notice is `TickTickSync loaded successfully. TickTick data has been backed up.` Step 2 notice is `TickTickSync loaded successfully. Skipping backup.` A failed startup sync adds a second notice `Sync failed: …` and does not replace the load sentence.

### TP1-STALE-COMMENT — TickTick-only comments are detected by text, not by order

1. Give a synced task two comments that already match the vault bullets, in either order. Synchronize twice.

Expected: the second sync does not rewrite the comment lines and does not add a duplicate.
2. Add a comment only in the TickTick Comments panel. Synchronize.

Expected: a new comment bullet appears under the same task. The comparison is the comment text (trimmed, case-insensitive, inner whitespace collapsed). A vault bullet whose text is not the TickTick title is treated as different. After the first pull, a second Synchronize must not change those lines. If a time stamp in the bullet makes every later sync rewrite the note, record **fail** and paste the before/after bullets.

### TP1-COMMENT-MAP — deleting a task drops its comment map

1. Sync a task that has a comment, so TickTick has that comment.
2. Delete the line, Synchronize, confirm the deletion dialog.
3. Synchronize again.

Expected: the TickTick task is gone after the confirm. The second sync does not recreate that comment on another task and does not end with `Sync failed:`. The same cleanup applies when TickTick deletes the task and the pull marks it deleted. A new task does not reuse the deleted task’s comment ids.

### TP1-QUIET-TITLE — a TickTick title change with no `modifiedTime` bump still arrives

1. Rename a synced task in TickTick in a way that does not bump `modifiedTime` (edit the title and save if the app leaves the timestamp unchanged). If you cannot produce that, mark this row **not run** and say so.
2. Synchronize.

Expected: the vault line shows the new title. The plugin reads the task from TickTick once when the cached copy still matches the line. It does not need a second read of the same task in the vault-write loop.

### Regression — behavior that already worked and must keep working

Pilot status for each: **not run**.

| ID | Steps | Expected |
|----|--------|----------|
| TP1-R-SYNC-OK | With the network up, **Synchronize**. | Notice is `Sync completed.` A real task edit in the vault is on TickTick afterwards. |
| TP1-R-CHECKPOINT | After TP1-R-SYNC-OK, compare `checkPoint` with the value from before that sync. | It may advance. A later TickTick edit still arrives on the next successful sync (the success path did not freeze the checkpoint). |
| TP1-R-TITLE | Change only the title of a synced line. Move the caret off the line. | TickTick title updates. The line stays in the same note. |
| TP1-R-DESC-FIELD | Set a `- >` description and a comment on the same task. Synchronize. | Description is the task body. The comment is in Comments, not inside that body. |
| TP1-R-HASH-COMMENT | Change only a comment, then Synchronize again without editing the parent title. | The comment still reaches TickTick (the 2.0.47 case where an unchanged parent hash dropped the comment). |
| TP1-R-KEYSTROKE | Type several characters in an open synced line and stop before 5 seconds, then keep typing. | TickTick does not update on each keystroke. `vault` modify still ignores the file you are typing in. |
| TP1-R-UNFINISHED-LEAVE | Type `- [ ] %%` and move the caret off the line. | No TickTick task is created. |
| TP1-R-CHECKBOX | Toggle a synced checkbox. | The TickTick task completes or reopens. |
| TP1-R-DEL | Delete one synced line, Synchronize, confirm. On a second line, delete, Synchronize, cancel. | Confirm removes the TickTick task. Cancel leaves it. One dialog for the confirm, not a silent success. |
| TP1-R-SCOPE | Edit a checkbox in a note outside `syncScopeFolders`. Leave the line and Synchronize. | TickTick is unchanged. |
| TP1-R-SUBTASK | A checkbox with its own `ticktick_id` under a parent, and a checklist item with a 24-character item id. Synchronize. | The subtask stays its own task. The checklist item stays an item. Neither is turned into a comment. |

## Results

Release **2.0.48** (`8f4c524`, tag pushed 2026-10-20). Pilot plugin on `Thinkpad-tts-test` updated from `dist/` (manifest **2.0.48**). BRAT frozen version set to **2.0.48**. GitHub Actions **Release Obsidian plugin** publishes the zip when the tag workflow finishes.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AUTO-GATE | pass (CI) | `npx vitest run` on **2.0.48** → 569 passed. |
| TP1-DEBOUNCE | pass | Sam: rename with id in `manual-test`, ~5s → TT title updated (no ribbon). |
| TP1-ID-ONLY | pass | New line without id not pushed on debounce; titled line updated quickly. Id for new line: **Synchronize** or leave line (not debounce-only). |
| TP1-CARET-UNFINISHED | pass | Broken `%%` line not sent; needed one **Synchronize** before id on another new line. |
| TP1-DURING-SYNC | not run | Same. |
| TP1-SWITCH-FILE | not run | Same. |
| TP1-NEW-ON-LEAVE | partial | Task created on leave with id; watch blank `- [ ]` line at EOF — may create empty TT task. |
| TP1-NEW-ON-SYNC | pass | `00 Inbox/tp1-cli-smoke.md`: two new lines → **Synchronize** (`tickticksync-abyss:tts-sync`); ids `6ad6d78f…`, `6ad6d915…`. Journal `2026-10-20.jsonl`. |
| TP1-CHILD-COMMENT | fail | **2.0.51** pilot: `gate-comment-249` `6ad6f43a…` — child line `gate-251-retest-b` stripped on sync; MCP `get_comment` empty. |
| TP1-CHILD-DESC | pass | `- > tp1-desc-2048` → TickTick `content` = `tp1-desc-2048` (task `6ad6d78f…`, MCP). |
| TP1-SIBLING-COMMENTS | not run | Blocked on comment API push. |
| TP1-PULL-FAIL | not run | Network/session toggle not automated this session. |
| TP1-LOAD-NOTICE | not run | Needs two Obsidian reloads + notice read. |
| TP1-STALE-COMMENT | not run | |
| TP1-COMMENT-MAP | not run | Needs deletion confirm modal. |
| TP1-QUIET-TITLE | not run | #102: cannot force TT title change without `modifiedTime` bump via MCP. |
| TP1-R-SYNC-OK | pass | CLI sync + journal `commit` lines; pilot vault updated. |
| TP1-R-CHECKPOINT | pass | `checkPoint` unchanged on no-delta sync (`1792465263108`); advances on pull when TT changes. |
| TP1-R-TITLE | pass (UI) | Sam: title change in editor behaves like debounce path. CLI disk-only rename still fails (journal `mvg3m29s`). |
| TP1-R-DESC-FIELD | partial | Desc in `content` pass; comment in Comments panel fail (same as TP1-CHILD-COMMENT). |
| TP1-R-HASH-COMMENT | not run | |
| TP1-R-KEYSTROKE | not run | Editor-only. |
| TP1-R-UNFINISHED-LEAVE | not run | Editor-only. |
| TP1-R-CHECKBOX | not run | UI checkbox. |
| TP1-R-DEL | not run | Confirm/cancel modals. |
| TP1-R-SCOPE | not run | |
| TP1-R-SUBTASK | not run | |

Pilot run **2026-10-20** (Obsidian CLI + `command id=tickticksync-abyss:tts-sync`, journal wait). Note: `plugin.syncRunning` stayed `true` in eval after a forced clear; use journal commits, not `syncRunning`, to detect completion.

## PR — sync perf index and file cache

Branch merged in **2.0.50**. Pilot vault **Thinkpad-tts-test**, plugin **2.0.50** (owner install). Automated run 2026-10-20 via Obsidian CLI + hook on `syncActivity.endFull` (see Results).

What this PR must not change: which TickTick calls a sync makes, and which file wins for an id. `vaultLineBehindTask` still calls `getTaskById` and `getTaskComments` on the same conditions as before. The id scan is still the first markdown file in vault order whose text contains the id (`String.includes`), including text inside a fence. Empty ids are ignored.

Preconditions unless a case says otherwise: logged in, `syncNotes` and `abyssTasksFormat` on, `syncAbyssCommentsViaApi` on, the note is inside `syncScopeFolders`, sync is manual, log level is info (the default).

### TP-PERF-LOG — one structured summary per full sync

1. Run **Synchronize** on the pilot vault.
2. Open the plugin log (info or debug).

Expected: one new line that starts with `[perf]` and then one JSON object. The object has `trigger` `manual`, `phaseMs` for the phases that ran (`prepare`, `projects`, `register`, `push`, `pull`, `vaultReconcile`, `subtasks`, `syncFiles`; `journal` inside pull when the journal wrote; `comments` inside vault reconcile when comments were fetched; `backup` when a backup ran), and `counts`: `httpByEndpoint` (with `getTaskById` and `getTaskComments` when those HTTP calls happened), `commentsByPhase` (per innermost `timePhase` — [#87](https://github.com/semyon-alekseev-noveo/tt-sync/issues/87)), `http429`, `filesRead`, `filesScanned`, `tasksChecked`, `vaultWrites`. A second Synchronize writes a second line.

### TP-PERF-UI — the finished sync notice shows a short count line

1. Run **Synchronize** so the progress notice is visible.
2. Read the notice before it hides.

Expected: the finished notice still says the sync completed or failed, and its detail line is `api N · probe N · read N · write N`. If TickTick returned HTTP 429, the line also ends with `· 429 N`.

### TP-PERF-SAME — a quiet sync still probes and does not rewrite the line

1. Pick a synced line whose title, status, and body already match TickTick.
2. Do not edit the note. Run **Synchronize**.
3. Compare the line and the TickTick task with what they were before the sync.

Expected: the line text is unchanged. The `[perf]` counts include one `getTaskById` probe for that quiet task, and a comments fetch when the line still matches (`probe` at least 1). A task whose title already differs, and a deleted task, are not probed. This is the same probe as on PR #1.

### TP-PERF-ACTIVE — the open-note push still pushes and logs its own summary

1. Open an in-scope note. Edit a line that already has `ticktick_id`. Wait 5 seconds of quiet (TP1-DEBOUNCE).
2. Read the plugin log.

Expected: TickTick shows the edit, same as on PR #1. One `[perf]` line has `"trigger":"active-file"` and an `activeFile` phase. It is a separate line from a full Synchronize summary.

### Regressions

| ID | Steps | Expected |
|----|--------|----------|
| TP-PERF-R-PROBE | Quiet title match, as in TP1-QUIET-TITLE. | Still one `getTaskById` for that task. Comments are still fetched when the line matches. |
| TP-PERF-R-FENCE | The same `ticktick_id` appears only inside a fenced code block in an earlier file, and as a real task in a later file. Synchronize. | The id is still treated as present in the earlier file. The later task is not treated as missing from the vault. |
| TP-PERF-R-DUP | The same `ticktick_id` is in two notes. Synchronize. | The first markdown file in vault order is the one associated with that id, same as before. |
| TP-PERF-R-MOVE | Move a synced task line from note A to note B (cut and paste), then Synchronize. | The task is found in B. The sync does not keep using A's old text. |
| TP-PERF-R-SYNC-OK | With the network up, **Synchronize**. Then compare `checkPoint` with the value from before that sync. | Notice is `Sync completed.` A real task edit in the vault is on TickTick afterwards. The checkpoint may advance. A later TickTick edit still arrives on the next successful sync. |

## Results

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-PERF-LOG | partial | CLI hook on `console.info` did not persist across `obsidian` invocations; no `[perf]` JSON file captured. **Manual:** DevTools → filter `[perf]` on one **Synchronize** — expect one JSON line with `trigger:"manual"`, `phaseMs`, `counts`. |
| TP-PERF-UI | pass | After **Synchronize** (hooks in same Obsidian session): notice detail `api 254 · probe 126 · read 735 · write 0` (quiet-ish run); second run same session `api 721 · probe 716 · read 737 · write 1`. Matches `formatSyncPerfShort`. |
| TP-PERF-SAME | **pass** (**2.0.85** #102) | `6ad5c3c3…` line md5 unchanged on quiet sync. Probe≥1 expectation from older tip superseded by idle-zero (quiet byId **0**). Evidence: `POST-PERF-REGRESSION/102-post-perf-regression.md`. |
| TP-PERF-ACTIVE | **pass** (**2.0.85** #102) | Open-note edit `post102-active-135332` → TT title via debounce; journal `obs→tt`. |
| TP-PERF-R-PROBE | not run (#102) | Conflicts with tip idle-zero; left not run. |
| TP-PERF-R-FENCE | not run | No dedicated fence fixture. |
| TP-PERF-R-DUP | not run | No duplicate-id fixture. |
| TP-PERF-R-MOVE | not run | |
| TP-PERF-R-SYNC-OK | **pass** (**2.0.85** #102) | `checkPoint` `1792757115273` → `1792761799724`. |

Pilot **2026-10-20** (agent, **2.0.50**): Obsidian CLI `tts-sync`; avoid polling with repeated `obsidian eval` during sync (reload drops hooks). CI: `syncPerf.test.ts`, `vaultIdScan.equivalence.test.ts`, `syncFileCache.test.ts`, `vaultIdScan.bench.test.ts` — pass on `abyss-mapping`.

## PR — BUG-COMMENT-NO-PUSH and delta docs

Branch targets `abyss-mapping`. Build from this branch (not necessarily a GitHub release tag until owner publishes).

Preconditions: same as TP1-CHILD-COMMENT (`syncAbyssCommentsViaApi` on, in-scope note with `ticktick_id`).

### TP-BUG-COMMENT-NO-PUSH — child comment reaches TickTick Comments after Synchronize

1. On a synced task, add a child comment bullet (title unchanged). Save the note.
2. Run **Synchronize** once (no need to edit the title line).

Expected: the text appears in the TickTick **Comments** panel, not only in task `content`. Matches **NOTE-L3b** / `ABYSS_FIRST_CASES.md` **BUG-COMMENT-NO-PUSH**.

Automated: `bugCommentNoPush.test.ts`, `synchronizationInner.integration.test.ts` (`BUG-COMMENT-NO-PUSH pushes comments when vault mtime is below TickTick checkpoint`). `getUpdatedTasks.deltaAdd.test.ts` covers delta `add` merge only (no pilot).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-BUG-COMMENT-NO-PUSH | **pass** (**2.0.89** ×2); also **2.0.85**; prior fail **2.0.51** | **2.0.89** #65: `note-l3b-289-125855` / `note-l3b-289b-125921` → TT Comments (`NOTE-L3B-RECHECK/65-note-l3b-2.0.89.md`). **2.0.85** #102: `post102-nopush-123356`. Older fail: **2.0.51**. |

## Release 2.0.52 — vault comments survive a line rewrite

Tag **2.0.52** (`b974d85`) shipped on `abyss-mapping` without this section. The build keeps a vault comment that is not inside a synced `Comments:` block when the task line is rewritten, and `persistToFile` pushes those comments to the Comments API before the write. It does not remove a comment that was deleted in TickTick; that case is **TP-COMMENT-TT-DELETE** in the hotfix section below.

Preconditions: `syncAbyssCommentsViaApi` on, in-scope note, task already has `ticktick_id`. Install **2.0.52** (or a later build that still contains this keep-and-push behavior).

### TP-252-KEEP-ON-REWRITE — a title change in TickTick leaves the vault comment in place

1. On a synced task, add a child comment bullet. Run **Synchronize** once.
2. Change only the task title in TickTick. Run **Synchronize** again.

Expected: the comment bullet is still under the task. The title matches TickTick.

### TP-252-PUSH-BEFORE-REWRITE — the same bullet reaches TickTick Comments

Same steps as **TP-BUG-COMMENT-NO-PUSH** / **NOTE-L3b**, on a **2.0.52** build: child comment, title unchanged, one **Synchronize**.

Expected: the text is in the TickTick Comments panel, and the bullet is still in the note.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-252-KEEP-ON-REWRITE | not run | |
| TP-252-PUSH-BEFORE-REWRITE | **superseded pass** on later tip | Same behavior as **TP-BUG-COMMENT-NO-PUSH**; re-proved on **2.0.89** (#65). Historical **2.0.52**-tagged row was never run. |

## Delta API pilot (`docs/TICKTICK_DELTA_API.md` §3.5)

Run **before** replacing `modifiedTime` echo suppression with `etag` or dropping per-task `getTaskById` on idle sync. Needs a logged-in session (MCP or local `batch/check` capture). Record raw `update[]` fields (`modifiedTime`, `etag`, `commentCount`) in the Results table.

### TP-DELTA-MCP-RENAME — API rename in delta

1. Note `checkPoint` from meta or last successful sync.
2. Rename a pilot task via TickTick MCP or Open API (not the mobile/desktop app).
3. `GET batch/check/{checkPoint}` (or one **Synchronize** and log delta size).

Expected: task appears in `update[]`. Note whether `modifiedTime` and `etag` changed vs before.

### TP-DELTA-APP-RENAME — in-app rename in delta

Same as above, but rename in the TickTick app.

Expected: `modifiedTime` and `etag` typically change; task in `update[]`.

### TP-DELTA-COMMENT — comment added in TickTick app

1. Add a comment in the TickTick UI on a synced pilot task.
2. Inspect delta for that task id.

Expected: document whether the task is in `update[]` and whether `etag`, `modifiedTime`, or `commentCount` changed (**open** until pilot runs).

### TP-DELTA-CLOSE-DELETE — complete and trash

Complete one task and delete another. Inspect `update[]` / `delete[]`.

Expected: closed task may appear as `update` with `status` 2 or -1; deleted id in `delete[]` (**verify** on pilot).

### Delta pilot — Results

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-DELTA-MCP-RENAME | **pass** (**2.0.85** #84) | In `update[]`; `etag` changed; **`modifiedTime` unchanged**. Evidence: `PERF-DELTA/84-tp-delta-pilot.md`. |
| TP-DELTA-APP-RENAME | not run | No TickTick app UI this session. |
| TP-DELTA-COMMENT | **pass (MCP)**; app UI not run | MCP comment → `update[]`; bumps `commentCount` (0→1), `etag`, `modifiedTime`. App UI still unverified. |
| TP-DELTA-CLOSE-DELETE | **pass** (**2.0.85** #84) | Complete → `update[]` `status` 2; delete → `delete[]` as `{taskId,projectId}`. |

## TP-IDLE-ZERO — quiet sync does not probe each task

Implemented from `docs/TICKTICK_DELTA_API.md` §3.2 before the §3.5 pilot, on the document's default: echo by `etag`, vault compare against Dexie, comments fetched only when `commentCount` differs from the vault thread count (or count is unknown with vault threads, or stamp twins).

**#62 slice 1:** removed the `vaultThreads > 0` always-probe branch in `vaultLineBehindTask`. Matched `commentCount` + clean keys → no reconcile GET.

**#62 slice 2 ([#82](https://github.com/semyon-alekseev-noveo/tt-sync/issues/82) / **2.0.82**):** (1) pull echo-skip **backfills** missing Dexie `commentCount` from delta; (2) `syncAbyssCommentsToTickTick` idle-fast skip when count matches + maps cover; (3) `preparePersistNetwork` skips `getTaskComments` on the same predicate. Case ID: `TP-IDLE-ZERO-SWEEP`.

**#62 slice 3 ([#83](https://github.com/semyon-alekseev-noveo/tt-sync/issues/83) / **2.0.83**):** stop double comment-sweep on quiet/manual sync. Case ID: `TP-IDLE-MANUAL-SCOPE`.

**#62 slice 4 (this PR / [#94](https://github.com/semyon-alekseev-noveo/tt-sync/issues/94)):** skip Comments GET when vault has no Abyss threads and Dexie has no maps; full-file checks defer per-line comment sync to `sweepAbyssCommentsInFile`. Case ID: `TP-IDLE-EMPTY-SWEEP`.

1. Install a build that contains slice 2–4. Prefer notes whose Dexie `commentCount` is populated (after one full sync or backfill) and matches vault threads with covering maps. Do not edit the vault. Run **Synchronize** twice.
2. Read the `[perf]` line.

Expected (unit): matched idle + empty-thread tasks → no `getTaskComments` from sync or preparePersist; full-file hash-unchanged does not double-call sync. Expected (live): after slice 4–5, comment GETs **0** and `getTaskById` **0**.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-IDLE-ZERO | **pass live** (**2.0.85**) | Quiet ×2: `getTaskComments` **0** / `getTaskById` **0** / `vaultWrites` 0 (`batch/check` 2), `totalMs` ~7 s. Evidence: `docs/pilot/results/PERF-DELTA/85-idle-zero-2.0.85.md` (prior fails 81–84). [#85](https://github.com/semyon-alekseev-noveo/tt-sync/issues/85) close. |
| TP-IDLE-ZERO-SWEEP | not run live (unit pass) | Vitest: `abyssCommentSync.test.ts`, `pull_field_mapping.test.ts`, `preparePersistNetworkIdle.test.ts`. |
| TP-IDLE-EMPTY-SWEEP | **pass live** (**2.0.84**+) | Quiet comments **0** (was 871). Evidence: `PERF-DELTA/84-idle-zero-2.0.84.md`, `85-idle-zero-2.0.85.md`. |

## TP-IDLE-MANUAL-SCOPE — quiet manual does not double-sweep comments

**#62 slice 3 / [#83](https://github.com/semyon-alekseev-noveo/tt-sync/issues/83).** After slice 2, quiet manual still ~2× comment GETs vs startup (`phaseMs.push` + `syncFiles` each ~full sweep). Policy:

1. `pathsForPrePullPush` on manual sync = **edited-since `lastVaultPushWallMs` + active in-scope note** only (no full-vault expand). Supersedes **BUG-COMMENT-MANUAL-PRE-PULL**.
2. `syncFiles` skips `checkFileForModifications` (and thus `sweepAbyssCommentsInFile`) for paths already in that run’s `ctx.locallyEdited` (pre-pull set).
3. **BUG-COMMENT-NO-PUSH** / **NOTE-L3b** / **BUG-COMMENT-ACTIVE-NOTE** still apply for files that actually changed (mtime / edited set / active leaf). Quiet files get one sweep in `syncFiles`, not two.

### Steps (manual)

1. Build with slice 3 (no vault edits). Open an in-scope note or none. **Synchronize** once; read `[perf]`.
2. Add a child comment under a task on a **saved** note (or the active leaf), **Synchronize**. Confirm TickTick Comments has the text (NOTE-L3b / BUG-COMMENT-NO-PUSH).

Expected: quiet run comment GETs ≈ one vault pass (~startup order), not ~2×. Comment-only edit still reaches Comments API. Do **not** invent `TP-IDLE-ZERO` pass — leave #85 for re-pilot after release.

Automated: `pushLocalPaths.test.ts`, `TickTickService.test.ts` (`TP-IDLE-MANUAL-SCOPE`); `bugCommentNoPush.test.ts` must stay green.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-IDLE-MANUAL-SCOPE | **pass live** (**2.0.83**+) | Quiet not ~2×; on **2.0.84** comments **0** / `push` ~30 ms. Evidence: `PERF-DELTA/83-idle-zero-2.0.83.md`, `84-idle-zero-2.0.84.md`. |
| BUG-COMMENT-NO-PUSH | **pass** (**2.0.89** #65) | Must not regress; evidence `NOTE-L3B-RECHECK/65-note-l3b-2.0.89.md`. |

## TP-IDLE-EMPTY-SWEEP — quiet sweep skips empty Abyss threads

**#62 slice 4 / [#94](https://github.com/semyon-alekseev-noveo/tt-sync/issues/94).** After slice 3 (**2.0.83**), quiet manual still ~**871** `getTaskComments` (one vault pass). Many tasks have no Abyss comment bullets and no Dexie maps, yet the hash-unchanged path still called `syncAbyssCommentsToTickTick` → GET.

Policy:

1. `canSkipAbyssCommentNetwork`: empty threads + empty maps → skip (even when `commentCount` is unknown).
2. Full-file `checkFileForModifications` sets `deferCommentSweep` on line checks so hash-unchanged does not sync comments; `sweepAbyssCommentsInFile` still runs (**BUG-COMMENT-NO-PUSH**).
3. Single-line / inline parent walks (no following file sweep) still sync comments on hash-unchanged.

### Steps (manual)

1. Build with slice 4 (no vault edits). **Synchronize** once; read `[perf]`.
2. Confirm a note with only description bullets (no Abyss comments) does not drive Comments GETs for those tasks.
3. Add a child comment under a task on a **saved** note, **Synchronize**. Confirm TickTick Comments has the text (**BUG-COMMENT-NO-PUSH**).

Expected: quiet `getTaskComments` well below **871**. Do **not** invent full `TP-IDLE-ZERO` pass while `getTaskById` remains.

Automated: `abyssCommentSync.test.ts`, `taskModificationCommentSmoke.test.ts` (`TP-IDLE-EMPTY-SWEEP`); `bugCommentNoPush` / `bugCommentInline` must stay green.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-IDLE-EMPTY-SWEEP | **pass live** (**2.0.84**) | Quiet `getTaskComments` **0**. Evidence: `PERF-DELTA/84-idle-zero-2.0.84.md`. |

## TP-IDLE-BYID-ZERO — quiet sync skips avoidable getTaskById

**#62 slice 5 / [#98](https://github.com/semyon-alekseev-noveo/tt-sync/issues/98).** After **2.0.84**, quiet still **44** `getTaskById` (20 ProjectScheme + 24 false `parentChanged` → list-move). Policy:

1. `ProjectScheme.run` uses Dexie/`updated` parents; GET only when the parent id is missing from that batch.
2. Empty vault `parentId` vs Dexie scheme parent for that file is **not** `parentChanged` (`vaultParentMeaningfullyChanged`).
3. List-move `getTaskById` runs only when line `projectId` ≠ Dexie `projectId`.

### Steps (manual)

1. Build with slice 5. No vault edits. **Synchronize** twice; read `[perf]`.
2. Expected: quiet `getTaskById` **0** (or near-zero); `getTaskComments` stays **0**.
3. Do **not** invent pass — record live `#85` evidence after release.

Automated: `tpIdleByIdZero.test.ts` (`TP-IDLE-BYID-ZERO`).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-IDLE-BYID-ZERO | **pass live** (**2.0.85**) | Quiet `getTaskById` **0**. Evidence: `PERF-DELTA/85-idle-zero-2.0.85.md` (unit: `98-slice5-idle-byid.md`). |

## After §3.5 (`docs/TICKTICK_DELTA_API.md` §3.2)

Items 1 and 2 shipped in **2.0.53** from the §3.2 defaults, before the §3.5 pilot. Treating them as future work is outdated. The four `TP-DELTA-*` rows above are still **not run**, and `skipPushWhenTickTickRenamedVaultLine` is already off in **2.0.53** without that evidence. Items 3–5 are not started. `syncTaskBean.add` is already merged in `getUpdatedTasks`.

1. **Echo. Done in 2.0.53.** `pull.ts` skips a delta row only when `rt.etag === local.task.etag`. `skipPushWhenTickTickRenamedVaultLine` no longer calls `getTaskById`. Still open: persist `id2etag` from `batch/task` without the follow-up `getTaskById` inside `TicktickRestAPI.updateTask`.
2. **Idle vault. Done in 2.0.53; slices 1–5 delivered live idle-zero on **2.0.85**.** Comment idle cut restored in #62 slice 1; push/persist idle-fast in slice 2; double-sweep cut in slice 3; empty-thread skip + deferCommentSweep in slice 4; slice 5 (#98 / `TP-IDLE-BYID-ZERO`) cuts quiet `getTaskById`. Pilot **TP-IDLE-ZERO** **pass** on **2.0.85** (byId **0**, comments **0**, `totalMs` ~7 s — `PERF-DELTA/85-idle-zero-2.0.85.md`); #85 close.
3. **Comments. Not started.** A TickTick-only comment that changes neither `etag`, `commentCount`, nor `update[]` is not left to a daily reconcile. Confirm that delay on the §3.5 pilot (#84) before coding it.
4. **Closed and trash. Not started.** `project/all/closed` and trash pagination are not a daily job.
5. **Daily job. Not started.** Closed window, trash, comment backfill, and one `batch/check/0` compare are not implemented.
6. **Tests.** `TP-IDLE-ZERO`, `TP-IDLE-ZERO-SWEEP`, `TP-IDLE-MANUAL-SCOPE`, `TP-IDLE-EMPTY-SWEEP`, `TP-IDLE-BYID-ZERO`, and `TP-ECHO-ETAG` exist and pass in vitest. Live idle-zero **pass** on **2.0.85**; delta pilots still open (#84). `TP1-QUIET-TITLE-ETAG`, `TP-COMMENT-COUNT`, and `TP-DAILY-RECONCILE` are not implemented.

## PR — mass-deletion / empty-side guard

Branch `cursor/mass-delete-guard-761a`. No version bump. Build from this branch.

Settings (defaults): `massDeleteGuardEnabled` on, `massDeleteTaskThreshold` 10, `massDeletePercentThreshold` 20, `massDeletePreviewCount` 20, `startupSyncDelaySeconds` 30. Both the count and the percent must be exceeded. Tracked tasks are non-deleted rows in the local database. The report is a new file `.tickticksync/reports/deletions-<timestamp>.md`. The decision is a redo journal record with `field` `mass-delete-guard`.

Preconditions unless a case says otherwise: logged in, guard on, manual **Synchronize**, plugin id `tickticksync-abyss`, pilot vault only.

### TP-EMPTY-SIDE-GUARD — an empty vault or an empty TickTick snapshot deletes nothing

1. Sync a handful of tasks so Dexie has them.
2. Make the vault scan see no tracked tasks without deleting the notes by hand in a way the plugin can trust: quit Obsidian, move the in-scope notes out of the vault folder, and open the vault again. Or point `syncScopeFolders` at an empty folder only if that folder is the whole scan the plugin uses. Do not use `<live-vault>`.
3. Run **Synchronize**.

Expected: a notice that deletions were held (`empty-vault`). No TickTick task is deleted. `checkPoint` is unchanged. A new file `.tickticksync/reports/deletions-<timestamp>.md` lists the held deletions. The journal has a `mass-delete-guard` record with choice `skip` or `open-report` if you opened the report, not an applied delete. Creates and title updates that are not deletions still apply.

4. Restore the notes. Separately, if you can obtain a full TickTick snapshot that contains no tasks while Dexie still has tasks (do not do this against an account you care about), **Synchronize** once.

Expected: the same hold, reason `empty-ticktick`. No vault line is marked `[-]` or detached because of that snapshot.

### TP-BUG-208-HELD-LABEL — held modal names wipe TickTick

1. Produce a held plan of vault→TickTick task deletes (empty Active Zone / missing line markers while Dexie has restored TT ids — see `34-held-post-restore-az-wipe.md`).
2. Open the held modal (or the deletion report).

Expected: each vault→TT task row reads **Would delete from TickTick — missing vault line/marker…**. Apply copy warns that Apply would wipe TickTick. Pilot status: **not run**.

### TP-BUG-208-EMPTY-TT-NO-AZ-STRIP — wipe-shaped TT delta does not empty Active Zone

1. With Dexie holding N≥10 tasks and vault AZ still showing those line markers, simulate or observe a TickTick wipe delta (many deletes, zero updates) on Synchronize — pilot only; do not wipe a production account.
2. Choose **Skip** if prompted.

Expected: guard reason `empty-ticktick` (or threshold). No mass `tt→obs` line deletes emptying Active Zone. Unit: `massDeleteGuard.test.ts` (`looksLikeTickTickWipe`). Pilot: **pass** ×2 (`215-p0-safety.md` 2026-10-30 — Skip×2, AZ unchanged).

### TP-BUG-208-REMATCH — rematch vault from restored TickTick (legacy insert)

1. After TT restore + empty/stale AZ markers, Synchronize until the held modal lists only vault→TT deletes.
2. Choose **Rematch into vault (keep TickTick)** (not Apply once).

Expected: missing checkboxes/`%%[ticktick_id::]%%` lines are **inserted** from Dexie/TT into the named project notes; TickTick task count unchanged; no Apply wipe. Does **not** rewrite stale archive markers (see TP-ID-ARCHIVE-NO-STRIP / TP-ID-REBIND-RESTORE). Unit: `bug208RematchVault.test.ts`. Pilot: **pass** ×2 (`35-bug-208-rematch-prove.md` — prove 1 @ 15:10Z 2026-10-28; prove 2 @ 05:32Z 2026-11-02 on PKM/Годовые).

## PR — epic #214 ID-CHAIN-REBIND (DoR; code in child PRs)

Gate: `docs/pilot/results/ID-CHAIN-REBIND/`. Epic [#214](https://github.com/semyon-alekseev-noveo/tt-sync/issues/214).

### TP-ID-ARCHIVE-NO-STRIP — stale/archive markers must not wipe vault text (#215)

1. Pilot note under `…/Архив/…` (or `Archive/`) with `%%[ticktick_id::]%%` whose id is absent from TickTick.
2. Synchronize on tip with #215.

Expected: no **Confirm Deletion** wipe of those archive checklists; text remains (detach or leave marker). Unit: `historicalVaultMarkers.test.ts`. Pilot: **pass** ×2 (`215-p0-safety.md` — убрать-мусор + Написать_первую_статью).

### TP-ID-TT-GONE-DETACH — TT-gone never Confirm-wipes live notes (#215)

1. Live note under `30 Tasks/303…` (not Архив) with old `%%[ticktick_id::]%%` absent from TickTick (post-wipe stale).
2. Synchronize on tip.

Expected: **no** Confirm Deletion modal that deletes checklists; notice may say markers detached / text kept; checkbox text still on disk. Unit: `VaultSyncCoordinator` confirmDeletions. Pilot: **pass** ×2 text-keep (`215-p0-safety.md` — сарай-построить-лестницу-и-юбку); empty-TT AZ strip still **not run**.

### TP-ID-REBIND-RESTORE — vault-wide rebind after TT restore (#216)

1. After TT backup restore (new ids) + Dexie refill, with some vault lines still on old ids and/or empty AZ.
2. Held modal → **Rebind vault to TickTick (no TT deletes)** (legacy label was Rematch).

Expected: markers rewritten in place when title matches; insert only if no line; no TT deletes. Unit: `idRebindVault.test.ts`. Pilot: **pass** ×2 (`216-p1-rebind.md` — PKM + Годовые stale→Rematch).

### TP-ID-REBIND-DEDUP — no duplicate checkbox after rebind (#216)

1. Note has `- [ ] Title %%[ticktick_id:: old]%%`; Dexie has new id same title; Rematch/Rebind.

Expected: one checkbox; marker is new id. Unit pass; pilot: **pass** ×2 (`216-p1-rebind.md`).

### TP-ID-REBIND-UX — copy / no Apply nudge (#217)

1. Tip after #217. Open held modal on a restore-shaped vault→TT plan (or Settings deletion glossary).
2. Optional: stale a marker → Synchronize with threshold hold.

Expected: primary button **Rebind vault to TickTick (no TT deletes)** (CTA); hint prefers Skip/Rebind not Apply once; Apply once not warning-styled when vault→TT dominates. Glossary: Held → Skip / Rebind. Unit: `ID-REBIND-UX` in `massDeleteGuard.test.ts`. Pilot owner 30s: **not run** (`217-glossary-rebind.md`).

### TP-ID-TAG-ONLY-NO-WIPE — obsidian tag without vault file (#223)

1. Tip after #223. TT/Dexie has a task tagged `obsidian` with **no** vault markdown line (e.g. Selectel course — only backup CSV mentions).
2. **Synchronize**.

Expected: **no** Task Deletion Confirmation for that id under Unknown / Unknown File. Task remains in TickTick. Unit: `massDeleteGuard.test.ts` `ID-TAG-ONLY-NO-WIPE`. Pilot: **pass** ×2 (`docs/pilot/results/ID-CHAIN-REBIND/223-tag-only-no-wipe.md` — Selectel + Гоша - школа; tip #224).

### TP-ID-CHAIN-MATRIX (#228 DoR stubs — pilot **not run**)

Gate file: `docs/pilot/results/ID-CHAIN-REBIND/228-matrix-analyst.md`. Each stub: Synchronize on tip; **Skip/Rebind/Cancel only** — never Apply after wipe/restore.

| TP | Case | Expected (short) | Pilot |
|----|------|------------------|-------|
| TP-ID-DEXIE-RESET-NO-WIPE | Reset → Synchronize | No Apply wipe TT; markers kept | unit **pass**; live **pass** ×2 (#230 / `230-reset-dual-zero.md`) |
| TP-ID-EMPTY-VAULT-NO-TT-WIPE | 0 vault markers; TT live | No Apply TT wipe | **not run** |
| TP-ID-DUALZERO-VAULT-DEXIE-EMPTY | Vault+Dexie empty; TT live | Dexie refill; no TT wipe | unit **pass**; live **not run** (#230) |
| TP-ID-DUALZERO-STALE-DEXIE | Vault+TT empty; Dexie stale | Fail closed; Reset; no invent | unit **pass**; live **not run** (#230) |
| TP-ID-DUALZERO-VAULT-ONLY | Dexie+TT empty; vault text | Text kept; detach; no invent TT | unit **pass**; live **not run** (#230) |
| TP-ID-TT-RESTORE-SAME-IDS | TT restore same ids | Quiet align; no mass Apply | **not run** |
| TP-ID-TT-RESTORE-OMITTED | TT restore omits tasks | Detach + keep text; no invent | unit **pass**; live via #215 detach **pass** ×2 (#233) |
| TP-ID-VAULT-RESTORE-MATCH | Vault restore matches TT | Sync aligns; no wipe | unit **pass**; live **not run** (#231) |
| TP-ID-VAULT-RESTORE-TEXT-ONLY | Vault text-only checkboxes | Rebind binds; no TT wipe | unit **pass**; live **pass** ×2 (#231 / `231-vault-restore.md`) |
| TP-ID-VAULT-RESTORE-CONFLICT | Conflict / dup titles | No dual-bind; no TT wipe | unit **pass**; live **not run** (#231) |
| TP-ID-TEXT-NO-MARKER | Unmarked line matches TT | No Apply; Rebind binds | unit **pass**; live **pass** ×2 (#231/#233) |
| TP-ID-MISSING-FROM-TT-BACKUP | Never in TT backup | Detach + honest UX; no invent | unit **pass**; live **not run** (#233) |
| TP-ID-PROJECT-FM-NOT-PRESENTIDS | FM parent vs child markers | FM alone ≠ children present | unit **pass**; live **not run** (#232) |
| TP-ID-NOTEBOOK-RESTORE-SAFE | Notebook during restore | No vault→TT delete Notebook | unit **pass**; live **not run** (#234) |

Empty-TT live under **TP-BUG-208-EMPTY-TT-NO-AZ-STRIP** / #215: **pass** ×2 (`215-p0-safety.md` 2026-10-30).

### TP-MASS-DELETE-THRESHOLD — count and percent together

1. With the defaults (more than 10 and more than 20%), delete 11 lines that are more than 20% of the tracked tasks. **Synchronize**.

Expected: the guard dialog lists the counts and the first 20 items (or the preview setting). Choices are **Apply once**, **Skip deletions this run**, and **Open report**. Choosing skip deletes nothing and does not move `checkPoint`. Non-deletion edits in the same run still reach TickTick.

2. Delete 11 lines that are 20% or less of tracked tasks. **Synchronize** and confirm the usual deletion dialog.

Expected: the mass-delete guard does not hold them. The existing confirm dialog still appears.

### TP-MASS-DELETE-APPLY-ONCE — one confirmed run

1. Produce a held plan (TP-EMPTY-SIDE-GUARD or TP-MASS-DELETE-THRESHOLD).
2. Choose **Apply once**.

Expected: those deletions run this time. `checkPoint` may advance. The journal choice is `apply-once`. The next sync does not treat that click as a permanent off switch: another over-threshold plan is held again.

### TP-UNREADABLE-FILE-NO-DELETE — a bad read is not a deletion

1. Sync one task. Make its note unreadable, a `(Conflicted copy …)` file, or a Syncthing `.sync-conflict-` file, or leave Obsidian Sync still downloading it.
2. **Synchronize**.

Expected: that file's tasks are not offered for deletion in TickTick. A notice names the file when the read failed. A single readable deletion in another note still uses the existing confirm dialog.

### TP-STARTUP-OBSIDIAN-SYNC — first sync waits

1. Set the startup delay to 30 (the default). On a second device, open the vault while Obsidian Sync is still downloading a note that contains a completed task.
2. Watch the first sync.

Expected: the plugin does not sync until the layout is ready and Obsidian Sync is idle, and then it waits the configured seconds. The completed task is not duplicated and its checkbox is not cleared. A startup sync that wants a mass deletion only notifies; it does not apply the deletions.

### TP-EMPTY-DEXIE-BOOTSTRAP — an empty local database does not delete

1. On a copy of the pilot vault, clear the plugin's local database (or use a new device profile) while the vault and TickTick both still have the same tasks. Do not use `<live-vault>`.
2. Let the startup sync run, then run **Synchronize** once.

Expected: 0 tasks deleted on TickTick, 0 lines removed or detached in the vault, 0 duplicate tasks. The guard reason for any invented deletion is `empty-dexie`.

### Regressions

Pilot status for each: **not run**.

| ID | Steps | Expected |
|----|--------|----------|
| TP-GUARD-R-ONE-DELETE | Delete one synced line. **Synchronize**. Confirm the existing dialog. On a second line, delete, **Synchronize**, cancel. | Confirm removes that TickTick task. Cancel leaves it. The mass-delete dialog does not replace this dialog. |
| TP-GUARD-R-OFF | Turn **Hold mass deletions** off. Repeat a case that would have been held. | Deletions follow the previous confirm / detach behavior. `checkPoint` may advance on a successful sync. |
| TP-GUARD-R-SYNC-OK | With the network up and no mass deletion, **Synchronize**. | Notice is `Sync completed.` A normal title edit still reaches TickTick. |

## Results

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-EMPTY-SIDE-GUARD | **pass** empty-vault (**2.0.89**); empty-ticktick **pass** ×2 (2026-10-30) | empty-vault: `PILOT-BATCH-EDITOR-SAFETY/17-empty-side-guard-2.0.89.md`. empty-ticktick: `ID-CHAIN-REBIND/215-p0-safety.md`. |
| TP-MASS-DELETE-THRESHOLD | not run | |
| TP-MASS-DELETE-APPLY-ONCE | not run | |
| TP-UNREADABLE-FILE-NO-DELETE | not run | |
| TP-STARTUP-OBSIDIAN-SYNC | not run | |
| TP-EMPTY-DEXIE-BOOTSTRAP | not run | |
| TP-GUARD-R-ONE-DELETE | not run | #102: needs confirm/cancel modal — not CLI-automated. |
| TP-GUARD-R-OFF | not run | |
| TP-GUARD-R-SYNC-OK | not run | |

## Hotfix — open note must not be rewritten from a stale snapshot

Branch `cursor/stale-editor-write-5809` into `abyss-mapping`. No version bump. Case **BUG-STALE-EDITOR-WRITE** in `ABYSS_FIRST_CASES.md` and `PO_STATUS.md`.

What changed: Comments API work finishes before the note is read for writing. A closed file is written only when it still matches that read; otherwise the same line spans are applied once to the fresh text. An open file is patched with `editor.transaction` / `replaceRange` on the task lines that still match. Typing in the last two seconds defers the write. `readFileContent` uses the editor only when `activeEditor.file` is the target file. A comment deleted in TickTick is removed using `taskCommentMaps` from the previous sync. The 5-second open-note push does not sweep comments. `lastVaultPushWallMs` is set after the vault writes.

Pilot vault only. None of these rows were run on a vault.

### TP-EDITOR-TYPE-DURING-SYNC — typing during Synchronize stays in the editor

1. Open a synced note. Start **Synchronize**.
2. While it runs, type a new sentence on a line that is not the task line being updated, and keep typing for a couple of seconds.

Expected: the sentence is still in the editor when the sync finishes. The task line is updated, or a notice says the open note will update when typing pauses. The journal `after` text for that file contains the sentence. The buffer is not cleared.

### TP-EDITOR-TYPE-DURING-PUSH — typing during the 5-second push stays in the editor

1. Open a synced note and edit a task line that already has `ticktick_id`.
2. Wait for the 5-second push. During that push, type on another line.

Expected: same as **TP-EDITOR-TYPE-DURING-SYNC**. The push does not call the Comments API unless a comment line changed.

### TP-EDITOR-OTHER-LEAF — another leaf's buffer is not written into this note

1. Leave note A open. Focus a hover editor or another leaf on note B.
2. Run **Synchronize** so it rewrites A.

Expected: A does not gain B's text. An empty buffer is never saved into A.

### TP-COMMENT-TT-DELETE — a comment deleted in TickTick leaves the note

1. On a synced task, confirm a comment exists both in the note and in TickTick Comments.
2. Delete that comment in TickTick. Run **Synchronize**.
3. Run **Synchronize** again without editing the note.

Expected: after the first sync the comment bullet is gone. The second sync does not rewrite the note (`tt→obs` count 0 for that file) and does not call `getTaskComments` for that task.

### TP-NO-SELF-REPUSH — a file the plugin just wrote is not a local edit

1. Run **Synchronize** so it rewrites a note. Do not edit that note.
2. Run **Synchronize** again.

Expected: the note is not scanned by the pre-pull local push. The comment sweep does not run for it.

### TP-STALE-FILE-WRITE — unit

Automated in `src/test/staleFileWrite.test.ts`. The file or the editor changes between the snapshot and the write. The write must not replace that newer text with text built from the snapshot. Also covers the other-leaf read and the two-second typing defer.

### TP-COMPLETE-DURING-TYPE — checking a task does not wipe the open note

1. Open a synced note. Start completing a task from TickTick (or a command that checks the line) while you type on another line.
2. Keep typing for a couple of seconds, including into the task line itself.

Expected: text on the other line stays. The checkbox flips only if that task line still matches. If you are still typing, the check waits. The buffer is not replaced.

### TP-UNCOMPLETE-DURING-TYPE — reopening a task does not wipe the open note

Same as **TP-COMPLETE-DURING-TYPE**, but the task is reopened and the box returns to `[ ]`.

### TP-JOURNAL-EDITOR-PATCH — an open-note patch is in the redo journal before it lands

1. Open a synced note. Run **Synchronize** so it changes a task line while the note stays open.
2. Open `.tickticksync/journal/` for today.

Expected: a record for that file is pending before the editor changes, then committed. `before` is the buffer from before the patch. `after` is the buffer after it, including text you had already typed on another line. A patch that does not land (the task line changed, or you were still typing) has no committed record.

### TP-UNDO-EDITOR-PATCH — undo restores an editor patch with the note open or closed

1. After **TP-JOURNAL-EDITOR-PATCH**, run **Undo last sync** (preview, then apply) while the note is still open.
2. Patch the note again, close it, and run **Undo last sync** once more. Also try **Preview undo of last sync** and **restore task version** on that task.

Expected: preview lists the file restore. Apply puts the task line back. The same restore works when the note is closed. A record that was not committed is not undone.

### BUG-REDO-UNDO-CREATE — undo deletes a task created by the sync

1. Create a task by synchronizing an unmarked vault line.
2. Run **Undo last sync** (preview, then apply).

Expected: the task is removed from TickTick. The create record has `taskId: ""`; the real id is in the committed `after.id`, and undo must use it. Automated: `redoLog.test.ts` → `BUG-REDO-UNDO-CREATE`.

### BUG-UNDO-LINE-REMOVE — undo removes a sync-created line after tags/marker changed

1. Sync a line from TickTick and let the sync add tags or the id marker.
2. Change the line text (e.g. append a tag), then run **Undo last sync**.

Expected: the line is removed by task id even though its text no longer equals the recorded `after`. Automated: `redoLog.test.ts` → `BUG-UNDO-LINE-REMOVE`.

### Other note writes on the same path

These also go through `commitVaultText`. Each one is **not run** on a vault.

| Site | What to watch |
|------|----------------|
| Recurring roll (`TaskModificationDetector.rollRecurring`) | The next-date line is inserted. Other lines typed during the roll stay. |
| Detach on TickTick delete (`VaultSyncCoordinator`, `syncModule`) | Only the deleted task line becomes `[-]`. |
| Duplicate id strip (`syncFiles`) | The copy loses its id. An open editor is patched on that line only. |
| Subtask reorder (`pullSubtaskOrder`) | Sibling lines move. A line the user changed is left. |
| Full-vault tag, TickTick link, tag rename, project-note repair, folder merge, `forceUpdates`, undo restore and id remap | The planned line change lands. Text typed on another line stays. Typing in the last two seconds defers the write. |

### Regressions

These already have automated tests. Re-run them with the suite. Do not mark a live row from an earlier section as passed because this suite passed.

| ID | What must still hold |
|----|----------------------|
| TP-IDLE-ZERO | A quiet sync performs no vault write and does not probe each task. |
| TP-BUG-COMMENT-NO-PUSH | A vault comment with no previous map entry is still kept and pushed. |
| BUG-PULL-COMMENT-STALE | A TickTick comment the note lacks is still written into the note. |
| TP1-DEBOUNCE | The open note still pushes about 5 seconds after the last keystroke. |
| NOTE-L3b | A child comment still reaches TickTick Comments. Live **pass** on **2.0.89** (#65) and **2.0.85** (#102); **2.0.51** fail is historical. |

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-EDITOR-TYPE-DURING-SYNC | **pass (CLI approx)** (**2.0.85** #102) | Marker `post102-type-sync-*` survived Synchronize in editor+disk. Evidence: `POST-PERF-REGRESSION/102-post-perf-regression.md`. |
| TP-EDITOR-TYPE-DURING-PUSH | not run | #102 deferred — covered partly by TP-PERF-ACTIVE. |
| TP-EDITOR-OTHER-LEAF | not run | |
| TP-COMMENT-TT-DELETE | **pass (unit H5/H5b/H6)** / vault-first live **pass** ×2 | Evidence `104-live-f1-prove-twice.md`. Does not cover API-seed. **2.0.88** box **fail** — see the section at the end of this file. |
| TP-NO-SELF-REPUSH | not run | Automated: `bugCommentNoPush.test.ts`, `synchronizationInner.integration.test.ts`. |
| TP-STALE-FILE-WRITE | not run | Automated only: `staleFileWrite.test.ts`. No vault run. |
| TP-COMPLETE-DURING-TYPE | not run | Automated: `completeDuringType.test.ts`. No vault run. |
| TP-UNCOMPLETE-DURING-TYPE | not run | Automated: `completeDuringType.test.ts`. No vault run. |
| TP-JOURNAL-EDITOR-PATCH | **pass** (**2.0.107** #78) | Pilot soak 2026-12-23: watcher saw pending journal record before the file write and commit after; `before`/`after` match the pre/post open-note buffer (typed buffer line preserved). Duplicate identical open-note `file`/`line` record observed (follow-up). Evidence: `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`. |
| TP-UNDO-EDITOR-PATCH | **pass** (**2.0.107** #78) | Pilot soak 2026-12-23: `Undo last sync` preview→apply restored open and closed notes and TickTick titles; `restore task version` works with note open and note closed. Evidence: `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`. |
| Recurring roll, detach, duplicate strip, subtask reorder, tag/link/rename/repair/merge/force update/undo | not run | Automated guard: `noWholeNoteWrite.test.ts` (no direct whole-note write outside `commitVaultText`). |

## Open note buffer must not roll back

Branch `cursor/open-note-buffer-reset-65a5` into `abyss-mapping`. No version bump. Cases in `ABYSS_FIRST_CASES.md`: **TP-NO-CARET-REWRITE**, **TP-ACTIVE-PUSH-DURING-SYNC**, **TP-NO-STALE-VIEW-READ**, **TP-ABYSS-LOCAL-CHILD-KEEP**, **TP-TWO-LEAVES**. Problem row **BUG-OPEN-NOTE-BUFFER** in `PO_STATUS.md`.

What changed: a successful vault→TickTick save sets `lastVaultSync`. A line whose hash differs from the stored `lineHash` is a local edit to push, not a vault line to overwrite. A span that contains the cursor or selection is not applied while that editor has focus, or while the note was typed in the last two seconds. One editor is patched per file. The 5-second push is rescheduled when a sync is running. `lastVaultPushWallMs` is taken before the deletion-guard prefetch; a file this plugin wrote is excluded by path and mtime, and only when that write moved the mtime. `app.vault.read` and `cachedRead` are not replaced. Plugin reads go through `syncRead` / `syncCachedRead`. A file open in an editor is not cached. `mergeAbyssBlock` keeps an unpushed local description or comment. The merge write-back inside the 5-second push does not run if the note changed after the push started.

### Write trace

Settings → **Write trace** (`debugWriteTrace`, default off). Reload the plugin after turning it on. Each write and each update decision is a `warn` line prefixed `[write-trace]` and one JSON line in `<vault>/.tickticksync/write-trace.jsonl`. Fields include path, api, trigger, phase, editor open/focused, whether the buffer matches disk (`adapter.read`), milliseconds since the last keystroke, cursor line, spans and whether they touch the cursor, the update reason, whether a file-run cache is active, and a short caller stack. With the setting on at load, a view reload whose text is not the disk text is logged too (`setViewData`, `bufferEqDisk: false`). `fileRunActive: true` on that line is the stale-view path. A transaction with `touchesCaret` and reason `behind` or `update` is the caret-overwrite path.

Pilot vault only: **Thinkpad-tts-test**. Do not use the live vault. None of these rows were run on a vault.

### TP-NO-CARET-REWRITE — typing on the line just pushed is kept

1. Open a synced note. Edit a task line that already has `ticktick_id`. Wait for the 5-second push to finish.
2. On that same line, type a second version. Wait 3 seconds (past the 2-second typing pause).
3. Run **Synchronize**.

Expected: the editor still shows the second version. The line under the cursor is not replaced with the copy that was just pushed.

### TP-ACTIVE-PUSH-DURING-SYNC — a push that comes due during sync still runs

1. Open a synced note and edit a task line. Start **Synchronize** before the 5-second push fires.
2. Let the sync finish without editing again. Wait until the rescheduled push has had time to run.
3. Save the note while a second **Synchronize** is running (after it has started pushing). Run **Synchronize** once more without editing.

Expected: the first push is not dropped. The save made during the sync is pushed on the next sync. A note the plugin itself rewrote, and that you did not edit, is not pushed again.

### TP-NO-STALE-VIEW-READ — Obsidian reads the disk, not the sync cache

1. Turn on **Write trace** and reload the plugin. Open a synced note.
2. Run **Synchronize** while the note is open. Watch `.tickticksync/write-trace.jsonl`.

Expected: a view reload is not logged with `bufferEqDisk: false` while `fileRunActive` is true. The editor does not flash back to an older copy of the note when the file on disk is already current.

### TP-ABYSS-LOCAL-CHILD-KEEP — an unpushed child line stays

1. On a synced Abyss task, edit the description line and a comment line. Do not wait for the 5-second push.
2. Run **Synchronize** once, soon enough that those child lines have not been pushed.

Expected: the edited description and the edited comment stay. The previous comment text does not reappear next to the edit.

### TP-TWO-LEAVES — one patch per file

1. Open the same synced note in two leaves. Focus one. Run **Synchronize** so it changes a task line.

Expected: the focused editor (or the first, if neither has focus) receives the patch once. The note is not patched a second time in the other leaf.

### TP-NEW-TASK-NOT-5S — new line without id (expectation, not a failure)

1. Open an inbox/daily note, add a **new** checkbox **without** `ticktick_id`, wait 5+ seconds (do not run Synchronize).

Expected: TickTick does **not** get a new task yet. The line is picked up after you leave the line (settled capture), run **Synchronize**, or edit the file while it is not the active tab. Automated guard: `identifiedOnly` in `pushSettledActiveFile` (`ABYSS_FIRST_CASES.md` **TP-NEW-TASK-NOT-5S**).

### TP-EMPTY-EDITOR-DISK — empty editor, text on disk

1. On the pilot vault, open a daily/inbox note, type a task line, wait until Obsidian has saved (or run a quiet 5s push).
2. Close the note tab and reopen the same file (or switch away and back).

Expected: the line is visible in the editor. `cat` on the file path matches what you typed. No TickTickSync notice.

Automated: `staleFileWrite.test.ts` (`TP-EMPTY-EDITOR-DISK`).

### BUG-COMMENT-ACTIVE-NOTE — comments on the open note

1. Open an in-scope note with a task that has `ticktick_id`.
2. Add a child comment bullet (`- 2026-…: text` or Abyss stamp line). Stay on that note.
3. **Synchronize** once.

Expected: comment appears in TickTick **Comments** (NOTE-L3b / `syncAbyssCommentsViaApi`). Vault comment lines stay.

Automated: `pushLocalPaths.test.ts` (`BUG-COMMENT-ACTIVE-NOTE`).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| BUG-COMMENT-ACTIVE-NOTE | not run | Pilot 2026-10-21 `2026-10-21.md` comment bullets; journal lacked obs→tt comment pushes before fix. |
| BUG-COMMENT-NO-TT-WIPE | not run | Pilot: sync cleared all TT Comments; fixed stamp/plain fingerprint + no wipe when vault has no comment lines. `abyssCommentSync.test.ts`. |
| BUG-COMMENT-KEY-EQUIV | not run | `commentSyncModel.test.ts`; `apiCommentsDifferFromVault` + push via `planCommentSync`. |
| BUG-COMMENT-MERGE-NO-STRIP | not run | `abyssStep3.test.ts`; empty Comments API + unknown `commentCount` must not strip vault bullets on pull merge. |
| BUG-COMMENT-MANUAL-PRE-PULL | superseded | Replaced by **TP-IDLE-MANUAL-SCOPE** (#83): pre-pull = edited + active only. |
| BUG-COMMENT-VAULT-AHEAD | pass | Gate **2.0.74** Phase 3b: `test-11-12` (`6ad83bc…`) / `00 Inbox/2026-10-21.md` → TT Comments **`comment 1`**, **`test-new-verision`**. Evidence: `16-phase-3b-verify.md`. (Earlier probe unit coverage from **2.0.68**.) |
| PILOT-GATE-TEST-11-12 | pass | **2.0.74** Phase 3b Comments criterion. Evidence: `docs/pilot/results/PILOT-GATE-TEST-11-12/16-phase-3b-verify.md` (also `15-phase-2b-post-fix.md`). |
| BUG-COMMENT-NO-MASS-DELETE | not run | **2.0.61**: add 3rd Abyss comment on `2026-10-19.md` / `6ad83d…` — existing TT Comments must remain; journal must not show `deleteTaskComment` storm. `abyssCommentSync.test.ts`. |
| BUG-COMMENT-STALE-MAPS | partial | Agent 2026-10-21: Obsidian CLI manual sync → `write-trace` `vault-comments-ahead` for `6ad83d…`; MCP Comments not fully repopulated from vault (probe via MCP only). **2.0.62** deployed to pilot plugin folder. |
| BUG-COMMENT-TT-AHEAD-NO-DELETE | pass | Agent 2026-10-21 **2.0.63**: MCP added `pilot-tt-second-comment` on `6ad83d…`; manual sync; both TT comments remained. `abyssCommentSync.test.ts`. |
| BUG-COMMENT-BOTH-WAYS | not run | **2.0.64**: vault has `comment 2`/`comment 3` not in TT while TT has comments not yet in vault — one **Synchronize** must `addTaskComment` for vault-only keys **and** pull TT-only keys (`vaultCommentBehind.test.ts`). Pilot: `task-11-16` / `2026-10-19.md`. |
| BUG-COMMENT-PUSH-NO-ID | not run | **2.0.65**: unwrap POST `/comment` id; push plain comment text; stale multi-map must not block push (`addTaskCommentParse.test.ts`, `commentSyncMatch.test.ts`). Pilot: `task-11-16` → TT Comments include `comment 2`–`5`. |
| BUG-COMMENT-PULL-DOUBLE-STAMP | not run | **2.0.66**: TT `title` with embedded ISO must pull as `YYYY-MM-DD HH:MM: plainText` only (`abyssCommentSync.test.ts`). Pilot: no `14:46: 2026-10-21T12:09:07…` bullets after sync. |
| BUG-COMMENT-VAULT-WIPE | not run | **2.0.68**: remove all comment bullets, **Synchronize** (even if line hash already matches) → all TT Comments deleted; no `behindComments` re-pull; `vaultCommentBehind.test.ts` + `abyssCommentSync.test.ts`. Pilot: `task-11-16` (`6ad83d…`). |
| BUG-COMMENT-RECONCILE-UPDATE | mitigated | **2.0.73** Phase 3: write-trace kept **`vault-comments-ahead`** while Comments empty (guard OK). Unblocked by **2.0.74** POST fix — Phase 3b Comments land. Evidence: `13-phase-3-verify.md`, `16-phase-3b-verify.md`. |
| BUG-COMMENT-API-POST-500 | pass | **2.0.74**: webapp POST body + empty-200 client id (`bugCommentApiPost500.test.ts`). Pilot: reload + `tts-sync` → TT Comments **`comment 1`**, **`test-new-verision`**. Evidence: `15-phase-2b-post-fix.md`, `16-phase-3b-verify.md`. |
| BUG-COMMENT-ABYSS-VIEW | pass | **2.0.75**: Abyss/`vault.modify` schedules 5s push; flush `push-abyss-or-background`. Pilot `task-11-16` / `2026-10-19.md` → TT Comments include user `comment 1` / `коммент 2` + verify bullets. Evidence: `docs/pilot/results/BUG-COMMENT-ABYSS-VIEW/`. Automated: `activeFilePush.test.ts`. |
| BUG-COMMENT-DUP-STAMP | pass | **2.0.76**: stamped+plain TT pairs collapsed by `normalizedCommentKey`; creates always plain; no second POST when key present. Automated: `abyssCommentSync.test.ts`. Pilot: `task-11-16` → **4** plain Comments (no stamped twins). Evidence: `docs/pilot/results/BUG-COMMENT-DUP-STAMP/`. |
| BUG-COMMENT-VAULT-DUP-KEY | **pass** (**2.0.80** release) | **2.0.80**: quiet sync marks `vault-comment-dup-keys` → vault rewrite. Automated: `vaultCommentBehind.test.ts`, `abyssStep3.test.ts`. Pilot: `task-11-16` 20→4 then stay 4 after GitHub release deploy; evidence `27-vault-dup-key-2.0.80-unit.md`, `60-release-2.0.80-smoke.md`. **2.0.79** smoke: 21 Abyss lines (`58-release-2.0.79-smoke.md`). Issue #27 closed. |
| BUG-COMMENT-EMPTY-VAULT-WIPE | **pass** (**2.0.89**); unit since **2.0.79** | Case: `wipe-28-fixture` — vault-origin deleted, TT-only kept; quiet sync keeps TT-only. Evidence: `PILOT-BATCH-EDITOR-SAFETY/28-empty-vault-wipe-2.0.89.md`. Issue #28. |
| BUG-COMMENT-GET-FAIL-OPEN | **pass** ×2 (**2.0.89**); unit since **2.0.79** | Injected `getTaskComments → null` during Synchronize; 0 add/delete; ids unchanged. Evidence: `PILOT-BATCH-EDITOR-SAFETY/29-get-fail-open-2.0.89.md`. Issue #29. |

### BUG-COMMENT-VAULT-DUP-KEY — vault wall-clock + ISO twins

1. On pilot, open `00 Inbox/2026-10-19.md` under `task-11-16` with twin wall-clock + ISO Abyss bullets (or reproduce after Abyss push + pull).
2. Install **2.0.80**; **Synchronize** once.

Expected: one Abyss comment bullet per logical text (`normalizedCommentKey`); no ISO + wall-clock pair; write-trace reason can be `vault-comment-dup-keys` then settle (not sticky `local-edit` from twins alone). Automated: `vaultCommentBehind.test.ts`, `abyssStep3.test.ts` (`BUG-COMMENT-VAULT-DUP-KEY`).

### BUG-COMMENT-EMPTY-VAULT-WIPE — empty vault must not mass-delete TT-only

1. Task with vault-origin mapped comment + one TT-only comment (`origin: remote`).
2. Remove all vault Abyss comment bullets; **Synchronize** (hash change → wipe path).

Expected: vault-pushed TT comment deleted; TT-only comment remains. A sync that only sees empty threads without the hash-remove flag must not delete. Automated: `abyssCommentSync.test.ts` (`BUG-COMMENT-EMPTY-VAULT-WIPE`).

### BUG-COMMENT-GET-FAIL-OPEN — failed comments GET must not re-create

1. Task with two mapped vault Abyss comment threads already on TickTick.
2. Force `getTaskComments` failure (offline / 5xx) during **Synchronize**.

Expected: zero `addTaskComment` / `deleteTaskComment` for that task; Dexie maps unchanged. Automated: `abyssCommentSync.test.ts` (`BUG-COMMENT-GET-FAIL-OPEN`).

### BUG-COMMENT-DUP-STAMP — stamped+plain TickTick pairs

1. Task with vault Abyss comment bullets that already produced stamped+plain TT Comments (e.g. `task-11-16` after **2.0.75** Abyss push).
2. Install **2.0.76**; **Synchronize** once (or open-note push).
3. Optionally add one new Abyss-view comment and wait ≥5s.

Expected: TickTick **Comments** has **one** entry per vault thread (plain title preferred). No new stamped twin for the same text. Automated: `abyssCommentSync.test.ts` (`BUG-COMMENT-DUP-STAMP`).

### BUG-COMMENT-ABYSS-VIEW — Abyss Tasks view comment push

1. Open a synced task in **Abyss Tasks** (not the markdown editor). Stay in Abyss.
2. Add a child comment bullet under `task-11-16` (or any in-scope synced task).
3. Wait ≥5s without switching to the markdown editor and without **Synchronize**.

Expected: TickTick **Comments** shows the new text. write-trace may show `flushActiveFilePush` with reason `push-abyss-or-background`.

Automated: `activeFilePush.test.ts` (`BUG-COMMENT-ABYSS-VIEW`).

### BUG-COMMENT-NO-MASS-DELETE — new vault comment must not wipe TickTick

1. Task with **two** comments already in TickTick Comments and matching vault bullets + Dexie maps.
2. Add a **third** child comment bullet in the vault (ISO stamp line).
3. **Synchronize** once.

Expected: third comment is **added** via API; **no** `deleteTaskComment` for the first two. If `getTaskComments` returns empty transiently, push must **not** delete mapped comments.

Automated: `abyssCommentSync.test.ts` (**BUG-COMMENT-NO-MASS-DELETE**).

### BUG-DEFERRED-ID-PHASE2-DELETE — create on open note, no false deletion

1. Open a daily/inbox note with the caret on a new `- [ ]` line (no `ticktick_id`).
2. Run **Synchronize** (or wait for startup sync).

Expected: TickTick shows the new task; the note eventually gets `%%[ticktick_id:: …]%%` when the caret moves or typing pauses. **No** “task lines were removed from Obsidian” dialog for that task in the same run.

Automated: `pendingMarkerDeletion.test.ts` (`BUG-DEFERRED-ID-PHASE2-DELETE`).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| BUG-DEFERRED-ID-PHASE2-DELETE | **pass** (**2.0.89**) | `defer-18-134433` → id `6adcb651…`, TT task present, 0 deletes. Evidence: `PILOT-BATCH-EDITOR-SAFETY/18-deferred-id-2.0.89.md`. Historical fail 2026-10-21 caret race. Issue #18. |

### Regressions that must still hold

| ID | What must still hold |
|----|----------------------|
| TP-IDLE-ZERO | A quiet sync does not probe each task. The shared plugin read is one per note; a closed detach reads that file from disk once more. `vault.read` itself is not cached. |
| TP-NO-SELF-REPUSH | A file the plugin just wrote, with no later user save, is not a local edit on the next sync. |
| TP-COMMENT-TT-DELETE | A TickTick-deleted comment is not re-POSTed. The bullet is removed when that task's list is in `syncedLists`. See the #104 section at the end of this file. |
| TP1-DEBOUNCE | The open note still pushes about 5 seconds after the last keystroke. |
| NOTE-L3b | A child comment still reaches TickTick Comments. Live **pass** on **2.0.89** (#65). |

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-NO-CARET-REWRITE | pass | **2.0.76** pilot: `2026-10-21.md` marker `caret-verify-*` survived Synchronize (disk + `obsidian read`). Evidence: `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/16-open-note-editor.md`. |
| TP-ACTIVE-PUSH-DURING-SYNC | pass | **2.0.76** pilot: edit then immediate sync; vault kept `active-push-*`; MCP title landed. Evidence: same #16 file. |
| TP-NO-STALE-VIEW-READ | pass | **2.0.76** write-trace: `setViewData` with `bufferEqDisk: true` (no stale `fileRunActive` reload). Evidence: same #16 file. |
| TP-ABYSS-LOCAL-CHILD-KEEP | not run | Automated: `abyssStep3.test.ts`. Vault not run. |
| TP-TWO-LEAVES | not run | Automated: `tpTwoLeaves.test.ts`. Vault not run. |
| TP-EMPTY-EDITOR-DISK | pass | **2.0.76** pilot: close/reopen `2026-10-20.md` → task visible; matches disk. Evidence: same #16 file. |

## Release 2.0.77 — TECH-SYNC-MODULARIZATION epic close (#31)

Extract-only stack landed as PRs #34–#40 on `abyss-mapping`. No intended behavior change. Gate: vitest + build + one pilot **Synchronize** smoke.

### TP-MOD-RELEASE-SMOKE — deploy 2.0.77 and Synchronize once

1. Install release **2.0.77** into `<pilot-vault>/.obsidian/plugins/tickticksync-abyss/` (`main.js`, `manifest.json`, `styles.css`).
2. Reload the plugin (`obsidian plugin:reload id=tickticksync-abyss` or app reload).
3. Run **Synchronize** once (`tickticksync-abyss:tts-sync`).

Expected: sync finishes without a silent failure notice; plugin version in settings/manifest is **2.0.77**. This is a smoke check, not a comment-gate re-run.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-MOD-RELEASE-SMOKE | **pass** | Deploy **2.0.77**; CLI reload + `tts-sync`; `checkPoint` advanced; evidence `docs/pilot/results/TECH-SYNC-MODULARIZATION/31-release-2.0.77-smoke.md` |

Note: **2.0.75**/**2.0.76** comment fixes are included in combined tip **2.0.78** (this PR).


## Release 2.0.78 — comment fixes on modularized tip

Re-cuts **BUG-COMMENT-ABYSS-VIEW** (2.0.75) and **BUG-COMMENT-DUP-STAMP** (2.0.76) onto modularization + **2.0.77**. Supersedes open PRs #24/#26/#54.

### TP-COMMENT-FIXES-ON-MOD — deploy 2.0.78 and Synchronize once

1. Install release **2.0.78** into `<pilot-vault>/.obsidian/plugins/tickticksync-abyss/`.
2. Reload the plugin.
3. Run **Synchronize** once.

Expected: sync finishes; plugin version **2.0.78**. Smoke only — do not invent Abyss-view / DUP-STAMP re-verify unless re-run.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-COMMENT-FIXES-ON-MOD | **pass** | Deploy **2.0.78**; CLI reload + `tts-sync` (after clearing stuck `syncRunning`); `checkPoint` advanced; evidence `docs/pilot/results/COMMENT-FIXES-2.0.78/55-release-smoke.md` |

## #104 — API-seeded TickTick comment must not be re-POSTed after delete

Branch off `abyss-mapping` (manifest stays **2.0.88**; no release). Case **TP-COMMENT-TT-DELETE** in `ABYSS_FIRST_CASES.md`.

What changed: when a vault comment bullet and a TickTick comment match by normalized key and Dexie has no `taskCommentMap`, sync stores that TickTick id (`origin: remote`) and does not call `addTaskComment`. After the comment is deleted in TickTick, that stored id is a single mapped miss, so sync does not create a new comment with the same title. The vault bullet is removed only when vault reconcile runs.

**`syncedLists` precondition.** Empty `syncedLists` skips vault reconcile (`behindComments` does not run), so the bullet stays. The comment sweep can still run — the box log showed `commentsByPhase.push` and `vaultWrites: 0` plus the warn `syncedLists` empty. Put the task's list in `syncedLists` before expecting the bullet to disappear. A comment-count match can also skip the probe; after a TickTick delete the task `commentCount` has to differ from the vault thread count (or be unknown) for the strip to run.

### Live fail already recorded — do not mark pass

Box, release **2.0.88**, 2026-10-24. Task `gate-comment-287-box` (`6adb91418f08640fc34e86f5`), project `inbox133906430`.

1. API POST `post288-ttdelete-seed` (`432b67b390c34e8db8d29585`) and the same indented bullet in the note.
2. **Synchronize** ×2 while the comment still existed. `commentsFetched: 4`, `commentsByPhase.push: 4`, `vaultWrites: 0`, warn `syncedLists` empty.
3. API DELETE → `[]`. **Synchronize** again.

Expected was: bullet gone, no new TickTick comment. Actual: **fail**. New comment `6adc431e0ab39382ed69db12` at `2026-10-24T05:33:18Z`. Bullet remained. Evidence: `docs/pilot/results/TP-COMMENT-TT-DELETE/104-live-2.0.88-box.md`.

### TP-COMMENT-TT-DELETE — re-prove after this fix (not run)

Run both fixtures on a build that contains this change. Two passes are required before live **pass** or closing #104. This PR did not run them.

**A. Vault-first** (the path tip prove×2 already covered; repeat on the new build)

1. Task's list is in `syncedLists`. `syncNotes`, `abyssTasksFormat`, and `syncAbyssCommentsViaApi` are on.
2. On a synced task, add a comment bullet in the note. **Synchronize** so TickTick Comments gains it (this creates the map).
3. Delete that comment in TickTick. **Synchronize**.
4. **Synchronize** again without editing the note.

Expected: the bullet is gone after step 3. Step 4 does not create a TickTick comment and does not rewrite the note.

**B. API-seed** (the **2.0.88** box miss)

1. Same settings, and the task's list is in `syncedLists`. Confirm the list is selected before the run — empty `syncedLists` will keep the bullet even when no new comment is posted.
2. Create the comment with the TickTick API (or the TickTick UI), and put a matching indented bullet under the task. Do not push that bullet from the vault first.
3. **Synchronize** once while the TickTick comment still exists. TickTick must not gain a second comment with that title.
4. Delete the TickTick comment. **Synchronize**.

Expected: no new TickTick comment id. The vault bullet is removed. A second **Synchronize** does not POST and does not rewrite the note.

If `syncedLists` is empty, the acceptable result is narrower: no re-POST, bullet may remain. Do not call that a strip pass.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-COMMENT-TT-DELETE on **2.0.88** box | **fail** | API-seed re-POST `6adc431e…`; bullet kept; `syncedLists` empty. `104-live-2.0.88-box.md`. |
| TP-COMMENT-TT-DELETE re-prove A (vault-first) | **not run** | After this fix is merged. |
| TP-COMMENT-TT-DELETE re-prove B (API-seed, list in `syncedLists`) | **not run** | After this fix is merged. |
| Unit: key-match without map, then no re-POST | **pass (unit)** | `abyssCommentSync.test.ts`, `synchronizationInner.integration.test.ts`. Not a live pass. |

## PR — AF-1 empty syncedLists pilot (#68 / #20)

No code change. Tip **2.0.89**. Case **AF-1** in `ABYSS_FIRST_CASES.md`.

### AF-1 — empty `syncedLists` does not write TickTick tasks into the vault

1. On `<pilot-vault>`, set `syncedLists` to `[]` (keep SyncTag / scope). Confirm at least one TTS-* list still has tasks in TickTick.
2. Run **Synchronize**.
3. Restore the pilot `syncedLists` set afterward.

Expected: no new `%%[ticktick_id:: …]%%` lines, no stub list files, no journal `tt->obs` creates for that sync.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-1 | **pass** | **2.0.89** CLI: 0 new ids; md count held; 0 `tt->obs` for sync `sync-mvmgnuva-…`. `docs/pilot/results/STEP7-AF-PILOT-SOAK/68-af1-empty-syncedlists-2.0.89.md`. #68. |

## PR — AF-2 TT project parent → note (#69 / #20)

No code change. Tip **2.0.89**. Case **AF-2** in `ABYSS_FIRST_CASES.md`.

### AF-2 — projects-list parent becomes a project note

1. Create a parent task on TTS-Projects (pilot projects list).
2. Run **Synchronize**.

Expected: a note under `10 Projects/` with `system/project` and `## Active Zone`; the parent is **not** a checkbox line in that note; TickTick keeps the same parent title/id.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-2 | **pass** | **2.0.89**: note `10 Projects/AF-2 pilot parent 135930.md`, id `6adcb9f5…`, 0 checkboxes. `docs/pilot/results/STEP7-AF-PILOT-SOAK/69-af2-project-parent-2.0.89.md`. #69. |

## PR — AF-3 Obs project note → TT parent (#70 / #20)

No code change. Tip **2.0.89**. Case **AF-3** in `ABYSS_FIRST_CASES.md`.

### AF-3 — new project note creates the projects-list parent

1. Create a note under `10 Projects/` with tag `system/project` and no `ticktick_id`.
2. Run **Synchronize**, then Synchronize again.

Expected: exactly one parent on TTS-Projects with the note title; no injected `ticktick` tag / file link; second sync creates nothing new.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-3 | **pass** | **2.0.89**: id `6adcbea8…`, tags `obsidian`/`project`, 1 create then idle. `docs/pilot/results/STEP7-AF-PILOT-SOAK/70-af3-obs-project-note-2.0.89.md`. #70. |

## PR — AF-4 Active Zone checkbox → subtask (#71 / #20)

No code change. Tip **2.0.89**. Case **AF-4** in `ABYSS_FIRST_CASES.md`.

### AF-4 — Active Zone checkbox becomes a subtask and stays put

1. In a synced project note, add a checkbox under `## Active Zone`.
2. Run **Synchronize** (or allow open-note push).

Expected: TickTick task is a subtask of that note’s parent; the line stays in the same note under Active Zone with `ticktick_id`.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-4 | **pass** | **2.0.89**: `6add70a0…` parent=`6adcbea8…`; line stayed. `docs/pilot/results/STEP7-AF-PILOT-SOAK/71-af4-active-zone-subtask-2.0.89.md`. #71. |

## PR — AF-5 `#type/next` → next-action list (#72 / #20)

No code change. Tip **2.0.89**. Case **AF-5** in `ABYSS_FIRST_CASES.md`.

### AF-5 — `#type/next` in a non-project note lands on next-action; line stays

1. In an in-scope Inbox/daily note (not a project MOC), add a checkbox with `#type/next`.
2. Run **Synchronize**.

Expected: TickTick task on TTS-nextAction; the line remains in the same note.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-5 | **pass** | **2.0.89**: Inbox → `6add71c5…` on TTS-nextAction; line stayed. `docs/pilot/results/STEP7-AF-PILOT-SOAK/72-af5-type-next-2.0.89.md`. #72. |

## PR — AF-6 Complete ↔ complete (#73 / #20)

No code change. Tip **2.0.89**. Case **AF-6** in `ABYSS_FIRST_CASES.md`.

### AF-6 — completion both ways on the same line

1. Check a synced checkbox in the vault → **Synchronize** → TickTick task completed.
2. Complete another synced task in TickTick → **Synchronize** → the same vault line is checked (no move/duplicate).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-6 | **pass** | **2.0.89**: vault→TT + TT→vault on `abyss-active.md`. Recurring not run. `docs/pilot/results/STEP7-AF-PILOT-SOAK/73-af6-complete-both-ways-2.0.89.md`. #73. |

## PR — AF-7 list move → stage tag (#74 / #20)

No code change. Tip **2.0.89**. Case **AF-7** in `ABYSS_FIRST_CASES.md`.

### AF-7 — moving a TickTick task to another mapped list rewrites the stage tag

1. Sync a task with `#type/next` (TTS-nextAction).
2. Move it in TickTick to TTS-waitingFor → **Synchronize**.

Expected: same vault line gets `#type/waiting` (not `#type/next`); line does not move to another file.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-7 | **pass** | **2.0.89**: `6add7baf…` `#type/next`→`#type/waiting`. `docs/pilot/results/STEP7-AF-PILOT-SOAK/74-af7-list-move-tag-2.0.89.md`. #74. |

## PR — AF-8 outside syncScopeFolders (#75 / #20)

No code change. Tip **2.0.89**. Case **AF-8** in `ABYSS_FIRST_CASES.md`.

### AF-8 — checkbox outside syncScopeFolders is not pushed

1. Add a checkbox (with sync tags) in a note under a folder not listed in `syncScopeFolders` (e.g. `80 Sandbox/`).
2. Run **Synchronize**.

Expected: no TickTick task; no `ticktick_id` on the line; no journal `obs->tt` create for that path.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-8 | **pass** | **2.0.89**: `80 Sandbox/AF-8 out-of-scope 035100.md` not pushed. `docs/pilot/results/STEP7-AF-PILOT-SOAK/75-af8-out-of-scope-2.0.89.md`. #75. |

## PR — STEP7-GATE DEL-3 / CTX-D2 / AF-5 Inbox (#76 / #20)

No code change. Tip **2.0.89**. Cases **DEL-3**, **CTX-D2**, **AF-5** (Inbox) per issue #76.

### Gate session

1. AF-5: `#type/next` checkbox in `abyss-active.md` → Synchronize → TTS-nextAction; line stays.
2. CTX-D2: double `#note/abyss-active` → Synchronize → single hashtag; second sync idle.
3. DEL-3: delete synced line → Synchronize → **Cancel** → TT task remains; no `deleteTask`.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| DEL-3 / CTX-D2 / AF-5 Inbox | **pass** | **2.0.89** one session. `docs/pilot/results/STEP7-AF-PILOT-SOAK/76-gate-del3-ctxd2-af5-inbox-2.0.89.md`. #76. |

## PR — BUG-ACTIVEZONE-COMMENT-SHUFFLE (#19)

Branch into `abyss-mapping`. Case **BUG-ACTIVEZONE-COMMENT-SHUFFLE** in `ABYSS_FIRST_CASES.md`.

### What changed

`repairProjectNoteTasks` used to hoist only checkbox lines into `## Active Zone` and leave Abyss comment bullets in the note body (orphans / wrong sibling). It now moves each task **with** its deeper comment/description lines. Nested children of a dropped parent checkbox still hoist. Unit: `projectScheme.test.ts` + `subtaskOrder.test.ts` named **BUG-ACTIVEZONE-COMMENT-SHUFFLE**.

### Manual

1. On a project note Active Zone, two siblings each with a comment bullet.
2. Trigger project-note repair / Synchronize that rewrites Active Zone.

Expected: each comment stays under its task; no orphan comment above the first checkbox.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| BUG-ACTIVEZONE-COMMENT-SHUFFLE | **pass** ×2 (unit + pilot) | Vitest **726**; tip **2.0.89** AF-3 + AF-2. `docs/pilot/results/BUG-ACTIVEZONE-COMMENT-SHUFFLE/19-prove-2.0.89.md`. #19 / #134. |

## PR — AF-NEST-1 + AF-GTD-TAG-ADD (pilot discovery)

Branch into `abyss-mapping`. Cases in `ABYSS_FIRST_CASES.md`. Docs/evidence only (no code change this PR).

### AF-NEST-1 — Abyss nest → TT hierarchy

1. Two synced siblings in `00 Inbox/abyss-active.md`.
2. Indent the second under the first (Abyss drag-onto-task equivalent).
3. Synchronize.

Expected: child `parentId` = parent id; same TT list; stage tags unchanged.

### AF-GTD-TAG-ADD — Abyss tag-tree adds stage (does not replace)

1. Synced task with `#type/next` on TTS-nextAction.
2. Add `#type/waiting` without removing `#type/next` (Abyss tag-tree add).
3. Synchronize.

Desired: one stage tag (`waiting`); list TTS-waitingFor.  
Observed gap: both tags remain; list stays nextAction (`listForTags` first match).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-NEST-1 | **pass** | `docs/pilot/results/ABYSS-NEST-GTD/137-af-nest-gtd-pilot.md` |
| AF-GTD-TAG-ADD | **fail** on 2.0.89 discovery; **unit pass** Option A tip | same file — pre-fix; tip: `listMapping.test.ts` AF-GTD-TAG-ADD |

## PR — AF-GTD-TAG-ADD Option A (exclusive stage)

Branch into `abyss-mapping`. [#137](https://github.com/semyon-alekseev-noveo/tt-sync/issues/137).

### Behavior

1. Line has `#type/next` then Abyss adds `#type/waiting` (tag-tree DnD).
2. Synchronize.
3. TickTick list = **waitingFor** (last mapped stage).
4. Vault line rewritten to a **single** stage tag `#type/waiting`.

Checkbox-status GTD alternate: parked in `docs/pilot/AF-CHECKBOX-STATUS-GTD.md` (not this PR).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-GTD-TAG-ADD | **pass** ×2 (pilot) | `docs/pilot/results/ABYSS-NEST-GTD/140-af-gtd-tag-add-option-a.md` — requires hash-stuck hotfix with #140 |

### AF-GTD hash-stuck (follow-up)

Quiet/`lineHash` match must not skip push when dual stage tags remain or converted list ≠ Dexie (`stageNeedsPushDespiteHash`).

## PR — AF-GTD-TAG-ADD mover-wins + Abyss open-note

Branch into `abyss-mapping`. Residual on **2.0.90**: full Synchronize required; after check the intended (new) stage chip was dropped when Abyss sorted dual tags.

### Behavior

1. Task on TTS-nextAction with `#type/next`. Abyss tag-tree DnD adds `#type/waiting` (both tags may appear in any order on the line).
2. Wait ~1.2s after Abyss write (open-note push) **or** Synchronize — list moves without requiring only the full-sync button.
3. TickTick list = **waitingFor** (stage whose list ≠ Dexie current).
4. Vault keeps a **single** stage tag `#type/waiting`; other tags (`#obsidian`, context, …) stay in place.
5. Reverse: on waitingFor, DnD `#type/next` → list **nextAction**, single `#type/next` (must not keep waiting just because it sorts last).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-GTD-TAG-ADD | **pass** ×2 (tip deploy, open-note) | `docs/pilot/results/ABYSS-NEST-GTD/144-af-gtd-mover-wins-live.md` — BRAT 2.0.90 alone is pre-#144 |

## PR — AF-GTD-STAGE-MOVE analyst brief (docs only)

Owner intent: Abyss tag-tree **branch → branch** = replace stage tag. Brief: `docs/pilot/AF-GTD-STAGE-REPLACE.md`. No behavior change in this PR.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-GTD-STAGE-MOVE | **spec** — PO signed keep Option A | `AF-GTD-STAGE-REPLACE.md`; prove = AF-GTD-TAG-ADD framed as move |

## PR — PO: keep A + gtd/ prefix backlog (docs)

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-GTD-PREFIX | superseded by implement PR | `docs/pilot/AF-GTD-PREFIX.md` |

## PR — AF-GTD-PREFIX + release 2.0.91

### Behavior

1. Upgrade / reload with `tagListMappings` still on `type/next` etc.
2. Settings LHS become `gtd/…`; synced lines rewrite `#type/…` → `#gtd/…`.
3. New task `#gtd/next` → next-action list (AF-5).
4. BRAT / manifest **2.0.91**.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-GTD-PREFIX | **pass** (unit + pilot migrate) | `docs/pilot/results/ABYSS-NEST-GTD/150-af-gtd-prefix-2.0.91.md` |

## Live regression — 2.0.91 (BRAT)

| ID | Pilot status | Evidence |
|----|----------------|----------|
| AF-5 | **pass** | `REGRESSION-2.0.91/01-live-gate-2.0.91.md` (`…492f3` → TTS-nextAction) |
| NOTE-L3b | **pass** ×2 | same — `reg91-l3b-160427` / `reg91-l3b-b-160427` |
| AF-GTD-STAGE-MOVE | **pass** | same — `…492f4` → waitingFor + `#gtd/waiting` |
| AF-6 | **pass** (Obs→TT) | same — `…492f7` status 2 |
| AF-7 | **pass** | same — `…492f8` → `#gtd/waiting` |
| DEL-1 / DEL-3 | **not run** | needs TaskDeletionModal |

## PR — #66 slice A (TECH-API-1 + import-cycle CI)

No sync behavior change. Engineering / risk mitigation only.

### TECH-API-1-CONTRACT — unofficial client path/body smoke

1. Run `npx vitest run src/test/api/techApi1.contract.test.ts`.
2. Optionally skim `docs/TECH_API_BREAKAGE.md` against a real TT HTTP failure (pilot).

Expected: contract tests green; playbook lists detect → mitigate steps. Live TT outage still **not run** here.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-API-1 | **unit** (contract); live playbook **not run** | `src/test/api/techApi1.contract.test.ts`; `docs/TECH_API_BREAKAGE.md` |

### TECH-CIRC-ALLOWLIST — cycles may only shrink

1. Run `npm run check:cycles`.
2. After intentionally breaking a cycle, regenerate with `node scripts/check-import-cycles.mjs --write` and commit the smaller allowlist.

Expected: CI fails on new cycles; stale allowlist (removed cycles still listed) also fails.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-CIRC-ALLOWLIST | **unit** (CI script) | `docs/import-cycles.allowlist.json`; `.github/workflows/ci.yml` |

## PR — #66 slice B (timed vaultDeletion)

Extract-only: Phase 1→2 order and lock unchanged; perf now reports `vaultDeletion` separately.

### TECH-VAULT-DELETION-TIMED

1. Run `npx vitest run src/test/syncFilesPass.vaultDeletion.test.ts src/test/services/TickTickService.test.ts`.
2. Optional pilot: Synchronize; confirm deletion prompts / Phase 2 still behave (no behavior change expected).

Expected: unit green; `[perf]` may list `vaultDeletion` beside `syncFiles`. Live deletion smokes **not run** in this PR.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-VAULT-DELETION-TIMED | **unit**; pilot **not run** | `66-slice-b-vault-deletion.md` |

## PR — #66 slice C (checkDatabase + size CI)

Extract-only + engineering gate. Settings "Check database" behavior unchanged.

### TECH-CHECKDB-EXTRACT

1. `npx vitest run src/test/checkDatabase.extract.test.ts`
2. Optional: Settings → Check database on pilot (modals/paths unchanged).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-CHECKDB-EXTRACT | **unit**; pilot **not run** | `66-slice-c-checkdatabase.md` |

### TECH-FILE-SIZE-CI

1. `npm run check:sizes` — fails if a non-excepted `src/**/*.ts` (excl. test) exceeds 30 KB.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-FILE-SIZE-CI | **unit** (CI) | `docs/file-size.exceptions.json` |

## PR — #66 slice D (vaultLineBehind)

Extract-only: comment/line reconcile moved to `sync/vault-pull/vaultLineBehind.ts`.

1. `npx vitest run src/test/vaultCommentBehind.test.ts`
2. Optional pilot Synchronize with comments — **not run**.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-VAULT-LINE-BEHIND-EXTRACT | **unit**; pilot **not run** | `66-slice-d-vault-line-behind.md` |

## PR — #66 slice E (fileOperation persist + sort)

Extract-only.

1. `npx vitest run src/test/services/updatePathWritesMissingTasks.test.ts src/test/staleFileWrite.test.ts`
2. Pilot vault write / Synchronize — **not run**.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-FILEOP-EXTRACT | **unit**; pilot **not run** | `66-slice-e-file-operation.md` |

## PR — #66 slice F (api HTTP + comments extract)

Extract-only: session HTTP and comment helpers leave `api/index.ts` ≤ 30 KB. Public exports unchanged (`buildAddTaskCommentBody` still from `@/api`).

### TECH-API-HTTP-EXTRACT

1. `npx vitest run src/test/api/techApi1.contract.test.ts src/test/bugCommentApiPost500.test.ts src/test/api/getUpdatedTasks.failClosed.test.ts`
2. `npm run check:sizes` — `api/index.ts` not excepted; only `main.ts` remains
3. Optional live login / Synchronize — **not run**

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-API-HTTP-EXTRACT | **unit**; pilot **not run** | `66-slice-f-api-http-extract.md` |

## PR — #66 slice G (main.ts extract)

Extract-only: Obsidian Sync wait, settings migrate helpers, palette commands; remove unused dumpDB. `main.ts` ≤ 30 KB; empty size-exception list.

### TECH-MAIN-EXTRACT

1. `npm run check:sizes` — 0 exceptions
2. `npx vitest run` (full suite)
3. Optional: enable plugin / settings migrate / Synchronize — **not run**

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TECH-MAIN-EXTRACT | **unit**; pilot **not run** | `66-slice-g-main-extract.md` |

## PR — #152 NOTE-BODY-2 Abyss pull fix

Root cause: after TT pull, Dexie already had remote `content`, so `mergeAbyssBlock` treated vault `- >` as unpushed. Fix: remember pre-pull content (`preMergeNoteBase`) for `__baseContent`.

### NOTE-BODY-1 / NOTE-BODY-2

1. `npx vitest run src/test/noteBody.upstream.test.ts src/test/noteBody2AbyssPull.test.ts` — expect pass
2. Deploy tip / build to `<pilot-vault>`; MCP-edit TT body on two fixtures; Synchronize; expect Abyss `- >` matches TT
3. Prior live: BODY-1/wipe **pass**; BODY-2 **fail** (`02-live-tip.md`) — re-prove BODY-2 after this PR

| ID | Pilot status | Evidence |
|----|----------------|----------|
| NOTE-BODY-1 | **unit pass**; live **pass** ×2 | `NOTE-BODY/02-live-tip.md` |
| NOTE-BODY-2 | **unit pass**; live **pass** ×2 | `NOTE-BODY/03-live-body2-tip.md` (rounds 1–2; A/B) |
| BUG-NOTE-BODY-WIPE | **unit pass**; live **pass** ×2 | `NOTE-BODY/02-live-tip.md` |

## PR — release 2.0.92

Ships #160 Notebook no-delete, #163 waitForObsidianSync restore, NOTE-BODY live evidence, FEAT-NOTEBOOK spike.

1. Install **2.0.92** on `<pilot-vault>`; reload; Synchronize once.
2. Confirm sync completes (journal / notice); Notebook NOTES still present if fixtures exist.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-RELEASE-2.0.92 | tagged | https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.92 |

## PR — release 2.0.93

Ships #165 NOTE-BODY-2, #166/#167 Notebook MVP TT→vault, live evidence #168/#169.

1. Install **2.0.93** on `<pilot-vault>` (BRAT or tip); reload; Synchronize once.
2. Optional: BODY-2 smoke (TT body → `- >`); Notebook MVP only if `syncNotebook` on.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-RELEASE-2.0.93 | tagged | https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.93 |
| NOTE-BODY-2 | live **pass** ×2 on tip | `NOTE-BODY/03-live-body2-tip.md` |
| FEAT-NOTEBOOK-MVP-1 | live **pass** ×2 on tip | `FEAT-NOTEBOOK/166-mvp-tt-to-vault-live.md` |

### BUG-NOTE-BODY-WIPE (same PR)

1. `npx vitest run src/test/bugNoteBodyWipe.test.ts`
2. Live: task with TT body; change only a tag / title; Synchronize — body must remain. Prefer `- >` body on Abyss pilot.

## PR — release 2.0.94

Ships #173 GAP-COMMENT-EDIT (PUT comments), #176 RISK-PULL-WINS-LOCAL (vault rewrite on local LWW), #177 RISK-DUAL-STORE (drift count + warn, no repair), and #171 release-gate Actions encode (not in the 2.0.93 notes). Do not retag **2.0.93**.

1. Install **2.0.94** on `<pilot-vault>` (BRAT or tip); reload; Synchronize once.
2. Optional: GAP-COMMENT-EDIT, RISK-PULL-WINS-LOCAL, and RISK-DUAL-STORE steps in the sections below. Those pilots stay **not run** on this bump.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| TP-RELEASE-2.0.94 | **not run** (bump PR) | Owner BRAT after tag |
| GAP-COMMENT-EDIT | **unit pass**; live **not run** | `src/test/abyssCommentSync.test.ts` |
| RISK-PULL-WINS-LOCAL | **unit pass**; pilot **not run** | `src/test/riskPullWinsLocal.test.ts` |
| RISK-DUAL-STORE | **unit pass**; pilot **not run** | `src/test/riskDualStore.test.ts` |
| PROC-RELEASE-GATE | encode on tip (#171); Actions rows **not run** | `.github/workflows/release.yml` |

## PR — #160 BUG-NOTEBOOK-NO-DELETE

Vault→TT Phase 2 / orphan deletion must never remove TickTick Notebook notes (`kind: NOTE` or NOTE projects). Not the same as task-body `syncNotes` / NOTE-BODY.

### BUG-NOTEBOOK-NO-DELETE

1. `npx vitest run src/test/bugNotebookNoDelete.test.ts` — expect pass
2. On `<pilot-vault>`: create two TT Notebook notes (MCP/`kind: NOTE`) with no vault lines; Synchronize twice; both notes remain in TickTick.

Expected: unit green; live notes survive; no deletion dialog for those ids.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| BUG-NOTEBOOK-NO-DELETE | **unit pass**; live **pass** ×2 | `BUG-NOTEBOOK-NO-DELETE/160-notebook-no-delete.md` |

## PR — #159 FEAT-NOTEBOOK MVP (TT→vault folder)

Opt-in `syncNotebook` + `notebookFolder`. One-way TickTick NOTE → markdown. Default off. Does not replace NOTE-BODY / `syncNotes`.

### FEAT-NOTEBOOK-MVP-1

1. `npx vitest run src/test/notebookVault.mvp.test.ts` — expect pass
2. On `<pilot-vault>`: enable Sync TickTick Notebook; set folder; ensure a TT NOTE exists; Synchronize; file under folder has `ticktick_id` + body
3. Confirm NOTE is not a checkbox line; BUG-NOTEBOOK-NO-DELETE still holds

| ID | Pilot status | Evidence |
|----|----------------|----------|
| FEAT-NOTEBOOK-MVP-1 | **unit pass**; live **pass** ×2 | `FEAT-NOTEBOOK/166-mvp-tt-to-vault-live.md` |

### BUG-NOTEBOOK-CREATE-EXISTS — create race / unindexed dotfile must not fail Synchronize

1. Notebook sync on; folder contains an on-disk NOTE file Obsidian may not index (leading `.` in basename), or create races with an existing path.
2. Synchronize while TT still has that NOTE.

Expected: Synchronize does **not** abort with `File already exists`. Create either skips with a warn or writes a sanitized basename (leading dots stripped). Unit: `notebookVault.mvp.test.ts`. Pilot: covered during #208 prove 2 (2026-11-02) — no `File already exists`.

## PR — PROC-RELEASE-GATE (#30)
Workflow and docs only. No vault sync change. Do not push a tag or run **Release Obsidian plugin** unless the owner asked for that publish. Rows stay **not run** until someone does.

Local check (no tag, current tree at **2.0.94**):

```bash
TAG=2.0.94 bash scripts/check-release-version.sh   # expect: Version match
TAG=0.0.0 bash scripts/check-release-version.sh    # expect: non-zero, version mismatch
TAG=v2.0.94 bash scripts/check-release-version.sh  # expect: non-zero, v prefix rejected
```

### PROC-RELEASE-GATE-TESTS

1. On a commit where `npm test` fails, push a tag that matches the version files, or **Run workflow** on that commit.
2. Open the Actions run for **Release Obsidian plugin**.

Expected: job `test` fails. Job `release` does not upload assets. No new GitHub Release.

### PROC-RELEASE-GATE-ANCESTOR

1. **Run workflow** on a commit that is not in `abyss-mapping` history. Leave **pre-release** unchecked.
2. Repeat with **pre-release** checked, version files equal to the tag, tests green, and no existing Release for that tag.
3. Push a tag (not **Run workflow**) for a commit that is not an ancestor of `origin/abyss-mapping`.

Expected: (1) fails the ancestor step, no Release. (2) publishes a **pre-release** only. (3) fails the ancestor step even though a tag push is never the pre-release skip.

### PROC-RELEASE-GATE-VERSION

1. Push tag `2.0.99` on a commit whose `manifest.json`, `package.json`, and `versions.json` are still `2.0.94`.

Expected: `scripts/check-release-version.sh` fails before `npm ci` in the `release` job. `dist/manifest.json` is not rewritten to `2.0.99`. No Release.

### PROC-RELEASE-GATE-RETAG

1. After a Release for tag `2.0.x` exists, push that same tag again or **Run workflow** with version `2.0.x`.

Expected: the job fails because the Release exists. Assets on the existing Release stay as they were (`overwrite_files: false`).

### PROC-RELEASE-GATE-HAPPY

1. Merge the bump so `abyss-mapping` contains the commit. Tag that tip once with the manifest version. Push the tag.

Expected: `test` green, ancestor check green, version match, Release created with `main.js`, `manifest.json`, `styles.css`, and the zip. The Release is not a pre-release.

### PROC-RELEASE-GATE-BRAT

1. On the live vault, BRAT → edit `tt-sync` → version is a **frozen** non-prerelease tag.
2. On the pilot, either **latest** or a frozen pre-release tag the owner just cut.

Expected: live does not move when a higher pre-release exists. Pilot on **latest** does, because BRAT’s latest includes pre-releases.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| PROC-RELEASE-GATE-TESTS | **not run** | `release.yml` job `test`; do not push a red tag unless the owner asks |
| PROC-RELEASE-GATE-ANCESTOR | **not run** | ancestor step; pre-release **Run workflow** is the only skip |
| PROC-RELEASE-GATE-VERSION | **not run** | `scripts/check-release-version.sh` (local mismatch checked in the PR; Actions row not run) |
| PROC-RELEASE-GATE-RETAG | **not run** | existing Release fails the job |
| PROC-RELEASE-GATE-HAPPY | **not run** | next owner tag on `abyss-mapping` |
| PROC-RELEASE-GATE-BRAT | **not run** | `docs/BRAT_INSTALL.md` pilot vs live |

## PR — #63 GAP-COMMENT-EDIT (comment PUT)

Unambiguous Abyss comment edits call TickTick `PUT .../comment/{id}` with `{ title }` and keep the comment id. `syncAbyssCommentsViaApi` on. Live PUT is **not run**.

### GAP-COMMENT-EDIT — one bullet text change

1. On `<pilot-vault>`, synced task with one Abyss comment bullet that already exists in TickTick Comments (note the comment id).
2. Change that bullet’s text. Synchronize.
3. In TickTick Comments, confirm the same comment id now has the new text. There is not a second comment with the old text.

Expected: one comment, same id, new text. Vault bullet unchanged aside from the edit.

### GAP-COMMENT-EDIT — PUT failure still lands the text

No manual step. Unit: `updateTaskComment` returns null → `deleteTaskComment` then `addTaskComment` with the plain title (stamp stripped).

### GAP-COMMENT-EDIT — TickTick-only comment survives a new vault bullet

1. Task has a TickTick comment that was never a vault bullet, and the vault gains a different new bullet. Synchronize.
2. The TickTick-only comment is still there. The new bullet is an additional comment.

Expected: the plugin does not PUT the new text onto the TickTick-only comment.

### Still required after this PR (not this behavior change)

- RISK-PULL-WINS-LOCAL ([#174](https://github.com/semyon-alekseev-noveo/tt-sync/issues/174)): unit on the follow-up PR. See the section below. Pilot **not run**.
- RISK-DUAL-STORE ([#175](https://github.com/semyon-alekseev-noveo/tt-sync/issues/175)): unit on the follow-up PR. See the section below. Pilot **not run**. No auto-repair.
- BUG-TICKTICK-ID-LEAK: optional look at pilot lines for loose `ticktick_id::` outside `%%[ticktick_id:: …]%%`. Clean any TickTick title that already contains that fragment by hand.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| GAP-COMMENT-EDIT | **unit pass**; live **not run** | `src/test/abyssCommentSync.test.ts`, `src/test/api/techApi1.contract.test.ts` |
| RISK-PULL-WINS-LOCAL | **unit** on the follow-up PR; pilot **not run** | `src/test/synchronizationInner.integration.test.ts`, `src/test/riskPullWinsLocal.test.ts` |
| RISK-DUAL-STORE | **unit** on the follow-up PR; pilot **not run** | `src/test/riskDualStore.test.ts` |
| BUG-TICKTICK-ID-LEAK | **unit** on tip; pilot re-scan **not run** | `src/test/bugTicktickIdLeak.test.ts` |

## PR — #174 RISK-PULL-WINS-LOCAL (vault line on local LWW win)

A local win in `resolveTaskConflict` keeps the Dexie task. If the vault line hash differs from that task, Synchronize rewrites the line from the local title, status, and content. The older remote body is not written into the note. `modifiedTime` comparison is unchanged.

### RISK-PULL-WINS-LOCAL — stale line follows the local winner

1. On `<pilot-vault>`, pick a synced task whose Dexie `modifiedTime` is newer than TickTick and whose note line does not match that local task (different title, checkbox, and `- >` body).
2. Synchronize.
3. Read the note and the Dexie task.

Expected: the note line shows the local title, the local checkbox state, and the local `- >` body. The TickTick title, status, and content from the older remote task are not in the note. Dexie still has the local body.

### RISK-PULL-WINS-LOCAL — matching hash stays put

1. Note line hash already equals the winning local task’s `lineHash`.
2. Synchronize while an older remote task is in the delta.

Expected: the note line is left as it is. Dexie still has the local title, status, and content.

### Still required (unchanged behavior)

- A newer remote `modifiedTime` still replaces the Dexie body (remote win). Equal `modifiedTime` still takes the remote body.
- A hash mismatch that is not a local LWW win is still a local edit: the vault line is not overwritten.
- A normal Abyss merge still keeps an unpushed `- >` that is not a local-LWW rewrite (NOTE-BODY-2).
- Bookkeeping `modifiedTime` (push sets it to now) can still beat a real TickTick edit. This PR does not add a dirty flag.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| RISK-PULL-WINS-LOCAL | **unit pass**; pilot **not run** | `src/test/synchronizationInner.integration.test.ts`, `src/test/riskPullWinsLocal.test.ts` |
| RISK-PULL-WINS-LOCAL hash match | **unit pass**; pilot **not run** | same file, “hash matches the local winner” |
| Remote-newer / tie still remote | **unit** (existing); pilot **not run** | `src/test/conflicts.test.ts` |

## PR — #175 RISK-DUAL-STORE (count tasks.file drift)

Each Synchronize file pass counts three drifts and writes one console warning when any count is above zero. It does not move lines, rewrite `tasks.file`, or add a task list onto `files`. `TickTickTasks` is still built in memory from `tasks.file` and is not stored. Pilot **not run**.

### RISK-DUAL-STORE — file path missing from files

1. On `<pilot-vault>`, a non-deleted Dexie task has `tasks.file` set to a note path that has no row in Dexie `files`.
2. Synchronize. Open the developer console.

Expected: one warning `RISK-DUAL-STORE: fileMissingFromFiles=… emptyFileWithMarker=… markerInDifferentFile=…` and `fileMissingFromFiles` is at least 1. The task row, the `files` table, and the note text are unchanged by this check.

### RISK-DUAL-STORE — empty tasks.file with a marker in a note

1. A non-deleted task has blank `tasks.file`. A note contains `%%[ticktick_id:: <that id>]%%` (24 hex characters).
2. Synchronize.

Expected: the same warning shape, with `emptyFileWithMarker` at least 1. The marker stays in that note. `tasks.file` stays blank.

### RISK-DUAL-STORE — marker only in a different file

1. `tasks.file` names note A, and note A is registered in `files`. The canonical marker for that task id is only in note B.
2. Synchronize.

Expected: `markerInDifferentFile` is at least 1. The line stays in note B. `tasks.file` stays note A.

### RISK-DUAL-STORE — aligned task stays quiet

1. `tasks.file` is a path present in `files`, and that same note contains the canonical marker.
2. Synchronize.

Expected: that task does not add to the three counts. When every task is aligned, the console has no `RISK-DUAL-STORE` warning.

### Still required (unchanged behavior)

- No automatic repair. A later sync logs the same counts until something else writes `tasks.file` or `files`.
- A deleted task is not counted. A loose `ticktick_id::` fragment, a non-24-hex id, a frontmatter `ticktick_id`, and a marker with no task row are not counted.
- A second copy of the marker is not counted when `tasks.file` also contains it.
- A registered file that `SyncProject` skips is not “missing from files”.
- TECH-START-1 ([#86](https://github.com/semyon-alekseev-noveo/tt-sync/issues/86)) is unchanged. This check uses the note texts the file pass already read.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| RISK-DUAL-STORE file missing from files | **unit pass**; pilot **not run** | `src/test/riskDualStore.test.ts` |
| RISK-DUAL-STORE empty file with marker | **unit pass**; pilot **not run** | same file |
| RISK-DUAL-STORE marker in a different file | **unit pass**; pilot **not run** | same file |
| RISK-DUAL-STORE aligned / no warn | **unit pass**; pilot **not run** | same file, “does not warn when the three counts are zero” |

## PR — UX-STUB-1 / BUG-LIST-STUB-RECREATE (stop list-file stubs)

Abyss/GTD path (`projectSchemeEnabled` + `abyssTasksFormat` + non-empty `syncScopeFolders`) no longer creates or maintains empty per-list mirrors under `TickTickTasksFilePath`. Hub `newTasksFile` remains an independent off-switch. Parked Dexie paths (`zz-parked-*`) are dropped instead of recreating `== Added by … ==` banners. Plugin does **not** delete existing vault stub files — owner cleans the pilot tree manually.

### UX-STUB-1 — Abyss/GTD does not create TTS list stubs

1. On `<pilot-vault>`, confirm settings: `projectSchemeEnabled`, `abyssTasksFormat`, `syncScopeFolders` non-empty, `newTasksFile` empty, `syncedLists` = TTS-* lists, `TickTickTasksFilePath` = `30 Tasks/TickTick`.
2. Optionally move or delete `30 Tasks/TickTick/TTS-*.md` (keep project notes under `10 Projects/` alone).
3. Synchronize (manual).

Expected: no new empty `TTS-*.md` banners under `TickTickTasksFilePath`. Project notes and scoped task lines still sync. Classic mode (predicate off, `newTasksFile` empty) still creates allow-listed stubs (G1).

### BUG-LIST-STUB-RECREATE — parked Dexie path does not resurrect stubs

1. With classic stubs still enabled **or** after upgrading with leftover Dexie rows under `zz-parked-17/30 Tasks/TickTick/…`, ensure those vault files are absent (or delete the parked stub folder).
2. Synchronize.

Expected: sync does **not** recreate `== Added by … ==` files under `zz-parked-*`. Stale Dexie `files` rows for parked paths are dropped. Live task content elsewhere is untouched.

### Manual vault cleanup (owner)

1. After installing a build with this PR: delete `30 Tasks/TickTick/TTS-*.md` if unused, and delete `zz-parked-17/30 Tasks/TickTick/` (or the whole `zz-parked-17` tree if only stubs remain).
2. Synchronize twice. Confirm stubs do not return.
3. Do not delete `10 Projects/TTS-*.md` project notes — those are scheme notes, not list stubs.

### Still required (unchanged behavior)

- Empty `syncedLists` still pulls nothing (AF-1).
- Hub `newTasksFile` still disables per-list files.
- Allow-listed stubs still work when Abyss/GTD predicate is false and hub is empty.
- Project scheme notes under `projectsFolder` are unchanged.

| ID | Pilot status | Evidence |
|----|----------------|----------|
| UX-STUB-1 | **unit pass**; pilot **pass** ×2 | `src/test/uxStubListFiles.test.ts`, …; live `docs/pilot/results/UX-OBS-TT-SOAK/08-stub-cleanup-prove.md` (tip #179 / **2.0.94**) |
| BUG-LIST-STUB-RECREATE | **unit pass**; pilot **pass** ×2 | same + parked drop; live `08-stub-cleanup-prove.md` |
| Classic stubs when predicate off | **unit pass**; pilot **not run** | existing G1 tests |


## PR — ARCH-SYNC #256 Intent types + destructive-only threshold

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#256](https://github.com/semyon-alekseev-noveo/tt-sync/issues/256). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan: `docs/pilot/results/UX-OBS-TT-SOAK/38-sync-intent-identity-plan.md` step 1.

### Unit (this PR)

1. `npx vitest run src/test/archSyncIntentIdentity.test.ts` (and full suite before merge).
2. Confirm: five intents with precedence Link ≻ DetachMarker ≻ InsertLine ≻ PullStripVault ≻ PushDeleteTT; DetachMarker volume does not trip `evaluateMassDeleteGuard` threshold; mismatch ≠ auto PushDeleteTT.

Expected: unit **pass**. Live Synchronize identity pass / Rebind drain / Confirm wipe — **not** this PR (#257+).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| ARCH-SYNC-INTENT-IDENTITY (#256 types) | unit **pass**; live **not run** | `src/test/archSyncIntentIdentity.test.ts`, `src/sync/syncIntent.ts` |

## PR — ARCH-SYNC #257 Identity/Link pass + Link tombstones

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#257](https://github.com/semyon-alekseev-noveo/tt-sync/issues/257). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan step 2.

### Unit (this PR)

1. `npx vitest run src/test/archSyncIntentIdentity.test.ts` (and full suite before merge).
2. Confirm: `rebindFileContent` reports `displacedIds`; Link tombstones block PushDeleteTT / `planVaultTaskDeletions` for displaced ids; `compileResidualDestructivesAfterIdentity` drops linked + tombstoned PushDeleteTT but keeps DetachMarker.
3. Rematch phase stamps tombstones, re-scans `presentIds`, updates residual guard plan; `TaskDeletionHandler` skips Confirm wipe for tombstoned ids.

Expected: unit **pass**. Live Rebind→Confirm prove ×2 and DetachMarker drain — **not** this PR (#258 / #261).

| ID | Pilot status | Evidence |
|----|----------------|----------|
| ARCH-SYNC-INTENT-IDENTITY (#257 identity/tombstones) | unit **pass**; live **not run** | `archSyncIntentIdentity.test.ts`, `syncIntent.ts`, `rebindVault.ts`, `rematchPhase.ts`, `TaskDeletionHandler.ts` |

## PR — ARCH-SYNC #258 DetachMarker drains hold

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#258](https://github.com/semyon-alekseev-noveo/tt-sync/issues/258). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan step 3.

### Steps
1. Rematch chosen on Sync discrepancies (even if Link candidate list is empty).
2. Remote-gone rows are DetachMarker (снять id, текст оставить).
3. After Rematch: markers detached, Dexie cleared; residual hold has no DetachMarker; next Sync does not re-open wipe hold for those rows.

Expected: unit **pass**. Live prove ×2 — #261.

| Case | Pilot | Notes |
|------|-------|-------|
| ARCH-SYNC-INTENT-IDENTITY (#258 DetachMarker drain) | unit **pass**; live **not run** | `applyDetachMarkers.ts`, `rematchPhase.ts` |

## PR — ARCH-SYNC #259 Sync discrepancies UI (held + Confirm)

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#259](https://github.com/semyon-alekseev-noveo/tt-sync/issues/259). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan step 4.

### Steps
1. Held Sync discrepancies lists residual **destructives** only (PullStripVault / PushDeleteTT) — not DetachMarker rows.
2. Confirm (PushDeleteTT authorize) uses the same title / Don’t delete / Apply once copy.
3. Rebind button desc = Link (+ InsertLine); does not invent PushDeleteTT for mismatches.
4. Glossary row covers one Sync discrepancies surface.

Expected: unit **pass**. Live prove ×2 — #261.

**Gap (post-#259):** Confirm only shared title/skip/apply constants; Rebind stayed held-only until `UX-SYNC-CONFIRM-REBIND`. See PR section below and `40-confirm-rebind-gap.md`.

| Case | Pilot | Notes |
|------|-------|-------|
| ARCH-SYNC-INTENT-IDENTITY (#259 Sync discrepancies UI) | unit **pass**; live **not run** | `selectResidualDestructivePlanned`, MassDeleteGuardModal, TaskDeletionModal |

## PR — ARCH-SYNC #260 Check same intent enumerator

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#260](https://github.com/semyon-alekseev-noveo/tt-sync/issues/260). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan step 5.

### Steps
1. Check sync cache classifies remote-gone / vault-absent via `enumerateSyncPlannedDeletions` (same as Synchronize).
2. Fixture residual destructives match Synchronize vs Check (unit).
3. Empty Dexie / checkPoint 0 → `residualDestructivesForApply` empty (fail-closed).
4. Check applies DetachMarker for remote-gone (keep text) — not a second vault-line wipe dialect.

Expected: unit **pass**. Live prove ×2 — #261.

| Case | Pilot | Notes |
|------|-------|-------|
| ARCH-SYNC-INTENT-IDENTITY (#260 Check enumerator) | unit **pass**; live **pass** ×2 (#261) | `enumerateSyncIntents.ts`, `checkDatabase.ts`, `deletionGuardRun.ts` |

## PR — ARCH-SYNC #261 Pilot prove ×2 + AF/TEST_PLAN close

Epic [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255); child [#261](https://github.com/semyon-alekseev-noveo/tt-sync/issues/261). Case `ARCH-SYNC-INTENT-IDENTITY`. Plan step 6.

### Steps
1. Tip install from `abyss-mapping` after #267 merge (`3729c0b`, plugin **2.0.96**).
2. Prove 1: stale markers on PKM «Подумать над механикой» + Годовые «Подумать над областями» → Sync discrepancies → Rebind; Decision **rematch**; rebound+dedup; TT ids still live (MCP).
3. Prove 2 (independent titles): PKM «Подумать над шаблонами» + Годовые «Перевести в цифру» — same asserts.
4. Evidence `docs/pilot/results/UX-OBS-TT-SOAK/39-arch-sync-261-prove.md`; AF results log + INDEX + plan #38 status.

Expected: live **pass** ×2. Do not mark pass after a single run (`bug-prove-twice.mdc`).

| Case | Pilot | Notes |
|------|-------|-------|
| ARCH-SYNC-INTENT-IDENTITY (#261 prove ×2) | live **pass** ×2 | `39-arch-sync-261-prove.md`; tip @`3729c0b` |

## PR — UX-SYNC-CONFIRM-REBIND (Confirm Sync discrepancies Rebind)

Closes the #259 / plan #38 step-4 gap: under-threshold Confirm and Check residual Confirm must offer Rebind=Link, not only Don’t delete / Apply once.

### Steps
1. Unit: `plannedFromConfirmDeletionItems` / `confirmOffersRematch` — id+filePath → offer; missing id or file → no offer.
2. Unit: `TaskDeletionModal` source contains `REBIND_BUTTON_LABEL` + `confirmOffersRematch` (tightens weak #259 copy-only assert).
3. Unit: `applyConfirmRematch` calls `rebindVaultFromPlanned` and never TT/repo delete.
4. Unit: `TaskDeletionHandler` + `checkDatabase` rematch path skips deletes.
5. Pilot (optional later): under-threshold PushDeleteTT Confirm with unmarked/stale vault lines → Rebind → markers rebound; TT ids still live. Prefer two fixtures (`bug-prove-twice`).

Expected: unit **pass**. Live **not run** in this PR.

| Case | Pilot | Notes |
|------|-------|-------|
| UX-SYNC-CONFIRM-REBIND | unit **pass**; live **not run** | `uxSyncConfirmRebind.test.ts`, `confirmRematch.ts`, `TaskDeletionModal.ts`, `checkDatabase.ts` |

## PR — BUG-CONFIRM-REBIND-DUP (Confirm Rebind Link displace, not InsertLine)

Post-#273 live fail on Thinkpad-tts-test `PKM - journaling.md`: Confirm Rebind inserted duplicate same-title lines beside live sibling markers instead of Link rewrite.

### Rule
Confirm rematch sets `allowDisplaceLiveSameTitle`. Same-title checkbox in the planned file → Link displace + Link tombstone for displaced id. Held Rematch leaves the flag off (ID-REBIND-DEDUP multi-task safe).

### Steps
1. Unit: `findRebindLineIndex` default refuses live same-title; with flag reclaims.
2. Unit: `rebindFileContent` / `rebindVaultFromPlanned` with flag → rebound=1, inserted=0, displacedIds set; without flag → needInsert.
3. Unit: `applyConfirmRematch` passes `allowDisplaceLiveSameTitle: true`.
4. Pilot re-prove ×2 after tip (**not run** this PR). Evidence of live fail: `UX-OBS-TT-SOAK/41-confirm-rebind-dup-fail.md`.

Expected: unit **pass**. Live re-prove **not run**.

| Case | Pilot | Notes |
|------|-------|-------|
| BUG-CONFIRM-REBIND-DUP | unit **pass**; live fail recorded; re-prove **not run** | `idRebindVault.test.ts`, `uxSyncConfirmRebind.test.ts`, `rebindVault.ts`, `confirmRematch.ts` |

## PR — UX-SYNC-TT-DEDUPE docs / conflict catalog DoR (no code) — CANCELLED

Analyst DoR was locked **1A/2A/3A** then **superseded**. Owner closed [#276](https://github.com/semyon-alekseev-noveo/tt-sync/issues/276) as won't-fix after prevention tip (#279+#280+#281) + historical orphan cleanup — Deduplicate UI not shipping (prevention first).

Spec remains historical: `docs/pilot/results/UX-OBS-TT-SOAK/43-conflict-resolution-tt-dedupe.md`.

### Steps (docs PRs) — done historically
1. Read conflict class table + keeper / fail-closed rules in `43-…`.
2. Confirm AF cases `ARCH-SYNC-CONFLICT-CATALOG`, `UX-SYNC-TT-DEDUPE`, `UX-SYNC-TT-DEDUPE-NO-KEEPER` exist.
3. Analyst dry-run scenarios S1–S10 in `43-…` (expected outcomes only — no live pass).
4. **Analyst locked 2026-11-04 08:59 UTC:** **1A** parent key; **2A** hide Deduplicate when no vault keeper; **3A** fourth Sync discrepancies peer. Tick #276 DoR boxes.

### Steps (code PR) — **won't-fix**
No Deduplicate implementation. Local `feat/ux-sync-tt-dedupe` stash ignore.

| Case | Pilot | Notes |
|------|-------|-------|
| ARCH-SYNC-CONFLICT-CATALOG | docs **cancelled** with #276 | historical `43-…` |
| UX-SYNC-TT-DEDUPE | **won't-fix / cancelled** | #276 closed not planned |
| UX-SYNC-TT-DEDUPE-NO-KEEPER | **won't-fix / cancelled** | with parent case |

## PR — BUG-TT-DUP-CREATE-ON-STRIP-SYNC (fail-closed create prevention)

Creation root cause of same-title TT duplicates under PKM journaling — separate from post-hoc Deduplicate (`UX-SYNC-TT-DEDUPE` / #276).

Journal: Confirm Rebind 05:43Z InsertLine = **vault twins only** (existing TT ids). Real TT creates: `checkFileForNewTasks` → `addNewTask` on 2026-11-02 / 11-03 / 11-04 07:56Z when `findOrphanByTitle` required exactly one Dexie orphan and multi-orphan history fell through to `createTask`.

### Steps
1. Tip with `resolveSameTitleCreate` (+ file-scoped parent fallback).
2. Fixture A: strip one marker while multi Dexie same-title orphans exist (incl. inbox-tag line). Run `checkFileForNewTasks` / Synchronize.
3. Fixture B (different title): strip another same-title multi-orphan line. Synchronize.
4. Optional: Confirm Rebind on missing-marker plan where same-title live siblings exist — still Link-displace (`BUG-CONFIRM-REBIND-DUP`), no new TT.

### Expected
- Fixture A/B: **no** new TickTick id; Notice **Reattached…** or **Skipped creating…**; journal must not `task`/`create` a brand-new id.
- Unique new title still **created**.
- Prove ×2 (`bug-prove-twice`). Deduplicate (#276) later **won't-fix** after orphan cleanup.

| Case | Pilot | Notes |
|------|-------|-------|
| BUG-TT-DUP-CREATE-ON-STRIP-SYNC | unit **pass**; live **pass** ×2 `44-…` | tip@`8528baa` first prove **fail** (`6aeafcb0…` inbox); parent-bypass fix then механикой + интеграцией |

## PR — BUG-TT-CREATE-PATH-BYPASS (create-path inventory + residual guards)

After #279/#280, audit every production `createTask` call. Prevention first — no Deduplicate UI (#276 closed won't-fix).

### Audit findings
| Path | Role | Guard |
|------|------|-------|
| `addNewTask` / `checkFileForNewTasks` / `lineSettledCheck` | unmarked line → TT | `resolveSameTitleCreate` (#279/#280) |
| `ProjectSchemeService` `createParent` | project note without `ticktick_id` | **this PR:** reattach unique same-title parent / skip multi |
| `SyncMan.syncTickTickToObsidian` recreate loop | legacy cache→TT | **this PR:** no `createTask`; caller already commented out |
| Confirm InsertLine / Rematch | vault markers only | no TT create |
| `redo` wrap | journal wrapper | not a create entrypoint |

### Steps
1. Tip this PR.
2. Project note: clear frontmatter `ticktick_id` while one open same-title Projects parent exists → Synchronize.
3. (Optional second fixture) two open same-title parents + note without id → Synchronize.
4. Smoke strip→`checkFileForNewTasks` still skip/reattach (no regression vs `44-…`).

### Expected
- Step 2: note reattaches existing parent id; **no** new TT parent.
- Step 3: skip create; Notice; no new TT parent / no same-title note twins from createNote.
- Step 4: same as BUG-TT-DUP-CREATE-ON-STRIP-SYNC.
- Manual TT orphan cleanup under PKM journaling (owner-authorized) recorded in `45-create-path-audit.md` — not a product Deduplicate ship.

| Case | Pilot | Notes |
|------|-------|-------|
| BUG-TT-CREATE-PATH-BYPASS | unit **pass**; pilot **not run** | inventory + ProjectScheme + SyncMan inert |

## PR — BUG-LISTROOT-NOTE-PROMOTE (note/* list-root must not createNote)

Prevention first (no Deduplicate UI). After hierarchy collapse, former subtasks sit as Projects list roots with `note/<slug>` and no `project` tag; `isListRoot` alone was enough for `createNote`.

### Steps
1. Install tip. Confirm unit `BUG-LISTROOT-NOTE-PROMOTE` in `projectScheme.test.ts`.
2. (Live prove 1) Clean fixture: Projects-list open root with `note/<slug>` + `obsidian`, no `project` — Synchronize.
3. (Live prove 2) Different title / slug (or workplace vs dishwasher) — Synchronize.
4. Smoke: true parent with `project` tag still creates/keeps `#system/project` note; `obsidian`-only PKM-style root still promotes.

### Expected
- Steps 2–3: **no** new MOC under `10 Projects/` for those titles; task stays ordinary (not scheme parent).
- Step 4: project / note-free roots unchanged.
- Existing wrongly promoted notes: owner manual recovery — not this PR.

| Case | Pilot | Notes |
|------|-------|-------|
| BUG-LISTROOT-NOTE-PROMOTE | unit **pass**; live **pass** ×2 | `UX-OBS-TT-SOAK/47-listroot-note-promote.md` (tip `358690e` / 2.0.96; clean A/B fixtures) |

## AF-FMT-OFF-SYMBOL-LOSS (#305) / AF-FMT-OFF-LIST-MOVE (#306) — live prove on the OFF path

Live prove 2026-11-14, run by the agent, **not** on the pilot or live vault.

**Method.** Isolated scratch vault (`~/obsidian/TTS-fmt-off-prove`, since deleted) opened in a **separate Obsidian instance** (`--user-data-dir=/tmp/…`, so the user's profile, plugin data and IndexedDB were untouched), driven through the DevTools protocol instead of clicks. Plugin build = the published **2.0.98** asset (`sha256 a3113a4b…88e347`). Settings copied from the pilot, then: `abyssTasksFormat: false`, `projectSchemeEnabled: true`, `syncScopeFolders: ["30 Tasks/"]`, `syncedLists: [WIP, nextAction]`, `syncEnabled: false` (manual sync only), no notes but the two stub files the pull creates. Two probe tasks were created and later deleted in TickTick.

| Case | Steps | Expected | Result |
|------|-------|----------|--------|
| #305 symbol restore, run 1 | Pull the WIP list (map `/` → WIP) and nextAction (`!` → nextAction) with the flag **OFF** and `statusListMappings` set | Lines render `[/]` and `[!]`, **not** `[ ]` | **pass** — `TTS-WIP.md` → `- [/] PROVE-305-A`, `TTS-nextAction.md` → `- [!] PROVE-305-B` (plus the existing WIP/nextAction tasks, all `[/]` / `[!]`) |
| #305 symbol restore, run 2 | Move PROVE-305-A WIP → nextAction and PROVE-305-B nextAction → WIP in TickTick, Synchronize | Char follows the **new** list | **pass** — `[/] PROVE-305-A` became `[!] …`, `[!] PROVE-305-B` became `[/] …` |
| #306 no relocate | Same two moves as above | Lines stay in their original files | observed **no relocate**, but see the caveat — **not** a proof of the gate |
| #306 negative control | Local control build with `abyssLineInPlace` forced to `return false`, same moves | Line relocates to the new list's file, proving the gate is what holds it | **control did not fire** — `isProjectIdChanged` requires `filepathHasDefaultProjectID`, and flat list stubs carry no default project, so `handleTickTickStructureMove` was unreachable in either build |

**Verdict.**

- **#305: live pass ×2.** With the flag OFF the checkbox symbols survive the pull and track the list. Combined with the unit (`bugFmtOffSymbolLoss.test.ts`) this is the prove-twice pair; the issue can go `shipped` honestly.
- **#306 (2026-11-14): still unit-only.** The live run shows the desired behaviour, but the negative control shows the scenario cannot be reached from flat stub files, so the run says nothing about `abyssLineInPlace`. A real live prove needs a **scheme-created project note with a default project**, then a TickTick list change for a task inside it — i.e. the `projectSchemeEnabled` state the pilot has, not just the flag flipped. Until then treat #306 as unit-proven (`bugFmtOffListMove.test.ts`) and say so.
- Side observation, **not reproduced**: on the very first sync of the scratch vault the `== Added by TickTickSync (Abyss fork) — 2.0.98 ==` header and the first task line ended up on one physical line in `TTS-nextAction.md`, and the sync wrote that file twice. Deleting the file and re-pulling produced the correct `header / blank / ## Active Zone / lines` shape, and a follow-up sync rewrote it correctly. One occurrence, no deterministic repro — worth watching, not yet a case.

### #306 — live prove ×2 on the pilot with a real default-project fixture (2026-11-21)

Run by the agent on **Thinkpad-tts-test** (pilot only), plugin **2.0.99** (`main.js` = the release bytes `a3113a4b…`), backup `/tmp/opencode/pilot-backup/tts-test-pre-306-20261120.tgz`. Fixture per cycle: a `30 Tasks/PROVE-306*.md` note given `defaultProjectId = WIP` through the real palette command (**set default project for file** → `SetDefaultProjectForFileModal`), flag OFF, TT-side list change WIP → nextAction via the plugin session API, manual Synchronize. Full evidence + honest caveats: `UX-OBS-TT-SOAK/54-fmt-off-list-move-prove.md`.

| Case | Steps | Expected | Result |
|------|-------|----------|--------|
| #306 gated run 1 | Move WIP → nextAction in TickTick, Synchronize (flag OFF, shipped build) | Line stays in the fixture note | **pass** — line stayed, marker intact, char tracked the list (`[/]` → `[!]`) |
| #306 negative control | Same with a local build forcing `abyssLineInPlace → return false` (`dc8f8a9f…`, never shipped) | Line **relocates** to the note owning the target list | **control fired** — line moved; the gate is what held run 1 |
| #306 gated run 2 (different fixture) | Fresh note `PROVE-306C.md` + task `6b019bc4…`, same move | Line stays | **pass** — line stayed with marker, despite OFF-mode stub files (`30 Tasks/nextAction.md` …) being recreated beside it |
| Cleanup | Delete stub files + probe notes + probe tasks; `Reset local sync cache` → Synchronize | No marker lost, no modal, no TT delete | **pass** — every `ticktick_id` from the pre-run backup still present; `10 Projects/` + `30 Tasks/` byte-identical to backup; abyss-active re-linked +16 orphan rows (legitimate re-pull) |

**Verdict #306: live pass ×2 + causal control.** The gate holds when the scenario is actually reachable; the issue closes.

## PR — AF-FMT-OFF-WARN + UX-SET-FMT-OFF-COPY (R1+R2 of #201, decision sheet accepted 2026-11-22)

Behavior change: manual Synchronize can now be blocked by a one-time confirm. Existing behavior unchanged when the flag is ON or any config part is missing.

| Case | Steps | Expected | Pilot |
|------|-------|----------|-------|
| R1 warn once | Flag OFF + Abyss config (scheme + status→list + push scope). Palette **Synchronize**. | Modal «Abyss format is OFF…»; **Cancel** → nothing runs (no journal write, no Notice). **Sync anyway** → sync runs normally. | **fail → fixed → pass** 2026-12-05 (`56-…`): first run threw `n.on is not a function` (no modal, sync aborted); after the `onClose` fix the modal rendered and both buttons behaved |
| R1 session memory | After accepting, Synchronize again in the same session. | No second modal. Plugin reload → asks again. | **pass** 2026-12-05 (`56-…`): Cancel not remembered (asked again); Accept remembered (no second modal) |
| R1 no false gate | Flag ON; palette/ribbon/Maintenance Synchronize. | No modal, sync identical to before. | **pass** (observed across the ON cleanup syncs, `56-…`) |
| R1 modal API regression | Unit/source: modal resolves via `Modal.onClose`, never `modal.on(`; button resolves before close. | No throw before `open()`; button choice wins over the close handler. | unit **pass** (`afFmtOffWarn.test.ts`, added with the fix) |
| R1 background paths | With flag OFF + config and `syncEnabled` on: interval tick / open-note settle fires. | No modal ever for non-manual triggers. | **not run** (unit wiring asserts) |
| R2 label | Settings → Task & note format. | Label «Abyss Tasks format — turning this off changes how lists and symbols sync» + effects summary visible; toggle works as before. | **pass** 2026-12-06 (owner glance, 2.0.100): long label + four-effect summary present |
| R3 read-only table | Settings → Notes, flag OFF + Abyss config. | Status → list table visible, read-only, «inactive» badge; editable after ON. | **blocked-owner** — same Settings-window limitation (`56-…`) |

Unit: `src/test/afFmtOffWarn.test.ts` (predicate truth table, session-once with injected ask, Cancel-not-remembered, main.ts + Maintenance wiring source asserts, no-gate on `scheduledSynchronization`, modal `onClose`/settle-order regression, R2 copy asserts). `src/test/uxSetStatusOffRo.test.ts` covers R3. Gate: see the PR body for the current suite count.

## PR — AF-PROJ-MARKER-ONEPASS + BUG-PROJ-DESC-CACHE + BUG-FLAT-TAG-S (pilot findings 2026-12-14)

| Case | Steps | Expected | Unit |
|------|-------|----------|------|
| BUG-FLAT-TAG-S | Unit only: `flatTagName('project/project-scheme-probe')`, `flatTagName('status/waiting')` | `project-project-scheme-probe`, `status-waiting` — letters are not separators | **pass** (`foolCases2.test.ts`) |
| AF-PROJ-NO-ORPHAN-FLAT | Note with inline `#project/<slug>` in Abyss format | `CreateTags` is not called for the canonical tag; task payload keeps `project/<slug>`; no `project-…` duplicate | **pass** (`convertLineToTask.deepHierarchy.test.ts`) |
| AF-PROJ-MARKER-ONEPASS | Create a project note with `status` + `description`, run one sync | First sync creates the marker **and** writes `project/<slug>`, `project-status/<slug>` and `desc` | **pass** (`afProjMarkerOnePass.test.ts`) |
| BUG-PROJ-DESC-CACHE | Project note exists on disk with no `metadataCache` entry | Frontmatter parsed from disk; `description` reaches TT, not blanked | **pass** (`frontMatterText.test.ts`, `afProjMarkerOnePass.test.ts`) |

Live prove on the pilot (Thinkpad-tts-test, ProjectsTest list) is pending: create one note through Obsidian (one-pass) and one through `vault.create` without waiting for the index (cache miss), then inspect marker tags/desc and the tag list; clean up both probes.

## PR — AF-PROJ-SUBTASK-ROUTE (TT-born subtask of a project task)

| Case | Steps | Expected | Unit |
|------|-------|----------|------|
| AF-PROJ-SUBTASK-ROUTE unit | `noteForTask(child, byId)` with parent carrying `project/p`, a grandchild chain, a legacy marker chain, a cycle, and no map | Finds the project note through the chain; cycle returns undefined; no-map behaviour unchanged | **pass** (`afProjTagModel.test.ts`) |
| AF-PROJ-SUBTASK-ROUTE integration | Pull a project task (`project/p`) + TT-born child (`parentId = parent`, no tags) | Child is grouped into the project note file; routing map passed to `noteForTask` contains the parent | **pass** (`synchronizationInner.integration.test.ts`) |
| AF-PROJ-SUBTASK-ROUTE live | Real pilot service: `noteForTask(сабтаска1, byId)` | Without map `undefined`; with map `10 Projects/PROJECT-SCHEME-PROBE.md` | **pass** (2026-12-14, `2026-12-14-subtask-route-fix.md`) |

Note: a new TT task still enters the vault only when its list is in `syncedLists` (or `SyncTag` matches).

## PR — AF-PROJ-MIGRATE-RUN (migration reads full dump, no false "done")

| Case | Steps | Expected | Unit |
|------|-------|----------|------|
| AF-PROJ-MIGRATE-RUN full dump | Migration command with `getAllTasks()` returning `syncTaskBean` | Planner receives all tasks; `GetActiveTasks()` (delta cursor) is not called | **pass** (`projectAsTagMigrationRun.test.ts`) |
| AF-PROJ-MIGRATE-RUN empty plan | No linked project notes/legacy tags, `projectAsTagMigrationVersion: 0` | Notice "Nothing to migrate"; version stays 0; no modal | **pass** |
| AF-PROJ-MIGRATE-RUN dry-run modal | Task with `inbox` tag, Cancel pressed | Modal receives plan; Cancel applies nothing and leaves version 0 | **pass** |
| AF-PROJ-MIGRATE-RUN live dry-run | Pilot 2026-12-15: no linked notes/legacy tags | Notice "Nothing to migrate", `projectAsTagMigrationVersion` stays 0 | in progress |
