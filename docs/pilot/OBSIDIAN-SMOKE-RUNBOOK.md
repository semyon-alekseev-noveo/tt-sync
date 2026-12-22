# Obsidian runtime/pilot smoke runbook (QA-6 #380)

Repeatable, scripted smoke harness for Obsidian-runtime paths that unit tests do not
cover: reactive create/update/complete/reopen, `metadataCache`/`TFile.stat` refresh after
external vault writes, `syncEnabled` disk reconcile + reload/startup no-op, and
modal/confirmation cancel paths.

**Pilot vault only.** Never run against the main `Thinkpad` vault. The script refuses
`Thinkpad` by basename and requires `--confirm-pilot`. It never prints tokens, passwords,
cookies or absolute personal paths.

## Prerequisites

- Obsidian is running with the **pilot** vault open (`<pilot-vault>`).
- `obsidian-cli` is on `PATH` and can target the pilot vault.
- The plugin under test is installed in the pilot vault (e.g. `tickticksync-abyss`).
- A vault backup exists before a manual reactive/modal pass (runbook §Rollback).

## Run

```bash
# Read-only state check (default dry-run)
node scripts/obsidian-smoke.mjs \
  --vault <pilot-vault> --confirm-pilot \
  --groups plugin

# Automated safe run: plugin state + metadata probe + syncEnabled disk reconcile
node scripts/obsidian-smoke.mjs \
  --vault <pilot-vault> --confirm-pilot \
  --mode run --groups plugin,metadata,sync-control \
  --out docs/pilot/results/OBSIDIAN-SMOKE/<date>-run.md

# Optional plugin reload proof (sets syncEnabled=false on disk first, restores after)
node scripts/obsidian-smoke.mjs \
  --vault <pilot-vault> --confirm-pilot \
  --mode run --groups plugin,reload \
  --out docs/pilot/results/OBSIDIAN-SMOKE/<date>-reload.md

# Print manual checklists alongside automated checks
node scripts/obsidian-smoke.mjs \
  --vault <pilot-vault> --confirm-pilot \
  --groups plugin,metadata,sync-control,reactive,modals,reload
```

`TTS_SMOKE_VAULT=<pilot-vault>` can replace `--vault`. There are **no** machine-local
default paths (#33). `--vault-name` overrides the Obsidian CLI vault name (defaults to
the basename of `--vault`).

## What is automated

| Group | Mode | Checks |
|---|---|---|
| `plugin` | dry-run/run | plugin loaded, manifest version matches installed build, `settingsReady`, `serviceInitialized`, `eventHandlerRegistered`, safe settings summary (no secrets), capability profile |
| `metadata` | `--mode run` | creates `TTS-Smoke/smoke-<ts>.md` via Obsidian API, writes the file **directly on disk**, polls until `TFile.stat.mtime`, `metadataCache.getFileCache` headings/listItems and `vault.read` all reflect the external write; deletes the probe in `finally` |
| `sync-control` | `--mode run` | backs up `data.json` to OS temp, sets disk `syncEnabled=false`, calls `onExternalSettingsChange()`, verifies memory `syncEnabled=false`, calls `scheduledSynchronization(false,'scheduled')` (must return `{ok:true}` without network), restores `data.json` byte-for-byte and verifies memory back on |
| `reload` (optional) | `--mode run` | backs up `data.json`, sets disk `syncEnabled=false` before reload (so startup sync is skipped), runs `obsidian-cli plugin:reload`, waits for `settingsReady` + `eventHandlerRegistered`, verifies version and `syncEnabled=false`, restores backup |

The script exits non-zero if any automated group fails. Evidence markdown is written with
`--out` (vault name, manifest version, `main.js` sha256 prefix, safe data summary, group
results, manual checklist template).

## Manual checklist (exact steps)

Use only on `<pilot-vault>`. Record each row pass/fail/not-run in the evidence file.

### 1. Reactive create / update / complete / reopen

