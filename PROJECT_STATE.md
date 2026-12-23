# Project state

## CHANGELOG vs this file

| File | Role |
|------|------|
| `CHANGELOG.md` | Append-only iteration history |
| `PROJECT_STATE.md` | Current snapshot (not a second changelog) |
| `PO_STATUS.md` | Product-owner brief (RU); must not drift from this file |

## Status vocabulary

One definition, used here, in `PO_STATUS.md`, in `TEST_PLAN.md`, and in `docs/pilot/results/UX-OBS-TT-SOAK/INDEX.md`.

| Status | Means | Evidence required |
|--------|-------|-------------------|
| `shipped` | In a released tag | GitHub Release + `CHANGELOG.md` row |
| `merged-tip` | Merged to `abyss-mapping`, not released | PR merge SHA |
| `unit-only` | Code + unit green, **live prove not run** | Test file/name |
| `open` | Reproduced, no fix | Repro steps in issue or pilot note |
| `triage` | Filed, no DoR / no expected behavior yet | Issue link |
| `blocked-owner` | Needs a human in Obsidian/TickTick | Checklist in `docs/pilot/results/` |
| `parked` | Owner deferred the decision | Decision note |
| `won't-fix` | Closed not planned | Close reason |
| `risk-accepted` | Known, monitored, no auto-repair | `PO_STATUS.md` |

Project stage is a separate axis: **pilot soak → Step 8 live gate**. The live gate was **signed off 2026-12-11** (owner-directed pilot run on 2.0.102).

## Current status (2026-12-11)

