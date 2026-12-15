# TT import — Inbox artifact fix (2026-12-14)

## Problem

TickTick's CSV import cannot restore the system Inbox. It created a **regular list named `Inbox`** with all 150 Inbox rows; the real system Inbox (`inbox130382745`) stayed empty.

Impact on TTS:
- `saveProjectsToCache` injects the system Inbox into the project list and then rejects duplicate names via `FoundDuplicateListsModal` → project cache would not be saved.
- Two containers both named `Inbox` (one system, one regular) make list/stage resolution ambiguous.

## Fix

1. Moved all tasks from the regular `Inbox` list (`6b1f68c18f08e60fe150fa11`) to the system Inbox (`inbox130382745`) via `POST batch/taskProject`:
   - payload: `[{fromProjectId, toProjectId, taskId, sortOrder}]`
   - chunks of 50, `id2error: {}` every time
   - works for both active and completed tasks
2. Deleted the regular `Inbox` list via `POST batch/project`, `delete: [listId]`.

Result:
- 24 regular lists + system Inbox = 25 containers (same as the source CSV).
- Inbox now holds 63 active + 87 completed = 150 tasks.
- `GET projects` has no list named `Inbox`; no duplicate-name modal.

## Post-fix backup

`/home/sam/Downloads/TickTick-post-fix-20261214.csv`
- 2,081 rows, same per-list distribution and statuses as the 10-15 source (status 1 normalized to 2 by import).

Note: a CSV restore will repeat this artifact — after any future restore, move the regular `Inbox` list into the system Inbox again before wiring TTS.
