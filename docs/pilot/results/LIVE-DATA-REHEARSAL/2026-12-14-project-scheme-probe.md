# Project scheme probe — marker + flat tasks (2026-12-14)

## Setup

- Dedicated TT list `ProjectsTest` (`c6ca5d830a46b7ea57e5386e`), no legacy markers.
- One probe note `10 Projects/PROJECT-SCHEME-PROBE.md` (`system/project`, status `🟢 In Progress`, `description: Probe description from Obsidian`, Active Zone with `!` and `=` tasks).
- Real project notes moved temporarily to `95 Parked/10-Projects-original/`; `10 Projects` contained only the probe.
- `projectSchemeEnabled:true`, `projectsListName:"ProjectsTest"`, `syncedLists:["ProjectsTest"]`, `newTasksFile:""`, `syncNotebook:false`, DB reset/checkPoint 0.

## Result

| Object | State |
|---|---|
| Marker task | `PROJECT-SCHEME-PROBE` in `ProjectsTest` |
| Marker tags | `obsidian`, `project`, `project/project-scheme-probe`, `project-status/in-progress` |
| Marker desc | `Probe description from Obsidian` |
| Probe note | frontmatter `ticktick_id` set; Active Zone lines carry `#obsidian #project/project-scheme-probe` + `%%[ticktick_id]%%` |
| Flat task `!` | `probe next action` → `nextAction`; tags `obsidian`, `project/project-scheme-probe`; no `parentId`; no `note/*` |
| Flat task `=` | `probe planned` → `Planned`; same tags; no `parentId` |
| TT active / completed | 135 / 1960 |
| TT creates/deletes in final run | 0 / 0 |
| Files touched in final run | none (only marker metadata update) |
| Baseline tag churn | none (final run) |

`10 Projects` contains only the probe note. Legacy `Projects` list (28 active markers/subtasks) was not in `syncedLists` and was not touched.

## Findings

1. **Marker metadata is two-pass.** The first sync creates the marker with only `project` + `obsidian`; `project/<slug>`, `project-status/*` and `desc` are applied on the next sync. Acceppable as eventual consistency, but worth documenting or fixing to one pass.
2. **BUG-PROJ-DESC-CACHE (probe)**: when the note is created outside Obsidian, `metadataCache` is stale; the first project sync treated `description` as empty and wrote `description: ""`. Setting the property through Obsidian and re-syncing fixed it. Externally created project notes are at risk.
3. **Long tag alias**: an orphan `project-project-cheme-probe` tag appeared alongside `project/project-scheme-probe`; it was removed. Investigate whether this is TickTick tag normalization for long/slash names.
4. No `note/<slug>` tag is emitted for project tasks — matches the project-as-tag model.
5. Real legacy projects were not migrated: this probe validates the mechanics only.

## Cleanup path

- Delete probe tasks (`PROJECT-SCHEME-PROBE`, `probe next action`, `probe planned`) and `ProjectsTest` list.
- Delete `10 Projects/PROJECT-SCHEME-PROBE.md`.
- Restore `95 Parked/10-Projects-original/*` to `10 Projects`.
- Remove `project/project-scheme-probe` tag; keep config for the real migration plan.
