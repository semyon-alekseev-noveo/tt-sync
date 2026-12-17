# `syncEnabled: true` live soak (2026-12-17)

Pilot **Thinkpad-tts-test**, build **2.0.106** (`abyss-mapping` @ `7ec5f22`).
Deployed plugin assets: `main.js` `6767214b…`, `manifest.json` `dabb9970…` (2.0.106), `styles.css` `069cfc7b…`.
Rollback artifacts: snapshot `~/obsidian/_snapshots/pilot-pre-soak-20261217-153505.tgz`,
settings backup `data.json.bak-pre-soak-20261217-153505`.

Pilot settings during soak: `syncEnabled: true`, `automaticSynchronizationInterval: 0`
(no periodic timer — startup + reactive paths only), `startupSyncDelaySeconds: 30`,
`syncScopeFolders: ["00 Inbox/","10 Projects/","30 Tasks/","90 Rehearsal/"]`,
`syncedLists` unchanged, `onTickTickDeletion: "cancel"`, mass-delete guard on.

## 1. Startup full sync — pass ×2

- Baseline before soak: journal `2026-12-17.jsonl` = 10,632 lines; TT active 708;
  local rows 852 (714 status 0 + 138 status 2); `checkPoint` = `1797493853122`.
- Plugin reload #1 (with `syncEnabled: true`): startup full sync ran after the 30 s delay
  and advanced **both** cursors to `1797494892520`; `syncRunning` returned to `false`;
  journal stayed at 10,632 lines; no vault files modified; no notices or modals.
- Plugin reload #2: startup full sync advanced both cursors to `1797496935800`;
  journal stayed at 10,646 lines (cleanup records only); no notices or modals;
  counts unchanged: TT active 708, local 714 open + 138 completed.

## 2. Reactive sync — pass

Probe note `90 Rehearsal/ZZ-soak-reactive-probe.md`; no manual Synchronize was used
for these steps. Journal grew 10,632 → 10,642 lines (5 ops + 5 commit records), all
`obs->tt` for the two probe tasks.

| Path | Action | Result |
|---|---|---|
| `vault.modify` on non-active file (`EventHandlerService` modify → `fullTextNewTaskCheck`) | Created probe note, then appended `- [ ] SOAK reactive probe 20261217-1543` | TT task `6b239fc2e5ff15cab5bd86e0` created in Inbox (`inbox130382745`); marker + note tags written back automatically |
| `editor-change` debounce (5 s → `pushSettledActiveFile`, `identifiedOnly`) | Edited the marked line title to `…-1543-EDIT` in the open note | TT title updated to `SOAK reactive probe 20261217-1543-EDIT` automatically; no duplicate task |
| Line-settle create (`lineNumberCheck` → `lineSettledCheck` → `addNewTask`) | Added `- [ ] SOAK editor reactive 20261217-1551` in the editor and moved cursor off the line | TT task `6b23a027e5ff15cab5bd86e1` created in Inbox; marker + tags written back automatically |
| Reactive checkbox close (`checkboxEventhandler` click on rendered checkbox) | Clicked the checkbox for `6b23a027…` (with real MouseEvent coordinates) | Vault line → `- [x] …`; TT status `2`, `completedTime` recorded |
| Reactive checkbox reopen | Clicked the same checkbox again | Vault line → `- [ ] …`; TT status back to `0` |

Note: DOM `keyup` simulation reports `editor.hasFocus() === false` in the CLI context,
so the line-settle path was exercised by calling `lineNumberCheck()` with `lastLines`
set to the new task line (same handler invoked by the keyup/click event path).

## 3. Cleanup and post-soak checks — pass

- Deleted both probe tasks in TickTick (`deleteTask`), then `hardDeleteTasks`,
  `deleteFileMetadata` and removed `90 Rehearsal/ZZ-soak-reactive-probe.md`.
  Journal recorded the two `obs->tt delete` ops (10,642 → 10,646 lines).
- Manual delta Synchronize after cleanup: `{ ok: true }` (18.4 s, `write 0`);
  cursors at `1797496935800`; TT active 708; journal unchanged at 10,646 lines;
  no modal. The sync emitted pre-existing same-title skip notices for
  `Step 1/2/3` lines during the full metadata scan (`syncFilesPass` →
  `checkFileForNewTasks`), unrelated to the probe.
- No probe rows or files remain. Pilot left with `syncEnabled: true` and
  `checkPoint: 1797496935800`.

## Notes

- The pilot previously carried a stale `manifest.json` (2.0.96) matching the tracked
  `dist/manifest.json` in the repo; `npm run build` copies root `manifest.json`
  (2.0.106) into `dist/`, and that built manifest was deployed. `dist/manifest.json`
  was restored to HEAD after deployment.
- No code changes were needed for this soak.
