# AF-PROJECT-MIGRATION — live pilot run, 2026-12-13

| Field | Value |
|-------|-------|
| Cases | `AF-PROJ-MIGRATE-CHILD`, `AF-PROJ-MIGRATE-STAGE`, `AF-PROJ-MIGRATE-INBOX`, `AF-PROJ-MIGRATE-IDEMPOTENT`, `AF-PROJ-NO-NOTE-MIRROR`, `AF-PROJ-NO-FLAT-DUPLICATE` |
| Status | **pilot pass** (migration applied once; a second command run found nothing) |
| Build | 2.0.102 + branch `feat/project-as-tag-migration`; `main.js` sha256 `78de2fe6…734b` (first migrated build) |
| Vault | `<pilot-vault>` |
| Runner | agent (`obsidian-cli eval` + `tickticksync-abyss:tts-migrate-project-as-tag` + modal click) |
| Fixture | `10 Projects/LIVE-MIGRATE-20261213-0845.md` |

## Fixture

Project note with `status: wip`, `description: migration live test`; one Synchronize created
marker `6b1e6395f73cb61882a8f446` in **Projects** (`6ae17a048f0871a7dbb8c89a`).

Legacy-shaped state created through the API:

| Task | Before |
|------|--------|
| `LEGACY CHILD` `6b1e63f3…f447` | `parentId` = marker, list **Projects**, tags `status/next`, `inbox` |
| `LEGACY ROOT WAITING` `6b1e63f5…f448` | list **nextAction**, tags `status/waiting`, `inbox` |

The project note got one line so the migration could read the stage symbol:

```md
- [!] LEGACY CHILD #obsidian %%[ticktick_id:: 6b1e63f3f73cb61882a8f447]%%
```

## Dry run and apply

Command palette: **Migrate projects to tags (one-time)**. Modal:

```
Migrate projects to tags
2 task(s) will be updated: 1 project child(ren) flattened, 2 list move(s), 0 tag-only change(s).
LEGACY CHILD — project-child, project-child:!, stage-tag:status/next, inbox-tag → nextAction
LEGACY ROOT WAITING — stage-tag:status/waiting, inbox-tag → waitingFor
[Migrate 2 task(s)] [Cancel]
```

Backup written before any write:
`.tickticksync/backups/project-as-tag-2026-12-13T09-23-25-963Z.json` (9.7 KB:
plan, project notes, affected task objects).

## Result after apply

| Task | After |
|------|-------|
| `LEGACY CHILD` | `parentId: null`, list **nextAction** (`…898`), tags **`project/live-migrate-20261213-0845`** |
| `LEGACY ROOT WAITING` | list **waitingFor** (`…bf6`), tags `[]` |
| Settings | `projectAsTagMigrationVersion: 1` in `data.json` |

Second command run: no modal, Notice “already migrated — nothing to change”.

## After Synchronize

Project note line (flat, no stage/inbox/mirror tags):

```md
- [!] LEGACY CHILD Z #obsidian #project/live-migrate-20261213-0845 %%[ticktick_id:: 6b1e63f3f73cb61882a8f447]%%
```

TickTick task tags: `obsidian`, `project/live-migrate-20261213-0845`; `parentId: null`.

Two adjacent defects were found and fixed during this run:

- **AF-PROJ-NO-FLAT-DUPLICATE** — a `project/<slug>` tag on the line was flattened to
  `project-<slug>` before the project filter, and the canonical tag was added again, so
  TickTick kept both. The tag mapping now leaves project tags hierarchical.
- **AF-PROJ-NO-NOTE-MIRROR** — a flat project task has no `parentId`, so the push path
  resolved the project note only from `parentId` and added a redundant `note/<slug>`
  mirror. It now resolves from `project/<slug>` too, and a stale mirror on the vault
  line is rewritten during the push.

## Real-vault dry run

After the fixture cleanup, the command was run again against the **real pilot vault**
(including project notes whose `ticktick_id` no longer exists in TickTick, e.g.
`101 Дача-Постройка-сарая.md`). The planner returned no entries and opened no modal:
no writes, no crash, broken notes left untouched. This also exercises
`AF-PROJECT-QUERY-LIVE` — the fixture note matched `#system/project and "10 Projects/"`,
got a marker and a flat child, with no `project:` routing.

## Cleanup

Deleted the two tasks and the marker; the test note was trashed. Leftover tags (no
tag-delete API): `project/live-migrate-20261213-0845`, `project-status/wip`.

## Caveats

- One migration run; the “second run finds nothing” check is the idempotence proof.
- The fixture used a manually added vault line; existing real project notes with legacy
  children were **not** exercised (the pilot’s pre-existing project markers have no
  matching TickTick tasks).
