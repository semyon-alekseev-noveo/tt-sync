# TT pilot wiring — Phase 5 results (2026-12-14)

## Config applied (pilot vault)

| Setting | Value |
|---|---|
| `inboxID` | `inbox130382745` |
| `defaultProjectId` | `inbox130382745` |
| `defaultProjectName` | `Inbox` |
| `projectsListId` | `6b1f68c18f08e60fe150fa0c` (`Projects`) |
| `projectsListName` | `Projects` |
| `syncEnabled` | `false` |
| `checkPoint` | `0` |
| `syncedLists` | `Inbox`, `nextAction`, `Planned`, `Projects`, `someDay`, `KB` |
| `syncScopeFolders` | `90 Rehearsal/` |

## Import artifact fixed first

See `2026-12-14-tt-import-inbox-fix.md`: the imported regular `Inbox` list was merged into the system Inbox and deleted. Without this, TTS refused to cache projects because of duplicate list names.

## Local DB

- IndexedDB `Thinkpad-tts-testTickTickSync` deleted, plugin reloaded.
- Project cache rebuilt with `saveProjectsToCache()`:
  - **25 projects** total (24 regular + system Inbox)
  - Inbox entry: `inbox130382745`
  - no stale lists, no duplicate names
- Local tasks: **0**
- File metadata after Check: **639** files registered in the local DB

## Check sync cache

Run via `plugin.service.checkDataBase()` with `syncEnabled:false`; the orphan modal was auto-answered **Leave TickTick alone**.

| Result | Value |
|---|---|
| Orphan TT tasks (Add-to-vault candidates) | **105** |
| Vault marker ids → TT links missing | **0** |
| Vault marker ids → TT deletes | **0** |
| Vault `ticktick_id` markers after Check | **0** |
| Local tasks after Check | **0** |
| Modals left open | **0** |

Notes:
- Check registers markdown files in the local DB (file metadata). It did not write to TT or to markdown (markers still 0).
- The 105 orphans are active TT tasks in `syncedLists` with no vault line; they are **pull/Add candidates** for the first Synchronize, not deletions.

## State after Phase 5

| Side | State |
|---|---|
| TT | 24 lists + system Inbox; 121 active / 1960 non-open; unchanged by Check |
| Vault | 0 `ticktick_id` markers; 14 `system/project` notes |
| Local DB | 25 projects, 639 files, 0 tasks, checkPoint 0 |
| Sync | `syncEnabled:false`; no automatic sync |

## Rollback

`/home/sam/Downloads/TickTick-post-fix-20261214.csv` (2,081 rows, same list distribution as the source).
Remember: restoring this CSV recreates a regular `Inbox` list; repeat the Inbox merge fix afterwards.
