# Leaving Abyss mode

Turning **Abyss Tasks format** off is a migration, not a mode switch. The plugin keeps running, but the vault and TickTick stop agreeing on what a line *means*.

## What survives, and what does not

- **Symbols survive.** With a Status → list map set, `[/] [!] [?] [=] [~]` are restored from the list on pull, so they do not collapse to `[ ]`.
- **Line placement survives.** A TickTick-side list change does not relocate the vault line while the Abyss config is present.
- **Bodies do not.** `- >` description lines stop rendering as the TickTick body; the body may be cleared on pull. Copy anything you want to keep into a plain note line first.
- **Tags and comments do not.** Tags rewrite in classic style, and comments fall back to the legacy `Comments:` block.
- **List stubs may reappear.** Classic `TTS-*.md` task files can be recreated under the tasks folder.

Re-enabling the flag does **not** bring bodies, tags, comments or stubs back. The symbol → list mapping is not stored in TickTick anywhere else.

## Safe sequence

1. **Back up** the vault and note the settings keys (`statusListMappings`, `syncScopeFolders`, `tagListMappings`, `projectSchemeEnabled`).
2. **With the flag still on**, write the intent into the vault: add stage tags where you relied on the list mapping, and copy `- >` body text you want to keep into a plain note line.
3. **Reconcile with TickTick** and run a Synchronize; confirm lines and lists match and nothing is pending.
4. **Turn Abyss Tasks format off.** A manual Synchronize warns once per session; the Status → list table becomes read-only with an «inactive» badge.
5. **Synchronize once** and inspect chars, tags, bodies, lists, comments, and the tasks folder.
6. Turning it back on will not restore bodies/comments/stubs — that is the irreversible step.

If toggling the flag changes files before you sync, report it as a bug.

## More

- Full analysis: `ABYSS-FORMAT-OFF-MATRIX.md`.
- Pilot-safe rehearsal and the detailed checklist: `docs/pilot/LEAVING-ABYSS-MODE.md` in the repository.
- Live-vault safety: the live gate in `ABYSS_FIRST_CASES.md`.
