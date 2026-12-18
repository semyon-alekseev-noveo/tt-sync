# Template task cleanup in pilot (2026-12-17)

Owner request: remove in Obsidian all pulled/template tasks `Step 1/2/3` and `1/2/3`
from the pilot vault **Thinkpad-tts-test**.

Snapshot before cleanup: `~/obsidian/_snapshots/pilot-pre-template-cleanup-20261217-171156.tgz`.
Settings backup: `data.json.bak-pre-template-cleanup-20261217-171156`.
Removed-lines audit log: `~/obsidian/_snapshots/pilot-template-cleanup-removed-20261217-171156.tsv`.

## Inventory before cleanup

- TickTick active 708, of which **501 template tasks** in Inbox (`inbox130382745`):
  - `Step 1` 166, `Step 2` 167, `Step 3` 167 (500 total);
  - `1` 1 (in `30 Tasks/301 Noveo_tasks/fondation-sf-2827-strapi-v5.md`).
- Local cache 852 rows (714 status 0 + 138 completed), of which **504 template rows**
  (501 live + 3 already-deleted `1/2/3` tombstones with empty file).
- Vault: **556 checkbox lines** in **180 files** matching exact titles:
  - `Step 1` 176, `Step 2` 177, `Step 3` 177 (530 total);
  - `1` 9, `2` 8, `3` 9 (26 total);
  - breakdown: 501 marked active, 52 unmarked template placeholders (`.md`, 2 task notes,
    7 archive notes with duplicate `## Subtasks`, 8 `40 KB/42 Resources` notes with
    `- [ ] 1/2/3` under Active Zone), 3 detached `- [-] 1/2/3` in
    `10 Projects/дом-подключение-посудомойки.md`.

## Actions

1. Set `syncEnabled: false` in pilot `data.json` and reloaded the plugin to pause
   reactive/startup writes.
2. Deleted **501** template tasks in TickTick via `batch/task` `delete` in chunks
   (100 each; `id2error` empty); active tasks 708 → 207.
3. Removed **556** matching checkbox lines from **180** vault files with an audit TSV.
   Only checkbox lines with exact titles `Step 1/2/3` or `1/2/3` were removed; plain
   non-checkbox template bullets (`- 1/2/3` under «Свежие инсайты») were left untouched.
4. Hard-deleted **504** template rows from the local task cache (including the 3 old
   tombstones). Remaining local rows: 348 (210 status 0, of which 207 live and 3 unrelated
   tombstones; 138 completed).
5. Restored `syncEnabled: true`, reloaded the plugin, waited for the startup full sync.

## Verification

- Startup full sync completed with no journal change (`2026-12-17.jsonl` stayed at
  10,646 lines), both cursors advanced to `1797502348028`, `syncRunning: false`.
- TickTick active 207, template tasks in TickTick 0; local template rows 0.
- Vault matching checkbox lines 0; removed-lines log 556 rows.
- No notices, no modals; pilot left `syncEnabled: true`, `checkPoint: 1797502348028`.

## Obsidian metadata cache / Abyss Tasks view

Edits made directly on disk did not update Obsidian's cached `TFile.stat` / metadataCache
in the running window, so the Abyss Tasks view still rendered the old `Step 1/2/3` tasks
for `#note/don-112`. Refreshed `f.stat` from `vault.adapter.stat` and called
`metadataCache.computeFileMetadataAsync(f)` for every changed markdown file (167 files
updated, 0 remaining stat mismatches). Abyss Tasks then showed `#note/don-112` as
`No tasks` and the `note` tag count dropped from 586 to 85.
