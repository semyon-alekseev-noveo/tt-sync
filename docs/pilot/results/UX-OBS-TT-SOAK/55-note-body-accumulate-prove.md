# 55 — BUG-NOTE-BODY-ACCUMULATE (#334) live prove ×2 + causal negative control (pilot)

| Field | Value |
|-------|--------|
| Gate | UX-OBS-TT-SOAK |
| Case | `BUG-NOTE-BODY-ACCUMULATE` / issue [#334](https://github.com/semyon-alekseev-noveo/tt-sync/issues/334) |
| Status | **live pass ×2 + causal negative control** (2026-12-05) |
| Plugin | tickticksync-abyss **2.0.99** manifest; `main.js` **hot-swapped** from the merged fix build (`abyss-mapping` @ `570eb4b`, `sha256 3768309c…c9689`) and loaded with `app:reload` |
| Vault | Thinkpad-tts-test (pilot only) |
| Runner | agent — `obsidian-cli` + `obsidian-cli eval` + `obsidian-cli command tickticksync-abyss:tts-sync`; TickTick read via the `ticktick` MCP `fetch` tool |
| Backup | `/tmp/opencode/pilot-backup/tts-test-pre-334-20261205.tgz` (65 MB, pre-run) |

## Why "Reset → Synchronize" was done as a full pull, not a Dexie wipe

The palette has no reset command; the only Reset control is a Settings button (`resetTasks`, `clearLocalSyncDatabase`), and the pilot Settings window is a separate popout that CLI automation cannot drive. A **full pull** was forced instead by setting the plugin session checkpoints to 0 (`tickTickRestAPI.checkpoint = 0`, `.api.checkpoint = 0`) before each run — all tasks are delivered as updates and go through `NewFileMap.updateTask` → `mergeAbyssBlock`, which is the path that appended copies. The stale-build control below shows this path reproduces the bug, so it is the right path.

## Fixtures

1. Main: task `6ae42373d07c7a23f9eed4e5` in `00 Inbox/abyss-active.md` — 4 in-region `- >` copies of `# Context / # Plan / Result Review` plus the classic `noteDelimiter` block (15 lines).
2. Sibling: `Linux Shell Scripting Tutorial` `6ae4237ad07c7a23f9eed500` — 3 URL copies plus a classic `-----` block.

TickTick source of truth stayed at **one** clean body before and after (verified with `ticktick_fetch`; the body text is unchanged).

## Runs

| # | Build loaded | Before (region / copies / classic) | Action | After (region / copies / classic) | Result |
|---|--------------|-----------------------------------|--------|-----------------------------------|--------|
| control | **stale module** — `disablePlugin`+`enablePlugin` does not re-read `main.js`; the old code stayed loaded | 97 / 4 / 15 | checkpoint 0 → Synchronize | 116 / **5** / 15 | **fail — reproduces the bug (grew one copy)**; old code proven loaded |
| 1 | fixed build after `app:reload` | 116 / 5 / 15 | checkpoint 0 → Synchronize | **19 / 1 / 0** | **pass** — body replaced, all duplicate copies and the classic block collapsed |
| 2 | same | 19 / 1 / 0 | checkpoint 0 → Synchronize | **19 / 1 / 0** | **pass** — no growth on the second full pull |

Sibling after run 1: region **1**, desc **1**, classic **0** (3 URL copies → 1).

## Integrity checks

- `00 Inbox/abyss-active.md`: **168** unique `ticktick_id`s before and after, **0 lost, 0 added**. The line-count drop is duplicate-region collapse only; the file's task line moved from 2331 to 894 as the collapsed bloat above it was removed.
- Scope folders `10 Projects/` + `30 Tasks/`: **28** unique ids before and after, 0 lost, 0 added.
- TickTick `6ae42373…`: one copy of the body, tags/status unchanged (`ticktick_fetch`).

## Notes

- The first (control) run is retained, not counted as a pass — this mirrors `52-…`, where the first hot-swap run failed on the stale pre-fix handler.
- The pilot `manifest.json` still reads `2.0.99`; only `main.js` was swapped. A release/BRAT update would carry the fix normally.
- The classic-dialect duplicate is dropped by design. A local edit that lived only in that old block is not re-pushed (the Abyss parser could not read it either); none was present in either fixture.
