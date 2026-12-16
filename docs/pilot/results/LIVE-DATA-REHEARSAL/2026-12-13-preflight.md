# LIVE-DATA-REHEARSAL — preflight 2026-12-13

| Field | Value |
|---|---|
| Build | `tt-sync/abyss-mapping` @ `c877c9f`; pilot plugin 2.0.102 |
| Main vault | `/home/sam/obsidian/Thinkpad` — **read-only**, unchanged (manifest diff empty) |
| Pilot (new) | `/home/sam/obsidian/Thinkpad-tts-test` — 639 `.md`, 0 `ticktick_id` |
| Old pilot | `/home/sam/obsidian/Thinkpad-tts-test.pre-rehearsal-20261213-142223` |
| Snapshot | `/home/sam/obsidian/_snapshots/pilot-pre-reset-20261213-142129.tgz` |
| Fresh TT backup | `/home/sam/Downloads/TickTick-pre-rehearsal-20261213-142223.csv` |
| Restore source | `/home/sam/Downloads/TickTick-backup-2026-10-15.csv` |

## Done

- Fresh CSV export of the current TT account (8 lists, 270 DB rows / 171 open) before any change.
- Full tar snapshot of the old pilot.
- Pilot replaced by the main vault data; `.obsidian` kept from the pilot.
- Only one active project note left in `10 Projects` (`119 Дача дом ремонт.md`); the rest are in
  `90 Rehearsal/projects-unused/`. `90 Rehearsal/SAMPLE.md` has 11 real checkbox lines.
- Abyss: `taskFilePath 90 Rehearsal/abyss-active.md`, inbox `untagged`,
  `membershipQuery #system/project and "10 Projects/"`, `createFolder 10 Projects`.
- TTS: `syncEnabled:false`, `abyssTasksFormat:true`, `syncedLists`
  `Inbox/nextAction/Planned/Projects/someDay/KB`, `syncScopeFolders ["90 Rehearsal/"]`,
  `statusListMappings` ` / ! = ~`, comments API **off**, `onTickTickDeletion:'cancel'`,
  `defaultProjectId`/`inboxID` empty, `checkPoint:0`.
- Local IndexedDB `Thinkpad-tts-testTickTickSync` deleted; plugin reloaded; `loadAllLocalTasks()` = 0.
- Main vault manifest compared after every step: unchanged.

## Waiting on

Owner: restore `Downloads/TickTick-backup-2026-10-15.csv` in the logged-in TickTick app/web.
This replaces the current account data; the fresh backup above is the rollback point.

After restore:
1. verify counts/lists/parents (expected 25 lists, ~2081 rows, ~1924 completed);
2. set `defaultProjectId`/`inboxID` to the restored Inbox;
3. `Check sync cache` (read-only), then the first Synchronize on `90 Rehearsal` only.

## Rollback

- Pilot: untar the snapshot (or restore the old folder).
- TT: restore `TickTick-pre-rehearsal-20261213-142223.csv`.
- Main vault: untouched.
