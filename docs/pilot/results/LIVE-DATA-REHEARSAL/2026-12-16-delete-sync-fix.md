# Project marker deletion didn't sync — cursor fix and live recovery (2026-12-16)

Pilot **Thinkpad-tts-test**, plugin build with this fix deployed to the pilot
plugin folder (`main.js.bak-pre-fullsync-delete-20261216` kept).

## Symptom

Owner deleted in TickTick:

- markers `6b1f68c18f08e60fe150fa50` (`Гоша - школа`) and `6b21ed6d53b03acab56c9e73` (`дом-подключение-посудомойки`)
- tasks `6b21ed9a53b03acab56c9e81` / `…e82` / `…e83` (`1`, `2`, `3`)

Pressed Synchronize in Obsidian → nothing changed in the vault.

## Root cause

1. Manual Synchronize runs a **delta** (`synchronization(false, 'manual')`), not a full sync.
   Previous runs were full syncs, which advanced only `lastFullSync`; `lastDeltaSync` stayed `0`.
   The first delta therefore called `getUpdatedTasks(0)` — the active snapshot, with **empty `delete[]`** —
   and then advanced `lastDeltaSync` past the deletions. Subsequent deltas could no longer see them.
2. `ProjectSchemeService.run` treated a soft-deleted marker (`deleted: 1` returned by `getTaskById`)
   as a live project parent.

## Fix

- New `src/sync/pullDelta.ts`:
  - delta cursor falls back to `lastFullSync` when `lastDeltaSync` is `0`;
  - full sync fetches the delta from the previous cursor (`max(lastFullSync, lastDeltaSync)`) in addition
    to the `0` snapshot and merges/dedupes its `delete[]` into the pull.
- `src/sync/pull.ts`: full sync advances **both** `lastFullSync` and `lastDeltaSync`.
- `src/sync/deletionGuardRun.ts`: uses the same cursor/helper so the guard and pull share one fetch.
- `src/services/ProjectSchemeService.ts`: skip `deleted: 1` markers as live parents; project notes are
  never deleted (ABYSS model), so the note stays with its stale `ticktick_id` frontmatter.
- Tests: `src/test/pullDelta.test.ts`, `src/test/pull_field_mapping.test.ts`,
  `src/test/synchronizationInner.integration.test.ts` (`BUG-FULLSYNC-DELETE-CURSOR`),
  `src/test/tpIdleByIdZero.test.ts`.

## Live recovery on pilot

Rollback snapshot: `~/obsidian/_snapshots/pilot-pre-delete-recovery-20261216-112448.tgz`.

1. Reset Dexie `lastDeltaSync` from `1797394160755` to `lastFullSync` (`1797386182632`).
2. Manual Synchronize: `{ok:true}` ~6.7 s; journal `2026-12-16.jsonl` 600 → 612 lines.
   `10 Projects/дом-подключение-посудомойки.md` detached the 3 deleted tasks:
   ```md
   - [-] 1 #obsidian #project/дом-подключение-посудомойки %%tt-detached%%
   - [-] 2 #obsidian #project/дом-подключение-посудомойки %%tt-detached%%
   - [-] 3 #obsidian #project/дом-подключение-посудомойки %%tt-detached%%
   ```
   Dexie: marker/task rows `deleted:true`, `file:""`; 147 total / 142 active.
3. Repeated manual Synchronize: `ok`, ~6.5 s, no new journal entries, hashes unchanged.
4. Full sync: `ok`, ~7.1 s, both cursors at `1797394160755`, no journal entries, hashes unchanged.

Project notes `Гоша - школа.md` and `дом-подключение-посудомойки.md` remain with their old
`ticktick_id` frontmatter (marker deletion unsupported; note is never deleted).

## Validation

- `npx vitest run` → **1137 passed / 161 files**
- `npm run check:cycles` → OK (56 allowlisted)
- `npm run check:sizes` → OK
- `npm run build` → OK
