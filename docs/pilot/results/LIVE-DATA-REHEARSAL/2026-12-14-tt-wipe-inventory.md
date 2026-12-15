# TT wipe — Phase 0 inventory (2026-12-14)

Read-only snapshot taken before wiping TickTick for the live-data rehearsal.
Raw JSON (full tag list, per-list ids): `/home/sam/Downloads/tt-wipe-20261214/tt-inventory-final.txt` (outside repo, no secrets).

## Account state (current, post-import)

| Metric | Value |
|---|---|
| Real Inbox id | `inbox130382745` |
| Lists (projects, excluding Inbox) | 33 |
| Project groups | 1 (`unused`, id `6b1f57258f08e60fe14eeb71`) |
| Active (open) tasks | 290 — of which Inbox: 122 |
| Completed tasks (all history) | 2568 — of which Inbox: 160 |
| Tags | 184 |
| Orphan tasks (projectId not in list set) | 0 active / 0 completed |

The 33 lists = 8 original + 25 imported from `TickTick-backup-2026-10-15.csv`. Import has duplicated the original GTD lists (same names, `6b1f…` ids).

### Original lists (`6ae17…`)

| List | id | Active | Completed |
|---|---|---|---|
| HappyBirthdays | `6ae17a048f0871a7dbb8c89c` | 7 | 81 |
| KB | `6ae17a048f0871a7dbb8c897` | 4 | 0 |
| nextAction | `6ae17a048f0871a7dbb8c898` | 2 | 49 |
| Planned | `6ae17a048f0871a7dbb8c899` | 9 | 270 |
| Projects | `6ae17a048f0871a7dbb8c89a` | 12 | 24 |
| someDay | `6ae17a048f0871a7dbb8c89b` | 9 | 23 |
| waitingFor | `6ae17b088f089b81ed044bf6` | 3 | 0 |
| WIP | `6ae17b048f08d4dece3b2fa1` | 1 | 0 |

### Imported lists (`6b1f…`, group `unused`)

| List | id | Active | Completed |
|---|---|---|---|
| physical environment | `6b1f57258f08e60fe14eeb72` | 0 | 3 |
| 2 | `6b1f57258f08e60fe14eeb77` | 0 | 4 |
| 4 | `6b1f57258f08e60fe14eeb7a` | 0 | 3 |
| 5 | `6b1f57258f08e60fe14eeb73` | 0 | 311 |
| 7 | `6b1f57258f08e60fe14eeb8b` | 0 | 1 |
| 9 | `6b1f57258f08e60fe14eeb76` | 0 | 4 |
| 10 | `6b1f57258f08e60fe14eeb74` | 0 | 4 |
| 11 | `6b1f57258f08e60fe14eeb8a` | 0 | 2 |
| 12 | `6b1f57258f08e60fe14eeb7c` | 0 | 12 |
| 13 | `6b1f57258f08e60fe14eeb75` | 0 | 3 |
| 14 | `6b1f57258f08e60fe14eeb7b` | 0 | 2 |
| 15 | `6b1f57258f08e60fe14eeb79` | 0 | 28 |
| 16 | `6b1f57258f08e60fe14eeb78` | 0 | 239 |
| 17 | `6b1f57258f08e60fe14eeb8c` | 0 | 47 |
| 18 | `6b1f57258f08e60fe14eeb87` | 0 | 23 |
| 19 | `6b1f57258f08e60fe14eeb89` | 0 | 345 |
| 20 | `6b1f57258f08e60fe14eeb8d` | 0 | 13 |
| 21 | `6b1f57258f08e60fe14eeb8e` | 0 | 401 |
| HappyBirthdays | `6b1f57258f08e60fe14eeb98` | 7 | 79 |
| Inbox | `6b1f57258f08e60fe14eeb99` | 63 | 87 |
| KB | `6b1f57258f08e60fe14eeb90` | 3 | 0 |
| nextAction | `6b1f57258f08e60fe14eeb94` | 2 | 49 |
| Planned | `6b1f57258f08e60fe14eeb95` | 9 | 254 |
| Projects | `6b1f57258f08e60fe14eeb96` | 28 | 24 |
| someDay | `6b1f57258f08e60fe14eeb97` | 9 | 23 |

### System Inbox

| List | id | Active | Completed |
|---|---|---|---|
| INBOX (system) | `inbox130382745` | 122 | 160 |

## Backup verification

| Backup | Data rows | Lists | Status 0 (open) | Status 2 (completed) | Status -1 (abandoned) | Other |
|---|---|---|---|---|---|---|
| `TickTick-pre-rehearsal-20261213-142223.csv` | 775 | 9 | 169 | 577 | 29 | — |
| `TickTick-backup-2026-10-15.csv` | 2081 | 25 | 121 | 1924 | 30 | 6 × status `1` |

Notes:
- 10-15 backup folders: empty 636 rows, `unused` 1445 rows.
- Restore target after wipe: 25 lists, 2081 rows, ~1924 completed.
- CSV `taskId`/`parentId` are row indexes → restored ids will be new; matching only by title.

## Wipe target (Phase 2)

1. Delete all 33 lists (their active + completed tasks go with them).
2. Delete system Inbox tasks: 122 active + 160 completed.
3. Leave the system Inbox itself in place.
4. Tags (184) are not deleted in this pass.

## Access / tooling check

- Plugin session works: `app.plugins.plugins['tickticksync-abyss'].tickTickRestAPI.api`.
- `GET projects`, `GET batch/check/0`, `GET project/all/completedInAll/?limit=5000`, `GET tags`, `GET project groups` all readable.
- MCP TickTick write is currently unavailable (`create_project` → `authorization channel closed`); MCP remains the verifier.
