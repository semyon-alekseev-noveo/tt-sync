# TT wipe — Phase 1 probe results (2026-12-14)

Goal: prove the destructive API calls on throwaway objects before touching the 33 real lists / Inbox tasks.

## What was tested

Probe list `TTS-WIPE-PROBE-20261214` and `TTS-WIPE-PROBE2-20261214`, created via the plugin session.

| Step | Call | Result |
|---|---|---|
| Create list | `POST batch/project` with `add:[fullProjectObject]` | OK — list appears in `GET projects` |
| Create task | `POST task` (`api.addTask`) | OK — task gets an id |
| Complete task | `POST batch/task` update with `{status:2, completedTime}` | OK — appears in `completedInAll` |
| Delete one task | `POST batch/task` with `delete:[{taskId, projectId}]` | OK — gone from active and completed |
| Bulk delete 3 tasks | same `batch/task` with 3 `{taskId, projectId}` entries | OK — 0 remain in active and completed |
| Delete list | `POST batch/project` with `delete:[projectId]` (**array of strings**) | OK — list disappears |

## Key finding: project delete payload

- `delete: [{id, name}]` → **500 `unknown_exception`**
- `delete: [fullProjectObject]` → **500 `unknown_exception`**
- `delete: [{id}]` → 500
- **`delete: [projectId]` (string) → success** (`{id2etag:{}, id2error:{}}`)
- `DELETE /project/{id}` was not needed.

Also note: `api.getTask(id, projectId)` is unreliable after delete (may still return something); the truth is `batch/check/0` + `project/all/completedInAll`.

## Cleanup / leftovers

- No probe lists remain (`GET projects`).
- No `probe-` tasks remain in active or completed.
- Deleted tasks are kept in **Trash**: `GET /project/all/trash/pagination?start=0` returns `{tasks:[...], nextStart}` and still shows the probe tasks. Trash is not read by TTS, but Phase 2 acceptance should either empty it or explicitly record it as non-zero.

## Implications for Phase 2

1. Lists: delete in chunks (e.g. 5–10) via `batch/project` `delete:[ids]`; re-read `GET projects` after each chunk.
2. Inbox tasks: `batch/task` `delete:[{taskId, projectId}, …]` in chunks (bulk proven with 3; 50 is the plan).
3. Verify with `batch/check/0` (active) and `completedInAll?limit=5000` (completed), not with `getTask`.
4. Trash will accumulate everything deleted; decide on emptying before import.

## MCP status

MCP TickTick write remains unavailable (`create_project` → `authorization channel closed`). All probes used the plugin's authenticated session; MCP is read-only verification.
