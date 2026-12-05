# Leaving Abyss mode safely

**Case:** `LEAVING-ABYSS-MODE` (R6 of `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`, accepted 2026-11-22; issue [#333](https://github.com/semyon-alekseev-noveo/tt-sync/issues/333)).

Turning `abyssTasksFormat` off is **a migration, not a mode switch**. With the Abyss config present (project scheme + status → list + push scope) the plugin keeps running, but OFF changes what the data *means*. Move the data first, then turn the flag off. Never turn it off and sync to “see what happens”.

> Summaries: `docs/pilot/FMT-OFF-R1-R3-DECISIONS.md` (§Resolution), `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md` §2–§5.

## What OFF does to your data

| # | Effect while OFF | State |
|---|------------------|-------|
| S1 | Checkbox symbols `[/] [!] [?] [=] [~]` collapse to `[ ]` on pull | **fixed** — R4 / #305: list-driven restore keeps the symbol while `statusListMappings` is set (live-proven ×2) |
| S2 | Abyss `- >` bodies detach from the task; the TickTick body can be cleared | **not lossless** — the `- >` dialect is Abyss-only |
| S3 | An edit can move the task to another TickTick list because the symbol no longer routes | **not lossless** |
| S4 | `TTS-*.md` list stubs reappear under the tasks folder | **not lossless** (classic behaviour) |
| S5 | A TickTick-side list change can relocate the vault line to another file | **fixed** — R5 / #306: the structure move is gated on the Abyss config (live-proven ×2 + control) |
| S6 | New lines in scope stop creating tasks | **not lossless** — classic path |
| S7 | Comments API stops rendering; the legacy `Comments:` block returns | **not lossless** |

So after R4 + R5 the **symbols** and the **line placement** survive OFF. **Bodies, tags, comments and stubs do not.** Re-enabling the flag does not bring them back — the symbol → list mapping is not stored in TickTick anywhere else.

## Safe sequence (move data first)

1. **Snapshot.** Copy the vault (or commit it). Record the settings keys: `abyssTasksFormat`, `statusListMappings`, `syncScopeFolders`, `tagListMappings`, `projectSchemeEnabled`, `checkPoint`.
2. **Write the intent into the vault while the flag is still ON.** For each task that needs to stay meaningful in classic mode:
   - replace the checkbox symbol with a **stage tag** (`#gtd/next`, `#gtd/waiting`, …) if you rely on the list mapping;
   - copy any `- >` body text you want to keep into a plain note line, because OFF will stop rendering it as the TickTick body;
   - note that comments will fall back to the legacy `Comments:` block.
3. **Reconcile lists in TickTick** while the flag is ON. Run **Synchronize** and confirm the lines and lists match, so nothing is pending.
4. **Only now turn `abyssTasksFormat` OFF.** The Settings warning (R1) confirms once per session on a manual Synchronize; the status → list table is read-only at this point (R3).
5. **Synchronize once**, then inspect: checkbox chars, tags added/removed, body lines, TickTick list and body, comments panel, and the tasks folder for `TTS-*` stubs.
6. Turning the flag **back ON** does not restore bodies/comments/stubs. That is the irreversible step, so do it last and only if you mean it.

If step 4 changes files before any sync, that is a bug worth its own issue.

## Before you start

- Pilot vault only (`<pilot-vault>`) until the live gate in `ABYSS_FIRST_CASES.md` is filled. `<live-vault>` stays closed.
- Backup/rollback: `docs/pilot/STEP8-LIVE-GATE-RUNBOOK.md` (backup-first; `Undo last sync` is not soaked on live — #78).
- Rehearse the sequence with `§7 Safe verification` in `ABYSS-FORMAT-OFF-MATRIX.md`.

## Related

- R1 — once-per-session confirm on manual Synchronize while OFF + Abyss config (`AF-FMT-OFF-WARN`, #201).
- R2 — toggle label + four-effect summary (`UX-SET-FMT-OFF-COPY`, #201).
- R3 — status → list table read-only with an «inactive» badge while OFF (`UX-SET-STATUS-OFF-RO`, #332).
- R4 / #305, R5 / #306 — the two live-proven fixes named above.
- R6 — this page (#333).
