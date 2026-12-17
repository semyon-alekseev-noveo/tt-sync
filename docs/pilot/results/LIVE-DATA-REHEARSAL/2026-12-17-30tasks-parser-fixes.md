# 30 Tasks scope parser/normalization fixes — live verification (2026-12-17)

Follow-up to `2026-12-17-fullsync-updates-detach-scope.md`: after rolling back the
failed `30 Tasks/` expansion, the three parser/normalizer bugs were fixed and the
expansion was repeated on pilot **Thinkpad-tts-test**.

## Fixes

- **Ordered list false positives** (`src/taskParser/regex.ts`): task regex only
  matches unordered list markers `-`, `*`, `+`; `1. [x] …` numbered list lines are
  no longer parsed/rewritten as checkboxes.
- **Empty checkbox** (`src/taskParser/regex.ts`): checkbox removal regexes accept
  end-of-line / trailing whitespace after `]`, so `- [ ]` and `- [ ] ` produce an
  empty title and are skipped (not rewritten to `- [ ] - [ ]`).
- **Nested-bullet duplication** (`src/abyssFormat.ts`): `mergeAbyssBlock` keeps
  shallow legacy bullets under a task (e.g. ordinary 2-space markdown nested lists)
  and drops generated `\t- …` comment twins with the same normalized body.
- **Stale line indices** (`src/sync/vault-push/taskModification/newTasks.ts`):
  `checkFileForNewTasks` re-reads the current `fileMap` lines and tracks line-count
  delta after each `addNewTask`, so inserted lines no longer shift/duplicate later
  sibling lines.
- Tests: `src/test/bug30TasksScopeSync.test.ts` (4 cases).

## Live verification

Scratch note in `90 Rehearsal/` with nested bullets, ordered `1. [x]`/`2. [ ]`,
empty `- [ ]`, and normal tasks: only the 3 real `- [ ]` tasks got markers/tasks;
nested bullets, ordered lines and empty checkbox stayed byte-identical. Removed.

Copies of the three real problem files (`DON-257.md`, `SF-4326.md`,
`DIGIT-empty.md`) in `90 Rehearsal/ZZ-30tasks-fixtures/`: after Synchronize each
file matched its original exactly after normalizing added markers/tags
(`DON-257` 132 lines, `SF-4326` 195 lines, `DIGIT-empty` 35 lines), 21 tasks created.
Fixtures/tasks removed; cache rows cleared; sync no-op.

### Full `30 Tasks/` expansion repeat

Snapshot: `~/obsidian/_snapshots/pilot-pre-30tasks-fixed-20261217-134352.tgz`.

- Scope: `["00 Inbox/","10 Projects/","30 Tasks/","90 Rehearsal/"]`.
- Synchronize `{ok:true}` 287 s; journal `6234 → 10470` lines.
- 30 Tasks: `698` checkbox lines before and after; **663** markers/tasks
  (535 active + 128 completed); 0 structural corruption on all 227 files
  (normalized diff only adds markers/tags).
- 35 unmarked checkboxes left untouched: 27 duplicate-title `Step 1/2/3` +
  3 duplicate titles (`compare vmi…`, `find the point…`, `write the plan…`) skipped
  by same-title guard, and 5 empty `- [ ]` lines skipped by the blank-title rule.
- Remaining normalized differences: 4 benign formatting normalizations
  (trailing spaces in 2 files; completion emoji moved after title in
  `fondation-security-epic-SF-3923.md`; `📅`/`✅` order in
  `restore_minio_cluster_on_k8s01.md`).
- TickTick active: `173 → 708` (Inbox `128 → 663`; delta = 535 active + 128 closed).
- Repeat Synchronize `{ok:true}` 16.9 s, journal unchanged (no-op).
- Scope kept expanded; `30 Tasks/` remains enabled on the pilot.
