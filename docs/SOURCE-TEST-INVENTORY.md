# Source-reading test inventory and test-splitting notes (QA-5 #384)

Baseline before QA-5: **188 test files / 1287 tests** (after ARCH-5 #376), 32 test files
called `readFileSync` on production source, largest test file **44,219 B**
(`synchronizationInner.integration.test.ts`).

After QA-5 (this slice):

- Source-reading tests: **31 files**, all explicitly allowlisted in
  `docs/source-reading-tests.allowlist.json` and enforced by
  `src/test/architecture/sourceReadingAllowlist.test.ts`.
- Largest test file: **25,348 B** (`abyssCommentSync.sync.test.ts`); no test file
  exceeds 30 KB.
- Source-reading files reduced from 32 → 31 by converting
  `bugCheckCacheCheckpoint.test.ts` to behavior tests (adapter call + `getTaskDetails(0,false)`
  checkpoint/settings assertions). No assertions were deleted; the source assertion was
  replaced by a stronger behavioral one.

## Classification

Categories:

- **architecture** — boundary/purity guards that intentionally inspect source text or
  file imports. All live under `src/test/architecture/`.
- **contract** — wiring/copy/layout contracts where a behavior/component harness is not
  available yet (see QA-6 #380). Each entry has a rationale; behavior parts of the file
  remain pure unit tests.

### Architecture guards (`src/test/architecture/`)

| File | Guard |
|---|---|
| `archApiBoundary.test.ts` | ARCH-7: only `src/api/**` and `src/providers/**` import `@/api` |
| `archDbBoundary.test.ts` | ARCH-2: Dexie imports stay inside `src/db` / `src/repositories` |
| `archPorts.test.ts` | ARCH-1: settings/notifier access through ports (allowlist shrinks) |
| `noWholeNoteWrite.test.ts` | TP-NO-WHOLE-NOTE-WRITE: whole-note writes only via `commitVaultText` |
| `plannerBoundary.test.ts` | ARCH-6: `sync/planners` stays pure |
| `pluginContext.noMainImport.test.ts` | TECH-CIRC-1: services/sync do not import `@/main` |
| `storePorts.noDexieInOrchestrator.test.ts` | ARCH-2/ARCH-3: `sync/phases` does not import `@/db` |
| `sourceReadingAllowlist.test.ts` | QA-5: only allowlisted tests read source |

### Contract guards (wiring/copy/layout)

| File | Disposition / rationale |
|---|---|
| `afFmtOffWarn.test.ts` | R1/R2 wiring + NotesSettings copy contract; predicate behavior tested directly |
| `archSyncIntentIdentity.test.ts` | Intent identity wiring guards + behavior tests |
| `bugCommentTtOnlyLag.test.ts` | `vaultLineBehind` uses shared probe rule |
| `bugCommentTtOnlyWriteSkip.test.ts` | `preparePersistNetwork` consults skip predicate |
| `bugCreateMatchUndef.test.ts` | Editor/planner create wiring + behavior |
| `bugGhostMarkerAfterReset.test.ts` | Scan detach wiring + behavior |
| `bugOpennoteDeleteConfirm.test.ts` | Edit path must not trigger deletion confirm |
| `bugSyncOffReactiveCreate.test.ts` | Kill-switch wiring + behavior |
| `bugTtDupCreateOnStripSync.test.ts` | Same-title create wiring + behavior |
| `inboxStage.test.ts` | Pull/push inbox-tag wiring + behavior |
| `projectSchemeQuery.test.ts` | Project query wiring + behavior |
| `reactiveDispatcher.test.ts` | ARCH-4 trigger/gate wiring guards + behavior |
| `uxModalCopy.test.ts` | Modal copy/timeout wiring contract |
| `uxNoticeReattach.test.ts` | Notice/planner wiring + modal copy contract |
| `uxSet205.settingsSmokeFeedback.test.ts` | Settings terminology/layout contract |
| `uxSetPhase1.settingsCopy.test.ts` | Settings copy/layout contract |
| `uxSetPhase2.settingsVisibility.test.ts` | Settings visibility wiring contract |
| `uxSetPhase3.settingsNames.test.ts` | Settings names/defaults wiring contract |
| `uxSetPhase4.settingsColdStart.test.ts` | Cold-start/debug-dump wiring contract |
| `uxSetStatusOffRo.test.ts` | NotesSettings read-only status table wiring contract |
| `uxSetSyncMasterOff.test.ts` | Kill-switch copy + wiring contract |
| `uxSyncConfirmRebind.test.ts` | Modal/confirm rematch wiring contract |
| `uxSyncOneFlow.test.ts` | Maintenance/discrepancy copy/wiring contract |
| `vaultImportEligibility.test.ts` | `checkDatabase`/`syncModule` wiring + behavior |

### Converted to behavior

| File | Change |
|---|---|
| `bugCheckCacheCheckpoint.test.ts` | Now instantiates `TickTickTaskAdapter` and `Tick`; asserts `getTaskDetails(0, false)` restores the checkpoint and does not write `settings.checkPoint`; default `persistCheckpoint=true` still advances. No source text assertions. |

## Oversized test files split

| Before | Size | After | Size |
|---|---|---|---|
| `synchronizationInner.integration.test.ts` | 44,219 B | `synchronizationInner.pull.test.ts` (pull/deletion/cursor) | 9,228 B |
| | | `synchronizationInner.comments.test.ts` (comments) | 13,539 B |
| | | `synchronizationInner.idle.test.ts` (idle/editor/pull-wins-local) | 15,697 B |
| `vaultCommentBehind.test.ts` | 37,572 B | `vaultCommentBehind.idle.test.ts` | 21,125 B |
| | | `vaultCommentBehind.dups.test.ts` | 17,661 B |
| `abyssCommentSync.test.ts` | 27,719 B | `abyssCommentSync.format.test.ts` | 3,248 B |
| | | `abyssCommentSync.sync.test.ts` | 25,348 B |

All 21 + 15 + 29 tests were preserved with identical names/assertions; `as never`
fixtures were moved verbatim into the shared helper where they were common.

## Shared test helpers

- `src/test/helpers/syncInnerWorld.ts` — fake TickTick API, fake-indexeddb reset,
  in-memory vault/plugin host, `makeWorld`, `putFile`, `vaultWriteCount`,
  `setupSyncInnerSuite` / `resetSyncInnerDb` / `restoreSyncInnerSuite`. Used by the three
  split `synchronizationInner.*` suites. Documented here so future integration tests can
  reuse it instead of copying the world fixture.
- Existing `src/test/harness/` (QA-2) remains the higher-level stateful harness.

## Follow-ups

- Convert remaining `contract` UX wiring/copy assertions to component/behavior tests when
  QA-6 (#380) runtime/pilot smoke harness lands; remove entries from
  `docs/source-reading-tests.allowlist.json` as they convert.
- Remaining `as never` / monkey-patched fixtures outside the split integration suites can
  move to ARCH-1/ARCH-2/QA-2 ports/fakes in later slices.