1. Confirm Sync Control master switch is ON and token is present.
2. Create/open an in-scope note; add `- [ ] TTS smoke reactive create`; pause >5 s
   (editor-change debounce). Confirm one TickTick task is created with a `ticktick_id`
   marker; no duplicate.
3. Edit the title; pause >5 s; confirm TickTick title updates and no duplicate is created.
4. Click the checkbox in the editor; confirm TickTick task completes.
5. Uncheck the checkbox; confirm TickTick task reopens.
6. From an Abyss view (no `editor-change`), modify the line via `vault.modify`; confirm the
   1.2 s debounce pushes.
7. Click a `.task-list-item-checkbox` DOM element while the editor has focus; confirm the
   checkbox-click path runs. Repeat without editor focus; confirm it does not.
8. Delete the probe task line; run manual Synchronize; confirm the delete confirmation
   appears only then (not while editing).

### 2. metadataCache / `TFile.stat` refresh

1. Write a heading and list item into an Abyss Tasks/project note directly on disk.
2. Wait for the Obsidian watcher; confirm the Abyss Tasks view shows the new heading/list
   without restarting the plugin.
3. Confirm `TFile.stat.mtime` and `metadataCache.getFileCache` reflect the external write
   (automated by `metadata` in `--mode run`).

### 3. Sync control

1. Turn «Enable automatic and reactive sync» OFF in Settings; confirm `data.json`
   `syncEnabled=false`.
2. Hand-edit `data.json` `syncEnabled=false` while memory is ON; trigger a reactive edit;
   confirm no TickTick write (disk reconcile).
3. Reload the plugin / restart Obsidian while `syncEnabled=false`; confirm no startup sync
   and settings remain intact.
4. Turn `syncEnabled` back ON; confirm scheduled/reactive paths resume; manual Synchronize
   still works while OFF.

### 4. Modals / confirmations

1. Create 11+ synced tasks, delete them in the vault, run Synchronize; confirm the
   mass-delete guard modal shows count and human reasons.
2. Choose Cancel / Don’t delete; confirm TickTick tasks remain.
3. Open Check sync cache → trigger orphan modal → choose Leave TickTick alone (Cancel);
   confirm no Add/Delete.
4. Trigger Sync discrepancies Confirm with id+filePath rows; choose Rebind; confirm no
   TickTick delete. Repeat with Cancel.
5. Press Esc on each modal; confirm it behaves as Cancel and does not silently proceed.

### 5. Upgrade / reload isolation (optional)

1. Back up pilot `data.json`; run `obsidian-cli vault=<pilot> plugin:reload id=<plugin-id>`
   (or `--groups reload` in `--mode run`).
2. Confirm manifest version matches build, `settingsReady=true`, `syncedLists` /
   `statusListMappings` / `tagListMappings` intact, `syncEnabled` unchanged.
3. Confirm no startup sync while `syncEnabled=false`; restore backup if needed.

## Cleanup / rollback

- Probe note: `TTS-Smoke/smoke-*.md` is deleted in `finally`; the `TTS-Smoke/` folder is
  removed if the harness created it. If interrupted, delete any remaining probe files.
- `data.json`: the script backs up to the OS temp dir and restores the exact bytes after
  `sync-control` / `reload`. If interrupted, restore `data.json` from that temp backup or
  the vault backup, then reload the plugin.
- Plugin reload: if you installed a test build temporarily, restore the original
  `main.js` / `manifest.json` and run `obsidian-cli vault=<pilot> plugin:reload id=<id>`.
- Never run the harness on the main vault; the script refuses `Thinkpad` by name.

## Evidence

Save reports under `docs/pilot/results/OBSIDIAN-SMOKE/` with:
`<date>-<mode>.md` (or `INDEX.md` updated). Include manifest version, `main.js` sha256
prefix, vault placeholder, automated group results, manual checklist ticks, and cleanup
confirmation. First recorded dry run:
[`results/OBSIDIAN-SMOKE/2026-12-22-dry-run.md`](results/OBSIDIAN-SMOKE/2026-12-22-dry-run.md).
