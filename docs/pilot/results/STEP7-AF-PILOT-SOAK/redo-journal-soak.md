# #78 — PILOT-REDO-SOAK: redo journal + Undo last sync

| Field | Value |
|-------|--------|
| Issue | [#78](https://github.com/semyon-alekseev-noveo/tt-sync/issues/78) (parent #20, Step 7 pilot soak) |
| Cases | `TP-JOURNAL-EDITOR-PATCH`, `TP-UNDO-EDITOR-PATCH` |
| Recorded | 2026-12-23 ~17:00–17:02 UTC |
| Vault | `Thinkpad-tts-test` (pilot only; temp Obsidian profile, never `Thinkpad`) |
| Build | **2.0.107**, `abyss-mapping` @ `4ab8f92` + production build (`dist/main.js` sha256 `1afb07f64c6aa5c62ed35fc29be557f15fa3937af9d678379c90cd689e49f762`) |
| Runner | agent — Obsidian 1.16.2 CLI (`obsidian-cli` + `eval` + `dev:dom`/`dev:screenshot`) and plugin API |
| Backups | pilot plugin files `main.js.bak-pre-78-soak-20261223-235039`, `styles.css.bak-pre-78-soak-20261223-235039`, `manifest.json.bak-pre-78-soak-20261223-235039` |
| Status | **pass** with one minor follow-up observation (duplicate open-note journal record; see Findings) |

## Scope

- Open note: `90 Rehearsal/abyss-active.md` (opened in the only markdown leaf).
- Closed note: `90 Rehearsal/Planned.md` (not open in any tab).
- TickTick tasks:
  - `6b1f68c18f08e60fe150fa86` — `Canary token` (in the open note).
  - `6b1f68c18f08e60fe150fa47` — `дом - купить фен` (in the closed note).
  - `6b1f68c18f08e60fe150fa7e` — `Sycophancy` (in the open note).

## Pre-sync edits

1. **Open note buffer typing.** Inserted `%% SOAK buffer typing 1798044819218 %%` into the open editor before sync. The buffer and disk were equal (`12809` bytes before sync).
2. **Open-note local edit.** Replaced `Sycophancy` with `Sycophancy [obs-soak]`. The 5-second active-file push journaled it as `edit-my0dgoo0-12-aw2j` and updated TickTick.
3. **TickTick edits.**
   - `Canary token` → `Canary token [tt-open-soak]` (task `…fa86`).
   - `дом - купить фен` → `дом - купить фен [tt-closed-soak]` (task `…fa47`).

   These API updates were made through the plugin's authenticated session and were journaled as edit sessions `edit-my0dgqyk-14-dp7q` / `edit-my0dgruv-16-dyki`. They were followed by a full manual Synchronize.

## Sync observation — `sync-my0dh8de-18-y6nh`

Command: palette **Synchronize** (`tickticksync-abyss:tts-sync`). Journal grew from 96 to 108 lines; all 12 new lines belong to `sync-my0dh8de-18-y6nh`.

### Write-ahead order

A 50 ms watcher polled the journal and file hashes during sync:

```text
{"t":0,"event":"start","jl":96,"hs":["07879c0f5e3e","a53e745dd798"]}
{"t":10.749,"event":"journal","line":"my0dhgaz-1a-k7yw","kind":"file","op":"update","dir":"tt->obs","file":"90 Rehearsal/Planned.md","commit":false}
{"t":10.749,"event":"journal","line":"my0dhgb1-1b-9mie","kind":"line","op":"update","dir":"tt->obs","field":"line","taskId":"6b1f68c18f08e60fe150fa47","file":"90 Rehearsal/Planned.md","lineNo":2,"commit":false}
{"t":10.75,"event":"file","file":"Planned.md","hash":"9b44c7b5d0e4"}
{"t":10.9,"event":"journal","line":"my0dhgaz-1a-k7yw","commit":true}
{"t":10.9,"event":"journal","line":"my0dhgb1-1b-9mie","commit":true}
{"t":12.964,"event":"journal","line":"my0dhi0i-1d-h8jj","kind":"file","op":"update","dir":"tt->obs","file":"90 Rehearsal/abyss-active.md","commit":false}
{"t":12.965,"event":"journal","line":"my0dhi0u-1e-w4tw","kind":"line","op":"update","dir":"tt->obs","field":"line","taskId":"6b1f68c18f08e60fe150fa86","file":"90 Rehearsal/abyss-active.md","lineNo":2,"commit":false}
{"t":13.015,"event":"journal","line":"my0dhi0i-1d-h8jj","commit":true}
{"t":13.015,"event":"journal","line":"my0dhi0u-1e-w4tw","commit":true}
{"t":13.065,"event":"journal","line":"my0dhi2g-1g-9y2z","kind":"file","op":"update","dir":"tt->obs","file":"90 Rehearsal/abyss-active.md","commit":false}
{"t":13.065,"event":"journal","line":"my0dhi2i-1h-gt0n","kind":"line","op":"update","dir":"tt->obs","field":"line","taskId":"6b1f68c18f08e60fe150fa86","file":"90 Rehearsal/abyss-active.md","lineNo":2,"commit":false}
{"t":13.065,"event":"journal","line":"my0dhi2g-1g-9y2z","commit":true}
{"t":13.065,"event":"file","file":"abyss-active.md","hash":"9a0f49d8335d"}
{"t":13.216,"event":"journal","line":"my0dhi2i-1h-gt0n","commit":true}
```

For every file `"commit":false` (pending) appears **before** the file hash changes; `"commit":true` appears after the write.

### `before` / `after` vs buffer (`TP-JOURNAL-EDITOR-PATCH`)

- `my0dhi0i-1d-h8jj` (`90 Rehearsal/abyss-active.md`, `file`):
  - `before ===` pre-sync editor buffer/disk snapshot: **true** (`12809` chars; includes `%% SOAK buffer typing 1798044819218 %%` and `Sycophancy [obs-soak]`).
  - `after ===` post-sync editor buffer/disk snapshot: **true** (`12824` chars; includes typed line and `Canary token [tt-open-soak]`).
- `my0dhi0u-1e-w4tw` (`line`, task `…fa86`):

```text
B: "- [ ] Canary token #ticktick %%[ticktick_id:: 6b1f68c18f08e60fe150fa86]%% 📅 2026-05-21"
A: "- [ ] Canary token [tt-open-soak] #ticktick %%[ticktick_id:: 6b1f68c18f08e60fe150fa86]%% 📅 2026-05-21"
```

- `my0dhgaz-1a-k7yw` (`90 Rehearsal/Planned.md`, `file`): `1002` → `1033` chars.
- `my0dhgb1-1b-9mie` (`line`, task `…fa47`):

```text
B: "- [=] дом - купить фен #ticktick %%[ticktick_id:: 6b1f68c18f08e60fe150fa47]%% 📅 2026-05-21"
A: "- [=] дом - купить фен [tt-closed-soak] #obsidian #note/planned %%[ticktick_id:: 6b1f68c18f08e60fe150fa47]%% 📅 2026-05-21"
```

Post-sync state: open buffer matched disk, contained the buffer-typing line and both the patched `Canary token` line and the local `Sycophancy` edit. Closed `Planned.md` contained the closed-soak title.

## Preview undo — `redo-preview-undo`

Modal text (dry run):

```text
Dry run: undo sync-my0dh8de-18-y6nh
WOULD restore 90 Rehearsal/abyss-active.md (whole file)
WOULD restore 90 Rehearsal/abyss-active.md (whole file)
WOULD restore 90 Rehearsal/Planned.md (whole file)
```

The duplicate `abyss-active` line is the minor finding below; it is the same restore. `Preview undo` was then cancelled.

## Undo last sync — open note

`Undo last sync (preview first)` showed:

```text
Undo sync sync-my0dh8de-18-y6nh — dry run
WOULD restore 90 Rehearsal/abyss-active.md (whole file)
WOULD restore 90 Rehearsal/abyss-active.md (whole file)
WOULD restore 90 Rehearsal/Planned.md (whole file)
```

Clicked **Apply**. Rollback session: `rollback-my0djf0y-1i-kyjy`. Notice:

```text
Redo log: undo of sync-my0dh8de-18-y6nh done (2 change(s))
```

The rollback itself was journaled: pending→commit `file`/`line` records for both notes, plus `obs->tt` task records restoring TickTick titles (`…fa86` at 16:55:53 UTC, `…fa47` at 16:56:17 UTC).

Verified after apply:

- `abyss-active.md` sha256 equals pre-sync `07879c0f5e3e1d2b21c5798a7fb85794798194cba2072eef38d6ea80a9a0bec1`;
  - `Canary token` title returned to `Canary token`;
  - typed line `%% SOAK buffer typing 1798044819218 %%` still present;
  - local `Sycophancy [obs-soak]` still present (pre-sync edit preserved);
  - editor buffer matched disk.
- `Planned.md` sha256 equals pre-sync `a53e745dd798429cec3ddc7412202b168dddb52e9d1a0f3f2955c0be9468abcf`;
  - `дом - купить фен` title returned.
- TickTick: `…fa86` title `Canary token`; `…fa47` title `дом - купить фен`.
- No other vault file changed by the undo.
- Side effect of current pilot setting `syncNoteContextTags=true`: touched tasks gained `obsidian` / `note/<file>` context tags in TickTick (and in the restored lines). This is normal plugin behavior for a touched task; it is recorded here so the pilot history is explicit.

## Undo last sync — closed note (`TP-UNDO-EDITOR-PATCH`)

`Planned.md` stayed closed (only `abyss-active` was open). Changed TickTick task `…fa47` through the raw TickTick API to `дом - купить фен [tt-closed-undo-soak]`; manual Synchronize produced `sync-my0dpj9g-2q-xdoi` (4 journal lines: file+line pending/commit for `Planned.md`). Closed note updated on disk.

Preview while closed:

```text
Undo sync sync-my0dpj9g-2q-xdoi — dry run
WOULD restore 90 Rehearsal/Planned.md (whole file)
```

Apply → rollback `rollback-my0dqce6-2u-70y8`; notice `Redo log: undo of sync-my0dpj9g-2q-xdoi done (1 change(s))`. Result: `Planned.md` line back to `дом - купить фен` and TickTick title back to `дом - купить фен`; note remained closed throughout.

## Restore task version — note open

Command **Restore task under cursor to an earlier version…** on the `Canary token` line. Version picker was offered; selected:

```text
12/23/2026, 11:53:45 PM — TickTick after update
Canary token [tt-open-soak]
```

Preview:

```text
Restore 6b1f68c18f08e60fe150fa86 — dry run
WOULD TickTick: restore 6b1f68c18f08e60fe150fa86 "Canary token [tt-open-soak]"
SKIP vault: add line for 6b1f68c18f08e60fe150fa86 "Canary token [tt-open-soak]" to its note — line already in vault
```

Apply → notice `Redo log: OK TickTick: restore …`; TickTick title and open note line became `Canary token [tt-open-soak]`; buffer matched disk and the typed buffer line was preserved. Rollback session `rollback-my0dlmdu-1u-w89z`.

## Restore task version — note closed

`Planned.md` was not open. Command **Restore a task to an earlier version…**, entered task id `6b1f68c18f08e60fe150fa47`, selected:

```text
12/23/2026, 11:53:47 PM — TickTick after update
дом - купить фен [tt-closed-soak]
```

Preview:

```text
Restore 6b1f68c18f08e60fe150fa47 — dry run
WOULD TickTick: restore 6b1f68c18f08e60fe150fa47 "дом - купить фен [tt-closed-soak]"
SKIP vault: add line for 6b1f68c18f08e60fe150fa47 "дом - купить фен [tt-closed-soak]" to its note — line already in vault
```

Apply → TickTick title and closed `Planned.md` line became `дом - купить фен [tt-closed-soak]`; only `abyss-active` remained open. Rollback session `rollback-my0dmngy-22-awx6`.

## Cleanup

Restored all three titles to baseline with the restore helper (`rollback-my0dnsl8-27-nhyy`), removed the soak buffer line from the open note, and verified the editor buffer matched disk. Final titles: `Canary token`, `дом - купить фен`, `Sycophancy`. Final notes differ from the pre-session snapshot only by `#obsidian #note/abyss-active` context tags on the two touched `abyss-active` lines (the pilot's `syncNoteContextTags=true` behavior); `Planned.md` also carries `#obsidian #note/planned`. No other pilot files were changed by the soak.

## Acceptance criteria

- [x] Journal written before each change; `before`/`after` match the buffer for the open note.
- [x] Dry-run preview matches what apply does (same restores; duplicate open-note line reported below).
- [x] Undo restores vault and TickTick; nothing outside the last sync changes (context tags noted as setting behavior).
- [x] `TEST_PLAN.md` rows `TP-JOURNAL-EDITOR-PATCH` / `TP-UNDO-EDITOR-PATCH` updated with build version.
- [x] Evidence under `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`.
- [x] `PO_STATUS.md` § Redo journal updated.

## Findings

1. **Duplicate open-note write record (minor, follow-up candidate).** In `sync-my0dh8de-18-y6nh`, `90 Rehearsal/abyss-active.md` has two identical pending/commit `file` records (`my0dhi0i-1d-h8jj`, `my0dhi2g-1g-9y2z`) and two identical `line` records (`my0dhi0u-1e-w4tw`, `my0dhi2i-1h-gt0n`), both with the same `before`/`after` and different groups. Preview consequently lists `WOULD restore 90 Rehearsal/abyss-active.md (whole file)` twice; applying still restored the file and reported `2 change(s)` (the duplicate is skipped after the first restore). `TP-JOURNAL-EDITOR-PATCH` still passes, but this should be tracked as a cleanup follow-up if duplicate open-note writes are not intentional.
2. **`syncNoteContextTags=true` tags.** Any task touched during soak gained `obsidian`/`note/<file>` tags; this is configured behavior, not an undo failure.

## Conclusion

`TP-JOURNAL-EDITOR-PATCH` and `TP-UNDO-EDITOR-PATCH` **pass on pilot build 2.0.107**: write-ahead journaling is observed before open/closed note writes, preview lists the restore plan, applying undo restores vault lines and TickTick titles (open and closed notes), and `restore task version` works with the note open and with it closed. Follow up on the duplicate open-note journal record.
