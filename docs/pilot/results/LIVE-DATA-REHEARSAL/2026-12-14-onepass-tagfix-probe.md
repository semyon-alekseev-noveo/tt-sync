# One-pass marker + disk frontmatter + tag flatten — live probe (2026-12-14)

Pilot **Thinkpad-tts-test**, TT list `ProjectsTest` (`c6ca5d830a46b7ea57e5386e`).
Plugin build: local `dist/main.js` from `feat/project-as-tag-migration` (post-fix);
previous bundle saved as `main.js.bak-pre-onepass-20261214`.

## Setup

- `projectSchemeEnabled:true`, `projectsListName:"ProjectsTest"`, `syncedLists:["ProjectsTest"]`.
- Vault had only `10 Projects/PROJECT-SCHEME-PROBE.md`; TT active 135 / completed 1960 before the probe.
- Probe note written through `app.vault.create()` inside the plugin session and `projectScheme.run([])`
  called immediately, so `metadataCache` had no entry at run time — this exercises **both** the
  one-pass marker fix and the disk-frontmatter fallback.

## Probe A — one-pass marker (cache miss on purpose)

Note `10 Projects/ONEPASS-PROBE.md`:

```yaml
tags:
  - system/project
status: "🟢 In Progress"
description: One-pass probe description
```

`projectScheme.run([])` result:

| Check | Expected | Got |
|---|---|---|
| `metadataCache` before run | absent (external-file path) | `cacheBefore:false` |
| Marker created | 1 TT task in `ProjectsTest` | `ONEPASS-PROBE` / `6b1fc2ffdc9e6a1882188c20` |
| Tags after **first** sync | `project`, `obsidian`, `project/onepass-probe`, `project-status/in-progress` | exactly that (no second sync needed) |
| `desc` after first sync | `One-pass probe description` | same |
| Note `description` | unchanged | unchanged |

Second `run([])` (idempotency): same tag set, same `desc`, note unchanged.

## Probe B — orphan flattened tag

`GetTags()` after the probe contains `project/project-scheme-probe` (from the earlier probe)
and **no** `project-project-*` / `project-project-cheme-probe` entry.

The create path no longer calls `CreateTags` for `project/<slug>`; the canonical tag reaches
TickTick on the task payload only. The old `flatTagName` (`/[/s]+/`) ate every `s`; fixed to
`/[\/\s]+/`, unit-covered in `foolCases2.test.ts` and `convertLineToTask.deepHierarchy.test.ts`.

## Cleanup

- TT marker `6b1fc2ffdc9e6a1882188c20` deleted (`markerGone:true`).
- `10 Projects/ONEPASS-PROBE.md` deleted (`noteGone:true`); only `PROJECT-SCHEME-PROBE.md` remains.
- `project/onepass-probe` is not in `GetTags()`; nothing to remove there.

## Verdict

- **AF-PROJ-MARKER-ONEPASS: live pass** — marker tags + `desc` on the create sync.
- **BUG-PROJ-DESC-CACHE: live pass** — external note with no cache entry keeps/transfers `description`.
- **BUG-FLAT-TAG-S: live pass (absence)** — no flattened duplicate tag appeared.

Remaining pilot state is unchanged: the old `PROJECT-SCHEME-PROBE` note/marker and the
`ProjectsTest` list are still there for the next probe/cleanup step.
