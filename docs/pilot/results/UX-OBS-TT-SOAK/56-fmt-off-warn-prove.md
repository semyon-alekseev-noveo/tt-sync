# 56 — AF-FMT-OFF-WARN (#201 R1) live session: modal bug found + fixed; R2/R3 blocked-owner

| Field | Value |
|-------|--------|
| Gate | UX-OBS-TT-SOAK |
| Cases | `AF-FMT-OFF-WARN` (R1), `UX-SET-FMT-OFF-COPY` (R2), `UX-SET-STATUS-OFF-RO` (R3) |
| Status | **R1 fail → fixed → pass**; **R2 pass** (owner glance); **R3 pass** (owner glance) |
| Plugin | tickticksync-abyss manifest **2.0.99**; `main.js` hot-swapped from `abyss-mapping` @ `2d49a7d` + the R1 fix (`sha256 70880221…7bf7ca` at the end) |
| Vault | Thinkpad-tts-test (pilot only) |
| Runner | agent — `obsidian-cli` + `obsidian-cli eval` + TickTick read/update via the plugin session |
| Backups | `/tmp/opencode/pilot-backup/tts-test-pre-off-session-20261205.tgz` (65 MB); vault file copy `/tmp/opencode/abyss-active-after-reset.md`; body `/tmp/opencode/body-6ae.txt` |

## What the session was for

Prove the three accepted OFF-matrix protections (R1/R2/R3) on a vault with the flag OFF and the Abyss config present (`projectSchemeEnabled` + 6 status→list rows + 3 push-scope folders).

## R1 — fail first (real bug)

With `abyssTasksFormat` OFF, a manual Synchronize **did nothing**: no modal, `syncRunning` stayed false. Calling `synchronizeNow()` directly produced:

```
rejected: n.on is not a function
```

`openModal` used `modal.on('close', …)`, but Obsidian's `Modal` (1.13) has **no `.on`** — only `onClose`. The throw happened before `modal.open()`, so the warning never rendered and the run aborted silently.

**Fix (this PR):** resolve through `modal.onClose` with a `settled` guard; buttons resolve **before** `modal.close()` so their choice wins over the close handler. Regression assert added to `afFmtOffWarn.test.ts` (uses `onClose`, no `modal.on(`, settle guard, order).

## R1 — pass after the fix

| Step | Observation |
|------|-------------|
| Manual Synchronize (flag OFF) | modal: «Abyss format is OFF — syncing now re-syncs in classic mode», buttons **Sync anyway / Cancel** |
| **Cancel** | modal closes, `syncRunning=false`, no file change |
| Synchronize again | modal appears **again** (Cancel not remembered) |
| **Sync anyway** | sync runs (`syncRunning=true` → false) |
| Synchronize again | **no modal** (Accept remembered for the session) |

## S2 confirmed live — OFF clears the TickTick body

The OFF-mode sync **emptied TickTick's body** for task `6ae42373d07c7a23f9eed4e5` (matrix S2, previously «code-likely»). The vault kept its 19-line `- >` body. Restored TickTick from the vault through the plugin's authenticated API (`getTaskById` → `content` → `updateTask`), then verified with `ticktick_fetch`: body identical, tags/status intact, and stable across a further Synchronize.

This is why the page says **move data first**: OFF does not preserve bodies.

## R2 / R3 — blocked-owner

Both are Settings-window visuals. The plugin Settings render in a separate OS window that `obsidian-cli eval` cannot reach (0 textareas in the main document). Not marked pass. Owner glance needed (≈10 s):
- R2: toggle label «Abyss Tasks format — turning this off changes how lists and symbols sync» + four-effect summary.
- R3: status → list table visible, read-only, «inactive» badge while OFF; editable after ON.

## Cleanup (verified)

1. Flag restored **ON**, plugin disabled → `data.json` (`abyssTasksFormat:true`, `checkPoint:0`) → local Dexie DB deleted (`deleted`) → plugin re-enabled.
2. The six OFF-mode stubs (`Inbox/nextAction/Planned/someDay/waitingFor/WIP.md`) deleted; none remain.
3. Full Synchronize rebuilt the vault. Main task: **1** body copy, 0 classic lines. `abyss-active` unique ids **168 → 168** (0 lost/added).
4. Scope folders unique ids **28 → 30**: the +2 are old prove fixtures `BUG-LISTROOT-PROVE-A/B` (`6aebe1d0…`, `6aebe1f7…`) re-pulled into `30 Tasks/Projects.md`; no duplicates, no losses.
5. TickTick body restored and re-verified after the final sync.

## Owner glance (2026-12-06, pilot 2.0.100)

- **R3: pass.** With `abyssTasksFormat` OFF the status → list table is **visible**, titled «Status → list mapping (inactive)», and **read-only**; toggling the flag back ON makes it editable again.
- **R2: pass.** The toggle label is the long sentence «Abyss Tasks format — turning this off changes how lists and symbols sync» and the help block lists the four OFF effects.

## Notes

- The pilot `manifest.json` remains 2.0.99; only `main.js` is hot-swapped. The release that carries this fix must include it before Step 8 (the runbook pin must change).
- The R1 modal-API bug would have made Step 8's OFF-path protection silently inert; this session is the reason to prove settings UX, not just unit-test predicates.
