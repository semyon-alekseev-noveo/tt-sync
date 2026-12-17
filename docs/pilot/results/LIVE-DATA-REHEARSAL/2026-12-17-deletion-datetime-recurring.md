# Deletion, datetime, and recurrence live checks (2026-12-17)

Pilot **Thinkpad-tts-test**, build of 2.0.105 + recurrence-import fix deployed to
the pilot plugin folder. Scope: `00 Inbox/`, `10 Projects/`, `30 Tasks/`,
`90 Rehearsal/`. Snapshot before tests:
`~/obsidian/_snapshots/pilot-pre-deletion-tests-20261217-142231.tgz`.

## 1. Deletion matrix — pass

Probe note `90 Rehearsal/ZZ-deletion-probe.md`; TT active returned to 708 after cleanup.

| Case | Action | Result |
|---|---|---|
| DEL-A | Delete active task in TickTick → delta Synchronize | Vault line detached: `- [-] DEL-A … %%tt-detached%%`, marker removed; repeat sync no-op |
| DEL-B | Delete active task in TickTick → **full sync only** (no delta) | Detached; both cursors advanced to snapshot checkpoint |
| DEL-C | Complete in TT (`[x] … ✅ 2026-12-17`), then delete | `- [-] DEL-C … ✅ 2026-12-17 %%tt-detached%%` |
| DEL-D | Remove line from vault → Synchronize | Modal «Sync discrepancies — confirm deletions», `1 task in TickTick would be deleted`; timeout (15 s) deletes nothing; explicit **Delete 1 task in TickTick** deleted TT task + local row tombstoned |
| DEL-E | Remove line from vault → Synchronize → **Don’t delete anything** | TT task kept, local row intact |
| after all | Delta + full sync | No-op: journal unchanged, TT active 708, no resurrection |

Note: pilot setting `onTickTickDeletion: 'cancel'` governs TickTick→vault deletes
(automatic detach); vault→TickTick line removal goes through the discrepancy modal.

## 2. Dated/timed tasks — pass

Probe note `90 Rehearsal/ZZ-datetime-probe.md`; all times in
`Asia/Novosibirsk` (UTC+7).

- All-day `📅 2026-12-20` → TT `dueDate/startDate 2026-12-19T17:00Z`, `isAllDay:true`; TT edit to `2026-12-22` → vault `📅 2026-12-22` (no day shift).
- Timed `📅 2026-12-20 ⏰ 14:30` → TT `2026-12-20T07:30Z`, `isAllDay:false`; TT edit to `2026-12-21 09:15` → vault `📅 2026-12-21 ⏰ 09:15`; vault edit to `2026-12-22 18:45` → TT `2026-12-22T11:45Z`, start mirrored.
- `🛫 2026-12-18 📅 2026-12-20` → TT start `2026-12-17T17:00Z`, due `2026-12-19T17:00Z`.
- Late time `⏰ 23:30` → TT `2026-12-20T16:30Z`, `isAllDay:false`; round-trip kept `23:30` and `2026-12-20`.
- Completion date `✅` preserved on existing line.

## 3. Recurring tasks — bug found and fixed

Probe note `90 Rehearsal/ZZ-recurrence-probe.md`.

- Push: `🔁 every day` / `🔁 every week` → TT `RRULE:FREQ=DAILY` / `RRULE:FREQ=WEEKLY`; dates/times preserved.
- Complete from vault (`REC-A daily`): vault got open line `📅 2026-12-21` (same id) + detached done line `- [x] … 📅 2026-12-20 … %%tt-detached%%`; TT task stayed status 0 with due shifted.
- Complete from vault (`REC-C timed daily` with `⏰ 09:00`): rolled to `2026-12-22 ⏰ 09:00` open + done `2026-12-21 ⏰ 09:00` detached; TT status 0, `isAllDay:false`.
- Edit rule in vault `every day` → `every week`: TT `repeatFlag` became `RRULE:FREQ=WEEKLY`, no duplicate.
- Delete series in TT: active line detached.
- **Bug:** completing a recurring task in TickTick advances the series task and creates a completed occurrence task with `repeatTaskId`. Two completions of `REC-B weekly` appended two extra `- [x] REC-B … %%[ticktick_id:: …]%% ✅ 2026-12-17 📅 …` lines to the vault, despite `vaultImportEligibility` saying completed recurrence instances must not flood the vault.
- **Fix:** `VaultSyncCoordinator.syncVaultWithDatabase` skips `toAdd` for tasks where `isOpenTaskEligibleForVaultImport(task)` is false (completed/abandoned, `repeatTaskId`, deleted, NOTE). Existing vault lines still update normally.
- **Verify after fix:** completing `REC-C timed daily` in TickTick advanced the existing vault line to `📅 2026-12-21 ⏰ 09:00` and added **no** completed-occurrence line. Leftover completed occurrence stayed in Dexie with `file:""` (not added to vault; cleaned up).
- Regression test: `BUG-SYNC-SKIP-COMPLETED-IMPORT` in `src/test/synchronizationInner.integration.test.ts` (completed recurrence occurrence is not added to vault).
- Cleanup: all probe notes/tasks removed; TT active 708 (Inbox 663); local active 844; final sync no-op.
