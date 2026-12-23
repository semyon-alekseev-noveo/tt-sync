# Product decisions — 2026-12-23

Open product questions blocking #185, #245 and #159. Each section lists the
recommended default, the alternatives, what changes in code/tests, and the
acceptance to confirm. Answer inline in the issue comments (or edit this doc).

Status: **awaiting owner answers**. No implementation starts before these are
answered; existing behavior stays as merged on `abyss-mapping`.

---

## #159 — FEAT-NOTEBOOK: next slice

**Current state (shipped):** opt-in TT→vault MVP into a dedicated folder; default
off; Notebook is isolated from task sync/deletion (`BUG-NOTEBOOK-NO-DELETE`);
live MVP pass ×2 (`FEAT-NOTEBOOK/166-mvp-tt-to-vault-live.md`). Spec:
`docs/pilot/NOTEBOOK.md`.

### Questions

1. **Direction:** keep MVP **one-way TT→vault** for now, or approve **bi-di**
   (vault→TT create/update/delete)?
   - *Recommended:* keep one-way until the PO rules below are fixed; do not open
     bi-di in the same slice.
2. **Vault mapping:** dedicated folder only (default `TickTick Notebook`, never
   Inbox/capture); frontmatter `ticktick_id`; one markdown file per Notebook item.
   Is this the canonical mapping?
   - *Recommended:* yes; do not sync arbitrary KB folders as Notebook.
3. **Deletion semantics (bi-di only):** if a Notebook markdown file is removed
   from the vault, should TTS delete the TickTick NOTE (after confirm), detach a
   link only, or never delete TT Notebook items?
   - *Recommended:* never delete TT Notebook without an explicit action; detach
     marker/copy and keep text (same safety posture as task delete).
4. **Scope:** which note-projects sync when enabled — an explicit allow-list of
   TT note-projects, or all note-projects? *Recommended:* explicit allow-list.
5. **Pilot acceptance:** one TT→vault create/update/delete safety case plus a
   bi-di case only after 1–4 are answered.

### Impact if accepted as recommended

- Docs: update `docs/pilot/NOTEBOOK.md` + `TEST_PLAN.md` bi-di slice; no task
  sync/Notes/comments changes.
- Code slice when approved: vault→TT NOTE create/update behind an explicit
  opt-in, deletion policy per answer 3, scope from answer 4.

---

## #185 — Abyss `taskStatuses` / `projectStatuses` as status source

**Current state:** spec only (`docs/pilot/UX-ABYSS-STATUS-SRC.md`); **not DoR**.
Today `abyssTasksFormat` parses checkboxes but status routing still uses TTS
`statusListMappings` / legacy tags.

### Questions (same three as the spec)

1. **Task path:** does Abyss own **symbols/types only** while TTS keeps the
   symbol → TickTick `listId` overlay (no auto-created lists), or must TickTick
   lists be **derived** from Abyss status names?
   - *Recommended:* overlay. Abyss supplies `taskStatuses` (`symbol`, `name`,
     `type`); TTS `statusListMappings` supplies only the listId binding.
     Unmapped open symbol → one Notice, stay on current list, no `#gtd/*` fallback.
     Removed symbol → no vault rewrite; stale overlay row cannot place new tasks.
2. **Missing/unreadable `abyss-tasks/data.json` (or format off):** block sync or
   **warn once and continue** with TTS `statusListMappings` (then tag path)?
   - *Recommended:* warn once and continue; do not fail the run or move
     `checkPoint` backward.
3. **Project status → TickTick entity:** does project status affect only parent
   **completion** on the projects list (name `done` completes; other names keep
   parent open; frontmatter kept on quiet sync), or should it move the parent to
   a stage list / tag?
   - *Recommended:* parent completion on the projects list only, never a stage
     list or tag. New/completion writes use Abyss names (`defaultStatusId` /
     `done`) when available, otherwise keep existing frontmatter and Notice.
     `projects.statusMigration` present → do not guess names.

Also confirm:
- Unknown project status (`🟢 In Progress`, not in `projects.statuses`) is kept
  on quiet sync, not treated as done.
- Settings copy: format on → statuses come from Abyss Tasks and Status → list is
  a listId overlay; format off → no Abyss claim.

### Impact if accepted as recommended

- Implement `abyssPluginData` read of `taskStatuses` / `projects.statuses` for
  Abyss format; keep current `statusListMappings` / AF-5 fallbacks.
- Update `docs/pilot/UX-ABYSS-STATUS-SRC.md`, `ABYSS_FIRST_CASES.md` cases
  (`UX-ABYSS-STATUS-SRC-*`), settings copy, tests, and one pilot.
- If answer 1 = derived lists or answer 3 = stage list/tag, those cases and
  routing rules change; do not implement both.

---

## #245 — Project sync mode toggle (parent hierarchy vs tags-only)

**Current state:** after the 2026-12-13 project model (`PROJECT-AS-TAG-PLAN.md`)
a project is a **marker task** in the Projects list carrying `project/<slug>`,
project children are **flat** tasks on stage lists linked by `project/<slug>`,
and stage is the TickTick list (`statusListMappings`). #243 (`docs/PROJECT-LAYERS.md`)
documents that identity (marker/parent scheme), source filter tags (`note/` ·
`proj/`) and GTD stage are complementary, not competing modes.

### Questions

1. **Do we need a `projectSyncMode: 'parent' | 'tags'` switch at all?**
   - *Recommended:* **no toggle** — keep the single current model (marker +
     `project/<slug>` + stage list); close #245 as superseded by `PROJECT-AS-TAG`
     + #243. `Project scheme` remains the only identity setting.
   - *Alternative (tags-only mode):* if product wants an explicit mode without
     marker/parent tasks, define:
     - which object on TickTick represents a vault project (a tag like
       `proj/<slug>`? no parent/marker task?);
     - MOC ↔ TT mapping and `project/<slug>` migration from current projects;
     - pull/push/rematch and deletion rules for the new mode;
     - interaction with `syncedLists`, GTD stage, `projectMappings` and `proj/`
       context tags;
     - migration/rollback for existing pilots.
2. **If no toggle:** confirm Settings copy stays as landed in #243 (Project scheme
   = identity; source filter tags = annotations; GTD stage = list/tag routing).
3. **If toggle:** confirm it is mutually exclusive for project identity, default
   `parent`, and existing pilots migrate to `parent`; tags-only is a separate
   DoR with pilot before eng.

### Impact if accepted as recommended

- No code change; close #245 with a pointer to `docs/PROJECT-LAYERS.md` and the
  2026-12-13 model. `PROJECT_STATE` / `PO_STATUS` remove the "parent vs tags"
  mode question.

---

## How to answer

Reply in the corresponding issue with `1a/1b`, `2a/2b`, `3a/3b` (or short
sentences). Once answers are recorded, the implementing PR will update the
catalog/TEST_PLAN and write failing tests for the confirmed rows.
