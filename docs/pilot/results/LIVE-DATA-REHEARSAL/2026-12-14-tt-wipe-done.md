# TT wipe — Phase 2 results (2026-12-14)

Destructive wipe of the doubled TickTick account, done on the plugin session.
Pre-state: 33 lists, 290 active tasks, 2568 completed tasks, 1 group, 184 tags.
All 33 lists / 282 Inbox tasks removed; account is now effectively empty.

## What was done

### 1. Lists (33)

`POST batch/project` with `delete: [projectId, …]` (array of strings), chunks of 10:

| Chunk | Size | Result | Remaining lists |
|---|---|---|---|
| 1 | 10 | `id2error: {}` | 23 |
| 2 | 10 | `id2error: {}` | 13 |
| 3 | 10 | `id2error: {}` | 3 |
| 4 | 3 | `id2error: {}` | 0 |

After the lists: active = 122, completed = 160 — all in system Inbox `inbox130382745`.

### 2. System Inbox tasks (282)

`POST batch/task` with `delete: [{taskId, projectId}, …]`, chunks of 50; children before parents (depth sort):

| Chunk | Size | Errors |
|---|---|---|
| 1–5 | 50 each | 0 |
| 6 | 32 | 0 |

Result: active = 0, completed = 0.

### 3. Project group

`POST batch/projectGroup` with `delete: ['6b1f57258f08e60fe14eeb71']` → group gone.

### 4. Trash

- `batch/task` delete on a trashed item is a **no-op** (returns success, item stays).
- `DELETE /project/all/trash` → 404; `DELETE /project/all/trash/pagination` → 405;
  `DELETE /project/{pid}/task/{tid}` → 404.
- Cleared via the web UI (authenticated with the same plugin session):
  Trash → **Clear Trash** → **Confirm**. The web app then reports `trashTasks = 0`, `nextStart = -1`.

Note: the UI's internal clear-trash call was not captured as a public REST endpoint; if it is needed later, drive the UI or capture the network request.

## Post-wipe state

| Metric | Value |
|---|---|
| Lists (`GET projects`) | **0** |
| Lists (MCP `list_projects`) | only virtual `inbox` |
| Project groups | **0** |
| Active tasks | **0** |
| Completed tasks | **0** |
| Trash tasks | **0** (`nextStart = -1`) |
| Tags | 184 (not touched — per plan) |
| System Inbox id | `inbox130382745` |

## Notes

- Tags are account-level and were intentionally left in place. Before/after import compare them and remove residual test tags (`abyss-active`, `bug-listroot-prove-*`, etc.) if needed.
- Rollback is unchanged: wipe again (import is additive) and import `TickTick-pre-rehearsal-20261213-142223.csv`.
- Browser context is currently authenticated to ticktick.com (session cookie), which can be reused for the CSV import step.
