# Subtasks — Abyss Tasks vs TickTickSync (investigation, 2026-12-14)

Scope: does Abyss Tasks support subtasks, and does the current TTS (Abyss fork)
implementation support them? Facts below come from the installed Abyss bundle
(`abyss-tasks` 2.3.2) and the fork sources; no behaviour was changed.

## 1. Abyss Tasks: subtasks are first-class

The bundle's task model carries `subtasks: [...]` recursively. A subtask reference is
`{ type: "subtask", ref: { …, parent: <task|subtask>, relativeLine, originalBlock } }`
and every subtask node has the same fields as a root task: `statusSymbol`, `planning`
(dates), `tags`, `dependsOn`, `comments`, `timeEntries`, `presentation`, `source`.

The command set includes `create`, `reparent-task`, `promote-subtask`, `reorder-subtask`,
`start-tracking`, `stop-tracking`. Nesting is derived from the Markdown list structure
(indentation / relative line), not from a separate database.

So: **yes, Abyss works with subtasks; each subtask is the same task entity with all
metadata, just attached to a parent and rendered indented.**

## 2. TickTickSync: subtasks are supported for ordinary tasks

- Parse: `NewFileMap.computeParentId()` walks preceding task lines and takes the nearest
  one with **smaller indentation** that already has a `ticktick_id`; that id becomes the
  child's `parentId`. `convertToTask()` passes it to TickTick on create/update.
- Pull: task ordering keeps hierarchy (`taskSort.flattenHierarchy`); new child lines are
  inserted after the parent with tabs (`NewFileMap.parentLineIdxForInsert`).
- Sibling order: `pushSubtaskOrder()` / `pullSubtaskOrder()` map line order ↔ TickTick
  `sortOrder`; `reorderLinesBySortOrder` moves the whole subtree with its line.
- Delete: `descendantsOf()` removes/reverts children together with a deleted parent.

## 3. Project-as-tag model deliberately flattens project children

`ProjectSchemeService.isParentId()` drives two guards:

- `convertToTask()` drops `parentId` when the parent is a **project marker**
  (`projectScheme.isParentId(parentId)`) — project tasks are flat by design, because
  TickTick renders subtasks under the parent and hides them from the stage list.
- `NewFileMap.parentLineIdxForInsert()` returns `-1` for a project-marker parent, so pull
  never writes a project task as a nested line of the marker.

Normal parent tasks are unaffected: a child of a regular task keeps `parentId` and remains
a real TickTick subtask.

## 4. Gap: subtask of a *project task*

A project task is flat, so its child's `parentId` points at that ordinary task (not at the
marker). Consequences in the current code:

- On push, `hasParent === true` ⇒ `projectOf` is undefined ⇒ the child gets **no
  `project/<slug>` tag**. Project membership is inherited implicitly through the TT parent.
- On pull, routing is `noteForTask(task)` (tag) → `noteForParent(task.parentId)` (marker
  only). Neither matches the child, so a **TickTick-born** subtask of a project task falls
  through to `getFilepathForProjectId(task.projectId)` — i.e. the stage-list file, not the
  project note. A child line that already exists in the vault stays in place
  (`actualFile` wins), so the common Obsidian-first flow is fine.
- GTD stage: the child shares the parent's TickTick list; the project-task stage logic in
  `convertToTask()` is written for top-level project lines, so a child does not get its own
  stage mapping.

This is the only behaviour that needs a product decision before subtasks are advertised in
the project model. Two options:

1. Stamp `project/<slug>` on subtasks of project tasks too (membership by tag; routing and
   pull become unambiguous, at the cost of the tag appearing on children).
2. Resolve the ancestor chain on pull (walk `parentId` up to a marker via the local task
   cache) — no extra tags, but requires parent tasks to be present in the batch/Dexie.

## 5. Abyss board visibility — live investigation (2026-12-14)

Bundle `abyss-tasks` 2.3.2, pilot vault. Confirmed against code and live data.

### How the task board is built

- Rows come from `dF()`: a **project** selection uses `queries.list({filePath})`
  (root tasks only) and keeps `target.type === "task"`; other selections use
  `queries.listNodes()` (roots + subtasks) and then pass membership rules.
- Membership (`QHe`): a string list selection admits `depth === 0` only; `today`
  admits dated tasks, `upcoming` admits open/in-progress future tasks; `inbox`
  uses `hw()` (untagged roots in the default mode, or inbox-tagged tasks).
- Kanban columns (`T7`): bucket rows by `row.task.statusSymbol` into
  `status:<registry-id>` columns; `hiddenStatuses` removes columns; symbols
  absent from the registry go to `Unknown [symbol]`. A column is **always a
  status**, never a parent/project. `groupBy` only adds sub-groups inside a
  column.

### Live evidence

`PROJECT-SCHEME-PROBE.md` contains a root task and an indented subtask
(`сабтаска1`):

| Query | Result |
|---|---|
| `queries.list({filePath})` | **2** roots (`probe next action`, `probe planned`) |
| `queries.listNodes({filePath})` | **3** — includes `сабтаска1` (`target:subtask`, status `!`) |
| Global `queries.listNodes()` | 965 nodes, 19 subtasks |

Open Abyss tag board `#family-kid` (kanban): **8 columns**, one per status
(To-do, nextAction, waitingFor, Planned, someDay, In progress, Done, Cancelled);
**1 card**. The card text starts with `0/1` — the subtask progress badge — and the
DOM contains `abyss-subtask-list` / `abyss-subtask-row`, i.e. the subtask is
rendered **inside the parent card**, not as a column card.

Counter-test: `#family-kid` was temporarily added to the subtask `test1` in
`90 Rehearsal/abyss-active.md`. Abyss indexed the new tag (`node.tags` included
it), but the board still showed **1 card**; the subtask stayed inside the parent.
The tag was removed afterwards. So in this build a list/tag kanban does not
promote subtasks to cards even when they carry the view tag.

### What it means for TickTickSync

- If a TT task must be visible as a card in an Abyss project/list board, the
  vault line must be **depth 0**. Nested checkboxes do not appear there.
- Project-as-tag flat tasks are therefore correct for the GTD board: each project
  task is a root line and its own `statusSymbol` picks the column.
- A TT subtask pulled as an indented line stays inside the parent card (badge
  `done/total`, inspector list) and its own status/stage is not a column. This is
  consistent with TickTick, where a subtask also follows the parent's list.
- If the GTD flow needs every item to have its own stage column, TT subtasks are
  the wrong carrier; flatten project items and keep hierarchy as metadata (or
  accept that it is only shown inside the parent card).
- `today`/`upcoming` are the exception: they admit dated subtasks because those
  branches do not check `depth`.

## 6. Suggested live test (not run yet)

In `90 Rehearsal/SAMPLE.md`:

```md
- [ ] SUBTEST parent
    - [ ] SUBTEST child
```

1. Push: parent and child become two TT tasks, child `parentId` = parent id.
2. Change child status/dates/tags in TT, pull: the indented line updates (not a new line).
3. Reorder siblings in TT, pull: line order follows `sortOrder`, subtree stays intact.
4. Delete the parent in TT: child is removed/cancelled with it (no orphan).
5. Repeat inside a project note (`10 Projects/…`) and observe the gap from §4.

No code changes were made for this investigation.
