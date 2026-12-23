# Project layers — identity, filter tags, GTD stage (#243)

Project-related settings in TickTickSync are **complementary layers**, not competing
modes. There is no “parent vs tags-only” switch: the parent scheme is the identity /
hierarchy source of truth, and tags beside it are filters or stamps.

| Layer | Setting | Role | Not |
|-------|---------|------|-----|
| Identity / hierarchy | `projectSchemeEnabled` (+ projects folder, projects list, template) | Project note ↔ **parent task** in the projects list; project children route to the project note. | Not controlled by `proj/` tags or GTD stage. |
| Parent stamp tags | `projectTaskTags` (default `project`, `obsidian`) | Tags written on **parent project create** only. | Not the child membership tag, not a user-facing mode switch. |
| Source filter tags | `syncNoteContextTags` + `abyssTasksFormat` | `note/<slug>` and `proj/<slug>` annotations on tasks for filter views; stripped on pull. | Filter metadata only — does **not** create or replace parent tasks. |
| GTD stage | `tagListMappings` + `gtdStageVia` (`list` / `tag`) | Routes a task to a TickTick list (or tag in tag mode). | Not project identity; for project children the parent scheme wins. |
| Legacy path → list | `projectMappings` | Default TickTick list for notes without a scheme link. | Superseded for scheme-linked notes; still applies to other scoped notes. |
| Upstream “project” | `SyncProject`, `keepProjectFolders` | TickTick list filter / stub folders. | Different concept from a vault project note. |

## Rules

- A child task may legitimately carry both `parentId` (identity) and `proj/<slug>`
  (filter). That is not a mode conflict.
- `project/<slug>` on a task is canonical project-membership tag in the flat model;
  `proj/<slug>` is the source filter mirror. They are different tags with different jobs.
- Stage selects a list/tag; it never changes project membership. For a project child,
  the parent task / Projects list wins.
- `projectMappings` is not the project scheme. Scheme-linked notes ignore it; notes
  outside the scheme still use it as their default list.

## Settings copy

The Settings UI states these roles directly:

- **Project scheme** describes identity + hierarchy and names `projectTaskTags` vs
  `proj/<slug>`.
- **Source filter tags (`note/` / `proj/`)** says the tags work alongside the scheme
  and do not replace parent tasks.
- **GTD stage — not project identity** is visually separated from the project scheme
  block.
- **Project mapping** explains it is the default list for notes without the project
  scheme.