Snapshot refreshed 2026-12-11 against `abyss-mapping` @ `1d67440` (merge of #355). **Step 8 is signed off.** CI green; suite 1065/150.

| Field | Value |
|-------|-------|
| Stage | **Step 8 signed off 2026-12-11** (2.0.102, owner-directed pilot run); AF-5 B (tag mode) and DEL `not run` (accepted) |
| Pilot build | **2.0.102** — aligned to the release on 2026-12-11: `manifest.json` 2.0.102, `main.js` sha256 `a06809fc…f5dd` (byte-identical to the release asset and to the AF-6 proof build) |
| Last release | **2.0.102**, 2026-12-11 (non-prerelease) — https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.102 |
| Branch tip | `abyss-mapping` @ `1d67440` — merge of #355 (Step 8 sign-off docs) on top of #354/#353; tag **2.0.102** = `e8a889b` |
| CI on tip | **GREEN** on `1d67440` and `e8a889b`; earlier green on the 2.0.101 tag `de58ca3` and the 2.0.100 chain. `PROC-CI-CYCLES-RED` fixed (#300, allowlist 118 → 56) |
| Unit tests | **1065 passed / 150 files** (local `npx vitest run`) |
| Open issues | 9 |
| Open PRs | 0 |

Consequence: **2.0.98 fixes the #299 regression that 2.0.97 shipped.** Live prove on 2.0.97 routed a task tagged `note/don-253` into `00 Inbox/abyss-active.md`; on 2.0.98 the same scenario lands in `DON-253.md` twice over. Two defects were behind it: the tag lookup compared a slug against a basename that still carried `.md`, and the routing was only wired into the orphan-Add modal, not the normal pull path. #299 is now closed. **#305 is closed too** — live pass ×2 on the OFF path (2026-11-14, isolated scratch vault). **#306 closed 2026-11-21** — live pass ×2 + causal negative control on the pilot with real default-project fixtures (`UX-OBS-TT-SOAK/54-…`); the 2026-11-14 scratch run could not reach the path (flat stubs have no default project). `PROC-PR-STACK-MISBASE` is recorded: #302 merged into the stacked base and was re-landed by #303 (`ec91fec`). **2.0.99 is a docs-only release** (proof-tail evidence + #243/#244 collapse); its bundle is byte-identical to 2.0.98.

**Released in 2.0.100 (tag `5f3c0a8`):** R1+R2 (#330), R3 (#338), R6 (#339), the **#334** fix (#336), and the **R1 modal fix** (#341). Live evidence: #334 ×2 + control (`55-…`), R1 fail→fixed→pass (`56-…`). **R2 pass + R3 pass** (owner glances 2026-12-06). The OFF session **live-confirmed S2** (OFF cleared the TT body; restored). #291, #202, #332 closed. **Decision #1 = A.** The FMT-OFF lane is fully closed.

**Released in 2.0.101 (tag `de58ca3`):** the #348 probe fix (#349), the deletion-modal copy rewrite (#350) and the Step 8 evidence + tag-mapping docs (#351). 2.0.101 did **not** carry the write-side comment fix.

**Released in 2.0.102 (tag `e8a889b`):** `BUG-COMMENT-TT-ONLY-WRITE-SKIP` (#353) — an empty vault with a known positive `commentCount` no longer skips the Comments GET. AF-6 passed on the pilot ×2 + control and the gate was signed off.

## Context

- Obsidian plugin fork of [thesamim/TickTickSync](https://github.com/thesamim/TickTickSync); development repo [semyon-alekseev-noveo/tt-sync](https://github.com/semyon-alekseev-noveo/tt-sync) branch `abyss-mapping` (BRAT install; plugin id `tickticksync-abyss`).
- Auth: unofficial web session (cookie / password), **not** TickTick Open API `tp_…` tokens; Cursor MCP uses separate OAuth at `mcp.ticktick.com`.
- Live vault: `<live-vault>`. Test copy: `<pilot-vault>`. Live vault stays frozen on a non-prerelease tag; pilot tracks the branch tip.
- **Direction (2026-10-16):** **Abyss-first** — tasks stay where Abyss puts them; TickTick mirrors tags/lists and project parents. See `ABYSS_FIRST_PLAN.md` (topology R / CASE-T4 parked).
- TT **Projects** ↔ project notes under `10 Projects/`; safety: `syncedLists`, `syncScopeFolders`, manual sync.

## Target

1. **Reliable sync with no silent failure:** any pull/push error is visible; the checkpoint never lies.
2. **Abyss comments and tags stable:** child-line edits and TT-only comment changes land without manual workarounds.
3. **Safe live-vault start:** Step 6 (AF-*) cases and Step 8, plus NOTE-L3b soak, as **one** live run.
4. **Maintainability:** modularization done; remaining extract work is optional (#66 closed, #86 open).
5. **Green CI and a release:** the tip must pass `CI / test` before anything ships to BRAT/live.

## Validation

- Build: `npm run build` in repo root; CI on `abyss-mapping` via `.github/workflows/ci.yml`.
- Unit tests: `npx vitest run` — **1052 passed / 147 files** on the R1-fix branch. CI also runs `check:cycles` (allowlist may only shrink) and `check:sizes` (≤30 KB or listed).
- **`npm run check` (`tsc --noEmit`) is NOT green and is NOT part of CI:** 35 errors on the tip (e.g. `taskModification/newTasks.ts`, `scan.ts`, `syncModule.ts`, `settingsVaultMigrate.ts`). Treat `tsc` as advisory until someone owns that cleanup; the build (esbuild/vite) does not typecheck.
- Manual pilot: **`SMOKE_TESTS.md`**; palette **Synchronize** only; full TT pull on plugin load. Context tags **2.0.41** (`syncNoteContextTags`).
- Pilot evidence: `docs/pilot/results/`; index `docs/pilot/results/UX-OBS-TT-SOAK/INDEX.md`.
- **Validation debt:** `TEST_PLAN.md` has **201** `not run` markers against **145** `pass` mentions and **3** `blocked-owner` rows. Many are older sections; do not read the count as coverage.
- BRAT installs: release assets from `.github/workflows/release.yml` (see `docs/BRAT_INSTALL.md`). Publish requires tag = `manifest.json` = `package.json` = `versions.json`, refuses an existing Release, and runs CI `test` first.
- Release **2.0.97** (2026-11-13) is the current shipped baseline. `2.0.96` is the previous published release; `2.0.95` exists as a tag **without** a GitHub Release; `2.0.94` before that.

## Problems

Release blocker (resolved):

- **PROC-CI-CYCLES-RED** — `check:cycles` failed on the tip: `pluginContext.ts | services/EventHandlerService.ts | settings.ts | sync/syncEnabled.ts | ui/settings/settingsstore.ts`, introduced by the Sync-off fix (#296). **Fixed 2026-11-12:** `settings.ts` no longer imports the Svelte store; the store registers itself via `registerSettingsStore` (`src/settings.ts`, `src/ui/settings/settingsstore.ts`). Allowlist shrank **118 → 56** (no cycle added; one edge removed). **Shipped in 2.0.97 (#300, `945d182`).**

Process (open):

- **PROC-PR-STACK-MISBASE** — #302 was opened with base `fix/issue-213-status-wipe-guard` (stacked on #301). The owner merged both PRs, but GitHub merged #302 into the *stacked base branch*, not `abyss-mapping`; #301 then merged into `abyss-mapping`. Result: PR #302 shows `MERGED` while its content is absent from the tip (`src/test/uxSetTasksFolderCopy.test.ts` missing on `00ff923`). Rule going forward: after merging a stacked PR, **retarget the child to `abyss-mapping`** (or verify `git show <tip>:<file>`), because "MERGED" is not proof of landing. Re-landed #202 via cherry-pick `a6e46ad` on branch `fix/issue-202-tasks-folder-copy-relaunch`.

Open bugs:

- **BUG-NOTE-BODY-ACCUMULATE** [#334](https://github.com/semyon-alekseev-noveo/tt-sync/issues/334) — **fixed in 2.0.99+tip (#336, `570eb4b`); live pass ×2 + causal control 2026-12-05** (`UX-OBS-TT-SOAK/55-…`); issue closed. On relink the vault `- >` region had gained duplicate copies instead of being replaced. Root cause: `abyssRegionEnd` stopped at the first whitespace-only line (the classic dialect writes blanks as a two-space prefix), and `Math.min(indent)` let the shallower classic block define the base, demoting the real `- >` lines to `keep`. Fix: region continues over indented whitespace; base comes from the generated block; `mergeAbyssBlock` drops the duplicated classic-dialect lines. Real pilot: 4 copies + classic → **1** copy; two full pulls stayed 1; 168/28 scope ids conserved; TT unchanged.
- **BUG-CREATE-MATCH-UNDEF** [#291](https://github.com/semyon-alekseev-noveo/tt-sync/issues/291) — dual Notice on open-note create (`created` + `Failed to add … 'match'`). Fix merged (#293, unit `bugCreateMatchUndef.test.ts`). **Live re-prove ×2 pass** 2026-11-17 on 2.0.98 (`UX-OBS-TT-SOAK/53-…`) → `shipped` (verified). **Issue closed 2026-12-05.**
- **BUG-TT-TAGFILTER-INBOX** [#299](https://github.com/semyon-alekseev-noveo/tt-sync/issues/299) — task added in a TT tag-filtered view lands in Inbox instead of the linked note. Filed 2026-11-07. Triage 2026-11-12: AF row written, code facts recorded (context tags are push-only; no pull routing by `note/<slug>`; orphan fallback = `00 Inbox/abyss-active.md`). Live read 2026-11-12 confirmed **scenario A** (task kept the `note/don-253` tag). **The 2.0.97 fix shipped inert** (#308, `ffd5065`): live prove on the pilot vault 2026-11-13 routed a task tagged `note/don-253` into `00 Inbox/abyss-active.md`; journal `tt->obs line create`, `DON-253.md` never written. Two defects: (1) `FileMetadataService.getFilepathForNoteTag` compared the tag slug (`don-253`) with a `db.files` basename that still carried `.md` → always `undefined`; (2) the routing was only wired into the orphan-Add **modal** (`checkDatabase.ts`), never the normal pull path (`VaultSyncCoordinator.determineTargetFile` → `fileForNewTickTickTask`). **Fixed on `fix/issue-299-note-tag-ext`:** both lookup sides go through `slugForContextTag`; `fileForNewTickTickTask` takes a resolved `contextNoteFile` ahead of the capture/list file and `determineTargetFile` resolves it from the task's `note/` · `proj/` tag. Regression `src/test/bugTagfilterInbox.test.ts` red → green; **live prove ×2 passes** on the 2.0.98 build (`PROVE-299-C` → `DON-253.md:98`, `PROVE-299-D` → `DON-253.md:99`, `abyss-active.md` untouched). **Shipped in 2.0.98 (#313, `6a91fdf`), issue closed 2026-11-13.**
- **BUG-CONFIRM-REBIND-DUP** — post-#273 Confirm Rebind `InsertLine` dups beside live same-title siblings; `allowDisplaceLiveSameTitle` fix shipped in 2.0.97 (#273). **Live re-prove ×2 pass** 2026-11-17 on 2.0.98 (`UX-OBS-TT-SOAK/41-…`) → `shipped` (verified). Observation: the displaced id re-offers on the next run (Link tombstone is same-run only).
- **BUG-OPENNOTE-DELETE-CONFIRM** — Delete/Backspace mid-edit opened PushDeleteTT Confirm; keyup `deletedTaskCheck` dropped, re-prove **not run** (`UX-OBS-TT-SOAK/42-…`) → `unit-only`.
- **BUG-TT-CREATE-PATH-BYPASS** — create-path audit units pass; pilot path-guard **not run** (`UX-OBS-TT-SOAK/45-…`) → `unit-only`.
- **BUG-RESET-CACHE-DELETE** — post-Reset Synchronize proposed vault-line deletes for pre-wipe ids; ghost detach is expected honesty. Owner Reset→Synchronize **pass ×2** 2026-11-14 on 2.0.98 (`UX-OBS-TT-SOAK/25-…`, #317) → `resolved`.
- **GTD_ARRAY_KEYS** [#213](https://github.com/semyon-alekseev-noveo/tt-sync/issues/213) — `statusListMappings` was missing from the wipe-guard (`src/settingsMerge.ts`). **Fixed 2026-11-12:** added to `GTD_ARRAY_KEYS`; `wouldWipeGtdFromDisk` now mirrors `preserveGtdFromDisk` over all four arrays. Unit `GTD-ARRAY-KEYS` (3 of 4 new tests fail without the fix). **Merged #301 (`00ff923`), shipped in 2.0.97** (pilot rows `not run`).

Open UX / product:

- **UX-NOTICE-*** — create vs reattach Notices + modal cache wording; owner live glance **pass** 2026-11-14 on 2.0.98 (`UX-OBS-TT-SOAK/36-…`, #317; single run, labels refreshed in `50-…`) → `resolved`.
- **UX-SET-TASKS-FOLDER-COPY** [#202](https://github.com/semyon-alekseev-noveo/tt-sync/issues/202) — GTD «Tasks folder» help read like classic per-list mode. **Fixed 2026-11-12:** `tasksFolderHelp()` returns Abyss copy when scheme + Abyss format + push scope are on; classic copy otherwise. Unit `uxSetTasksFolderCopy.test.ts`. #302 merged into the stacked base instead of `abyss-mapping` (`PROC-PR-STACK-MISBASE`); **re-landed by #303 (`ec91fec`), shipped in 2.0.97**; owner glance **pass** on the Abyss row 2026-11-22 (2.0.99); classic/save rows remain `not run` (30 s if in Settings; unit covers the predicate). **Issue closed 2026-12-05** (Abyss path done; classic/save unit-covered).
- **Project-identity layers** [#243](https://github.com/semyon-alekseev-noveo/tt-sync/issues/243) / [#244](https://github.com/semyon-alekseev-noveo/tt-sync/issues/244) (duplicate: parent scheme vs `proj/` tags vs GTD stage naming) and [#245](https://github.com/semyon-alekseev-noveo/tt-sync/issues/245) (real product decision: parent vs tags-only mode). Tip has **no** tags-only identity mode; parent scheme is SoT → `triage`.
- **FEAT-NOTEBOOK** [#159](https://github.com/semyon-alekseev-noveo/tt-sync/issues/159) — MVP live **pass** ×2; bi-directional still open → `triage`.
- **Abyss status source** [#185](https://github.com/semyon-alekseev-noveo/tt-sync/issues/185) — read `taskStatuses` / `projectStatuses` from the Abyss Tasks plugin settings. Spec only (`docs/pilot/UX-ABYSS-STATUS-SRC.md`), pilot **not run** → `triage`.

Open analysis / perf / process:

- **abyssTasksFormat OFF matrix** [#201](https://github.com/semyon-alekseev-noveo/tt-sync/issues/201) — **analysis published 2026-11-12:** `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md` (ON vs OFF for create / update / pull / structure / stubs / settings). Verdict: OFF is a **lossy downgrade**, not a mode switch — symbols collapse to `[ ]`, `- >` bodies detach, stubs return. Recommendations R1–R6 (warn, rename, read-only table, lossless pull, no structure move, docs). **R4 → #305 shipped in 2.0.97 (#309, `78d8a82`), live-proven ×2 2026-11-14, closed; R5 → #306 shipped in 2.0.97 (#310, `5190686`), live-proven ×2 + negative control 2026-11-21 (`54-…`), closed**; **R1+R2 → #330 (`d9cc4af`), R3 → #338 (`cc55185`), R6 → #339 (`3393bed`)** — all merged and **released in 2.0.100** (`5f3c0a8`). The #201 analysis issue itself was closed 2026-11-12; R1–R6 are tracked by their child issues/PRs.
- **AF-FMT-OFF-SYMBOL-LOSS** [#305](https://github.com/semyon-alekseev-noveo/tt-sync/issues/305) — `abyssTasksFormat` OFF must not collapse checkbox symbols on pull when `statusListMappings` is set. **Fixed 2026-11-12:** list-driven restore in `convertToLine.ts`; unit red → green. **Shipped in 2.0.97 (#309, `78d8a82`).** **Live prove ×2 passed 2026-11-14** on an isolated scratch vault with the flag OFF (`WIP → [/]`, `nextAction → [!]`, chars followed the list across moves) — issue closed.
- **AF-FMT-OFF-LIST-MOVE** [#306](https://github.com/semyon-alekseev-noveo/tt-sync/issues/306) — gate the structure-move path on the Abyss config being active so OFF never relocates vault task lines. **Fixed 2026-11-12:** `abyssLineInPlace` in `src/syncScope.ts` + `persistTasksToFile`; unit red → green. **Shipped in 2.0.97 (#310, `5190686`).** The 2026-11-14 live attempt was **inconclusive** (flat stubs make the path unreachable). **Live prove ×2 + causal negative control 2026-11-21** on the pilot with real default-project fixtures (assigned via the palette `set default project for file` modal): gated runs kept the line with the marker intact; a local control build with the gate forced off relocated it (`UX-OBS-TT-SOAK/54-…`). Cleanup verified: no marker lost, scope folders byte-identical to backup. **Issue closed.**
- **TECH-START-1** [#86](https://github.com/semyon-alekseev-noveo/tt-sync/issues/86) — startup full pull deferred off blocking plugin load (`startStartupSync`), register scan reads the files table once; pilot wall-time **not measured**; `RISK-LARGE-VAULT` remainder → `open`.
- **PILOT-REDO-SOAK** [#78](https://github.com/semyon-alekseev-noveo/tt-sync/issues/78) — **soaked 2026-12-23** on pilot `Thinkpad-tts-test` (build **2.0.107**, `abyss-mapping` @ `4ab8f92`): journal write-ahead, preview→apply undo (open/closed notes), restore task version (open/closed). Evidence: `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`. Minor follow-up: duplicate open-note journal record in one sync; preview lists restore twice. → resolved.
- **PROC-RELEASE-GATE** [#172](https://github.com/semyon-alekseev-noveo/tt-sync/issues/172) — required status check on `abyss-mapping`. **Done 2026-11-21:** ruleset `abyss-mapping required CI` (id 27795106) active, strict, requiring the CI workflow's **`test` job** as a required check-run (context `"test"`, integration 15368 — the display string `CI / test` does **not** match on PR-only workflows and deadlocked the first attempt; corrected the same day, see the #172 follow-up comment). Verified live: PR #325 blocked while the check was pending, merged after green. A red tip can no longer merge.
- **Repo hygiene** [#33](https://github.com/semyon-alekseev-noveo/tt-sync/issues/33) — **closed** (#404): script path guards, pinned deps, unused deps dropped, fork metadata/README, archive docs under `docs/archive/`.

Resolved / closed (keep as history, do not re-open):

- **UX-SET-SYNC-MASTER-OFF** [#287](https://github.com/semyon-alekseev-noveo/tt-sync/issues/287) — `syncEnabled` kill switch + Sync Control toggle; owner live pass (`49-…`) → `resolved`.
- **BUG-SYNC-OFF-REACTIVE-CREATE** [#295](https://github.com/semyon-alekseev-noveo/tt-sync/issues/295) — reactive create/update sealed; prove ×2 on `76cf71c` (first hot-swap run failed and was retained, not counted) → `resolved`.
- **BUG-GHOST-MARKER-AFTER-RESET** [#290](https://github.com/semyon-alekseev-noveo/tt-sync/issues/290) — vault-only + TT-miss → detach; prove ×2 @ `a1946a6` (`51-…`) → `resolved`.
- **BUG-LISTROOT-NOTE-PROMOTE** [#284](https://github.com/semyon-alekseev-noveo/tt-sync/issues/284) — `isSchemeParentTask` rejects note-context without `project`; prove ×2 @ `358690e` (`47-…`), pilot hierarchy recovered (`48-…`) → `resolved`.
- **ARCH-SYNC-INTENT-IDENTITY** [#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255) — identity pass before destructive plan; prove ×2 (`39-…`) → `resolved`.
- **UX-SYNC-TT-DEDUPE** [#276](https://github.com/semyon-alekseev-noveo/tt-sync/issues/276) — closed not planned; prevention (#279+#280+#281) + orphan cleanup instead → `won't-fix`.
- **Settings UX epic** [#189](https://github.com/semyon-alekseev-noveo/tt-sync/issues/189) — phases 0–4 (#190–#194) + #205 closed → `resolved`.
- **ID-CHAIN children** #208, #215–#217, #223, #228, #230–#234 → closed; epic [#214](https://github.com/semyon-alekseev-noveo/tt-sync/issues/214) stays open **only** for optional [#218](https://github.com/semyon-alekseev-noveo/tt-sync/issues/218).
- **RISK-PULL-WINS-LOCAL** [#174](https://github.com/semyon-alekseev-noveo/tt-sync/issues/174) / **RISK-DUAL-STORE** [#175](https://github.com/semyon-alekseev-noveo/tt-sync/issues/175) — closed with unit-only coverage, pilot never run → `risk-accepted` (see `PO_STATUS.md`).
- **TECH-API-1** — live API risk stays in `PO_STATUS.md`; not closed by tests.
- Comments family #25/#27/#28/#29 resolved on 2.0.76/2.0.79/2.0.80 and proved on 2.0.89.
- Pilot `taskIgnoreQuery` leftover from superseded Option B — **resolved 2026-12-05, Decision A**: the pilot is already `""` with Abyss Inbox `#inbox`; the live preset must match before Step 8. No TTS code change.
- Decision #1 Abyss vs `#ticktick` — **decided A (2026-12-05)** (`06-…`): keep `taskIgnoreQuery` empty; tip still stamps note `#ticktick`, which is now harmless to Abyss membership. Option B (stop stamping) deferred to a later prod change.

## To Be Done

Ordered. Do not start Step 8 before 1–3 are green.

1. **[done 2026-11-12] PROC-CI-CYCLES-RED:** fixed and merged #300 (`945d182`), CI green → shipped in 2.0.97.
2. **[done 2026-11-13] Pilot declaration:** the pilot vault runs **2.0.98**, byte-identical to the published release asset (`sha256 a3113a4b…88e347`) — the same bytes that passed the #299 live prove ×2. Earlier declarations (2.0.97, and the tip builds `5190686` / `ec91fec` / `00ff923` / `945d182`) are superseded.
3. **Close the proof tails** (owner, `docs/pilot/results/UX-OBS-TT-SOAK/50-owner-live-tails-checklist.md`):
   - [x] `41-…` Confirm Rebind dup — **prove ×2 pass** 2026-11-17 (agent, 2.0.98).
   - `42-…` open-note Delete/Backspace — prove ×2.
   - `25-…` Reset → Synchronize ×2 (ghost detach is now expected honesty).
   - `36-…` strip-marker reattach toast + Orphan glance.
   - [x] #291 live create Notice — **prove ×2 pass** 2026-11-17 (agent, 2.0.98).
4. **[done 2026-11-13] #299** `BUG-TT-TAGFILTER-INBOX` — the 2.0.97 fix was **inert** (live-proven broken). Fixed in #313 (`6a91fdf`), live prove ×2 passed, released in **2.0.98**, issue closed.
5. **[done 2026-11-17] Collapse #243/#244** — #244 closed as duplicate of #243; #245 stays the single product decision (parent vs tags-only).
6. **#213** — shipped in 2.0.97 (#301, `00ff923`). Pilot rows in `TEST_PLAN.md` stay `not run`.
7. **[done 2026-11-22] #202** — shipped in 2.0.97 (#303, `ec91fec`); Abyss-copy pilot row **pass** by owner glance 2026-11-22; classic/save rows not run (unit-covered predicate).
8. **[done 2026-11-21] #172** — ruleset `abyss-mapping required CI` (27795106) active: the CI **`test` job** required as check-run context `"test"` (integration 15368), strict. A red tip cannot merge.
9. **#201** — **analysis published 2026-11-12** (`docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`); the issue was **closed 2026-11-12** and R1–R6 are tracked by child issues/PRs. **All landed and released in 2.0.100** (`5f3c0a8`): R1+R2 #330, R3 #338, R6 #339, R4 #305, R5 #306. **R1, R2 and R3 all pass** (R1 live; R2/R3 owner 2026-12-06).
10. **[done 2026-12-05] #334 BUG-NOTE-BODY-ACCUMULATE** — fixed (#336, `570eb4b`); live pass ×2 + causal control on the pilot (`55-…`). Region replaced not appended, classic-dialect duplicate collapsed, ids conserved.
11. **[done 2026-12-06] #332 R3 / #333 R6** — R3 read-only status→list table (#338); **R3 pilot pass by owner glance 2026-12-06**, #332 closed. R6 docs page (#339, `3393bed`), #333 closed. Only **R2's toggle-label line** remains unconfirmed by the owner.
12. **Optional / parked:** #185, #159, #78, #245. Product decision brief: `docs/PRODUCT-DECISIONS-2026-12-23.md`. #214/#218 closed 2026-12-23 (refactor declined).
13. **[done 2026-12-11] Step 8 live gate** — runbook `docs/pilot/STEP8-LIVE-GATE-RUNBOOK.md`; **signed off 2026-12-11** on 2.0.102 (owner-directed pilot run). AF-1…AF-4, AF-6, AF-7, AF-8, NOTE-L3b pass; AF-5 A pass; AF-6 re-proved after #349 + #353. AF-5 B (tag mode) and DEL `not run` (accepted). Evidence: `docs/pilot/results/STEP8-LIVE-GATE/`.

## Doc drift fixed in this rewrite

- #295 / #287 / #290 / #284 were listed as open or "pending close" — all four are **closed** with prove ×2.
- "Published tag 2.0.94" was stale — latest release is **2.0.96**.
- `PO_STATUS.md` (2026-10-28, Validation stops at 2.0.90) is now the oldest status file and needs a refresh pass.
- `UX-OBS-TT-SOAK/INDEX.md` has row `52` duplicated and still marks #295 prove as "not run".
- CI red was not recorded anywhere in the status docs.
- **Post-2.0.97 pass (2026-11-13):** the snapshot still said "2.0.97 prepared, pending owner merge + tag" and listed #299/#305/#306 as `merged-tip` after the release had shipped. Corrected to `shipped`, branch tip `1421e17`, open PRs 0, pilot build 2.0.97 (sha256-verified against the release asset).
- **Post-live-prove correction (2026-11-13):** #299 was recorded as `shipped` but its live prove **failed** — 2.0.97 shipped the fix inert. The table above, the #299 entry, and the To-Be-Done item now record the failure, the two root causes, the fix branch, and the pass ×2 on 2.0.98. Lesson: `shipped` for #299 required a live prove, and reading-only validation was not enough.
- **Post-#330/#331 refresh (2026-12-04):** the snapshot still named tip `737a20a` and 11 open issues, and treated #291/#202 as closed. Corrected to tip `d9cc4af`, open issues **14** (+#332/#333/#334), suite **1037/145**. Both #291 and #202 were still open then; they are closed now (2026-12-05). «shipped» must not be read as «issue closed».

## References

Canonical:

- `DEV_FLOW.md` — process for analyst, developer, and tester
- `PO_STATUS.md`
- `ABYSS_FIRST_PLAN.md` — Steps 1–8
- `ABYSS_FIRST_CASES.md`
- `TEST_PLAN.md` — manual cases for each behavior-changing PR
- `PROJECT_STATE.md`
- `CHANGELOG.md`
- `SMOKE_TESTS.md`
- `ABYSS_NOTES_ALIGNMENT.md`
- `ABYSS_MAPPING.md`
- `docs/TICKTICK_DELTA_API.md` — delta API, echo/`etag`, comment gaps, recommended sync shape
- `docs/SYNC_MODULARIZATION.md` — module boundaries, phase list, PR 1–7 sequence
- `docs/ANALYST_REFERENCE_DIAGRAMS.md` — analyst layer diagram (bug routing)
- `TODO.md`

Archive (not requirements): `docs/archive/GTD_SYNC_CASES.md`, `docs/archive/GTD_SYNC_RESEARCH.md`, `docs/archive/TT_ABYSS_ROADMAP.md`, `docs/archive/SYNC_PROJECTS_AND_SUBTASKS.md`.

Pilot notes live in the vault, not in this repo: `<pilot-vault>/00 Inbox/TTS-SETUP.md`.
