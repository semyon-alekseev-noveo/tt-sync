# TickTick API golden fixtures

Sanitized payloads for the unofficial TickTick web-session client (`src/api`).
All ids, titles, tokens and cookies are synthetic; no live account data.

## Files

| Fixture | Shape |
|---|---|
| `batch-check-full.json` | `GET batch/check/0` full active snapshot (no `delete[]`) |
| `batch-check-delta.json` | `GET batch/check/{since}` delta with `update`, `add`, `delete` |
| `task-create-response.json` | `POST task` wrapped `{ ok, result }` |
| `batch-task-update-response.json` | `POST batch/task` response (`id2etag` / `id2error`) |
| `comments-get-list.json` | `GET .../comments` bare array |
| `comments-get-wrapped.json` | `GET .../comments` `{ result: { comments } }` |
| `comments-get-data.json` | `GET .../comments` `{ data: [...] }` |
| `comment-create-ok-result.json` | `POST .../comment` wrapped id |
| `comment-create-bare.json` | `POST .../comment` bare `{ id, title }` |
| `comment-create-result-only.json` | `POST .../comment` `{ result }` without `ok` |
| `comment-create-data-string.json` | `POST .../comment` string id in `data` |
| `comment-create-direct-numeric.json` | `POST .../comment` direct numeric `commentId` |
| `comment-create-numeric-id.json` | `POST .../comment` numeric `id` |
| `comment-create-ok-false.json` | `POST .../comment` `{ ok: false }` failure |
| `comment-create-data-numeric.json` | `POST .../comment` numeric `commentId` in `data` |
| `comment-create-missing-id.json` | `POST .../comment` 200 with no usable id |
| `comment-create-empty-200.txt` | `POST .../comment` empty HTTP 200 body |
| `comment-update-put-response.json` | `PUT .../comment/{id}` response |
| `projects.json` | `GET projects` array |
| `project-groups.json` | `GET batch/check/0` wrapped `projectGroups` |
| `project-sections.json` | `GET column/project/{id}` array |
| `tags.json` | `GET tags` array |
| `error-429.json` | rate-limit error body |
| `error-500.json` | server error JSON body |
| `error-html-500.txt` | HTML error page with `<title>` |
| `unparseable-200.txt` | 200 body that is not JSON |
| `session-signin.json` | `POST user/signon` response |
| `session-headers.json` | `set-cookie` response headers |

## Refreshing fixtures

When TickTick's web client or API changes:

1. Capture the response with Obsidian devtools (Network) or `dida-cli` web-api.
2. Remove tokens, cookies, emails, user ids and task text; replace ids with synthetic values.
3. Keep field names and JSON types exactly as TickTick sends them.
4. Update the fixture JSON and run `npx vitest run src/test/api`.
5. If a new shape appears, add a named fixture and a case in `src/test/api/ticktick.contract.test.ts`.

Use the helper in `src/test/api/fixtures.ts` (`fixture()` / `fixtureText()`) from tests.
