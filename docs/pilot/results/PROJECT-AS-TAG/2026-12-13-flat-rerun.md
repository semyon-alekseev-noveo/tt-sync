# AF-PROJ-FLAT-NO-PARENT — live re-run after the indent fix, 2026-12-13

| Field | Value |
|-------|-------|
| Case | `AF-PROJ-FLAT-NO-PARENT` (+ `AF-PROJ-REPAIR-NO-GHOST`, `AF-PROJ-FLAT-INSERT`) |
| Status | **pilot pass ×2** (two consecutive Synchronizes after the fix) |
| Build | 2.0.102 + branch `feat/project-as-tag` @ `2c30ed7`; `main.js` sha256 `67e3c9db…974b3` |
| Vault | `<pilot-vault>` |
| Runner | agent (`obsidian-cli eval` + `tickticksync-abyss:tts-sync`) |
| Fixture | `10 Projects/LIVE-P1-FLAT2-20261213-0840.md` |

## Why this run

The first live P1 run (`2026-12-13-live.md`) found a real defect: a TT-born task
carrying `project/<slug>` was pulled at indent 0, then re-read as a child
(`\t- [!] …`) on the next pull. The journal also showed the project note
gaining one `\t`-only line per project-note repair pass.

Root causes fixed on `2c30ed7`:

1. `repairProjectNoteTasks` treated the note’s trailing empty line as an indented
   child and forced at least one tab on it — each pass added another ghost line.
2. `NewFileMap.addTask` appended a flat task **after** those indented blanks.
3. `persistToFile` now also clears `parentId` on any task carrying
   `project/<slug>` (project tasks are flat by model).

## Steps and observations

1. Created the fixture with `status: wip`, `description: P1 flat regression rerun`
   and one Active Zone task `P1 AZ task`; ran Synchronize.
   - Note got `ticktick_id: 6b1e598afca5561882d4aa48` (marker) and the AZ line
     `6b1e5991fca5561882d4aa49` with `#project/live-p1-flat2-20261213-0840`.
2. Created a TickTick task **without a parent**:
   `P1 TT-BORN FLAT2`, id `6b1e59edfca5561882d4aa4a`, list `nextAction`
   (`6ae17a048f0871a7dbb8c898`), tag `project/live-p1-flat2-20261213-0840`.
   `getTaskById` → `parentId: null`, `childIds: []`.
3. Synchronize #1 after creation. Note:

   ```md
   ## Active Zone
   - [!] P1 AZ task #obsidian #project/live-p1-flat2-20261213-0840 %%[ticktick_id:: 6b1e5991fca5561882d4aa49]%%
   - [!] P1 TT-BORN FLAT2 #project/live-p1-flat2-20261213-0840 #ticktick %%[ticktick_id:: 6b1e59edfca5561882d4aa4a]%%
   ```

   - Both task lines start at column 0 (`cat -A`: no leading `^I`).
   - No `\t`-only lines anywhere in the note.
   - Journal line records for `6b1e59ed…aa4a` (08:40:31.425Z / .437Z) have
     `after` starting with `- [!]`, no leading tab.
4. Synchronize #2. Note is byte-identical; server state still
   `parentId: null`, `childIds: []`, tags unchanged.

## Result

- `AF-PROJ-FLAT-PULL` — **pass ×2**.
- `AF-PROJ-REPAIR-NO-GHOST` — **pass** (no ghost `\t` line appears, including
  the pass that repairs the note before the pull).
- `AF-PROJ-FLAT-INSERT` — **pass** (the pulled line landed directly under the
  previous task, not after trailing blanks).
- `AF-PROJ-STATUS-TAG` on the marker still `project-status/wip`.

## Cleanup

- Deleted TT tasks `6b1e59ed…aa4a`, `6b1e5991…aa49`, marker `6b1e598a…aa48`;
  the test note was trashed.
- Leftover tags (no tag-delete API): `project/live-p1-flat2-20261213-0840`,
  `project-status/wip`.

## Caveats

- Two Synchronizes ≈ 95 s each.
- The same fixture note was used for both passes; the second pass is the
  “stays flat” proof, not an independent creation.
