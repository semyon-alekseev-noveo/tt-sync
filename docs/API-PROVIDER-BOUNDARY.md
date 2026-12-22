# API provider boundary (ARCH-7, #373)

The TickTick integration is split into narrow capability ports, one web-session
adapter per capability, and a thin `TickTickRestAPI` facade.

## Layers

| Layer | Files | Responsibility |
|---|---|---|
| Capability ports | `src/providers/ports.ts` | `TaskProvider`, `ProjectProvider`, `CommentProvider`, `SessionProvider`, composite `TickTickClient`, narrow `ServiceApi` |
| Web-session client | `src/api/index.ts` + `src/api/tickHttp.ts` + `src/api/taskComments.ts` | raw TickTick HTTP/JSON, cookies, sign-in, request/response parsing |
| Capability adapters | `src/providers/ticktick/adapters.ts` | map raw `Tick` methods to typed capability methods; normalize failures |
| Factory | `src/providers/ticktick/index.ts` | `getTickProviders()`, `getTickClient()`, `createTickTickClient()` over the existing singleton `Tick` |
| Facade | `src/services/TicktickRestAPI.ts` | public methods used by sync/services; Obsidian notices, date holders, settings persistence, repository hooks |
| Consumers | `src/services/**`, `src/sync/**` | depend on capability ports / `TickTickRestAPI`, never `@/api` directly |

The guard `src/test/archApiBoundary.test.ts` enforces that only `src/api/**`
and `src/providers/**` import `@/api` or `@/api/index`.

## Capability relations

- `TickTickRestAPI` owns the raw client (`api`) and rebuilds its adapters when
  `api` is replaced (login/base-url change). `checkpoint` is forwarded to the
  task adapter.
- `TickTickClient` is the composite view (`Session + Task + Project + Comment`)
  returned by `getTickClient()`. `TickTickService.api` uses the narrower
  `ServiceApi` (login, projects/groups/tags, sort order, checkpoint, lastError).
- `ProjectProvider` covers projects, project groups, sections and tags (the web
  session groups all of them).
- `CommentProvider` covers comments only; callers treat `getTaskComments`
  returning `null` as "remote state unknown" and fail closed.
- `moveTaskParent` receives an optional `loadTaskById` hook from the facade so
  the old parent's `childIds` are still updated in the local repository.

## Error semantics

- Raw `Tick` methods usually return `null` / `[]` / `false` on HTTP/network
  failure and record `lastError = { operation, statusCode, errorMessage }`.
- `TaskProvider.getUpdatedTasks` throws `TickTickPullError` when the delta
  cannot be read; the checkpoint is not advanced. Callers must not treat this
  as an empty change set.
- `TaskProvider.createTask` maps `null` and `[]` responses to `null`; the
  facade shows a `Notice` with `lastError` details.
- `CommentProvider.getTaskComments` returns `null` for unknown/unparseable
  responses (not `[]`), so comment sync never mass-deletes on a failed GET.
- `CommentProvider.addTaskComment` falls back to the client-generated id on
  empty HTTP 200 bodies; missing ids are still reported as `null` by the parser.
- `TaskProvider.getAllTasks` uses checkpoint `0` with `persistCheckpoint=false`
  (`BUG-CHECK-CACHE-CHECKPOINT`); the sync cursor is restored afterwards.
- 429 responses are mapped to a rate-limit `lastError`; 500/HTML/unparseable
  bodies are recorded on `lastError` and fail closed.

## Adding an endpoint

1. Add the raw request method to `Tick` in `src/api/index.ts` (or a small
   helper under `src/api/`), using `makeRequest`/`tickMakeRequest`.
2. Add the typed method to the matching capability interface in
   `src/providers/ports.ts`.
3. Implement it in the matching adapter in
   `src/providers/ticktick/adapters.ts` and expose it on the composite client.
4. If services/sync need it, add a facade method in
   `src/services/TicktickRestAPI.ts`; do not call raw `Tick` from consumers.
5. Add a sanitized fixture in `src/test/fixtures/ticktick/` and a contract case
   in `src/test/api/ticktick.contract.test.ts` (plus adapter coverage in
   `src/test/providers/ticktickAdapters.test.ts` when mapping is non-trivial).

## Adding a second provider

1. Implement the capability interfaces from `src/providers/ports.ts` in a new
   adapter module (official Open API vs web session are transport details
   hidden behind the ports).
2. Add a factory that returns the same `TickTickProviders`/`TickTickClient`
   shape.
3. Inject that provider set into `TickTickRestAPI` (or a new facade) without
   changing sync phases, services or `SyncOrchestrator`.
4. Run the existing contract and harness tests against the new adapter.

Runtime multi-provider selection is intentionally out of scope for this step;
the boundary makes it possible without touching sync logic.
