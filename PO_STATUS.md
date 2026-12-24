# Product owner brief — TickTickSync Abyss fork (project scheme)

**Обновлено:** 2026-12-11  
**Audience:** Product owner / decision maker  
**Repo:** `tickticksync` branch `abyss-mapping`  
**Test vault:** `<pilot-vault>` (copy only; live vault `<live-vault>` untouched)  
**Install:** BRAT → `https://github.com/semyon-alekseev-noveo/tt-sync`; plugin id **`tickticksync-abyss`** — `docs/BRAT_INSTALL.md`. Pilot may track **latest** (that track includes pre-releases). Live vault stays **frozen** on the last non-prerelease tag (**2.0.102**) and must not track pre-releases. Preset: `00 Inbox/TTS-data-preset.json`.

История изменений — только в `CHANGELOG.md`; здесь — снимок для PO. Канонические значения статусов — в `PROJECT_STATE.md` (§ Status vocabulary).

## Статус (снимок 2026-12-11)

| Поле | Значение |
|------|----------|
| Стадия | **Step 8 подписан 2026-12-11** (2.0.102, прогон на пилоте по решению владельца); AF-5 B (tag mode) и DEL — `not run` (приняты) |
| Сборка на пилоте | **2.0.102** — выровнена с релизом 2026-12-11: `manifest.json` 2.0.102, `main.js` sha256 `a06809fc…f5dd` (байт-в-байт с релизным артефактом и с билдом, на котором прошёл AF-6) |
| Последний релиз | **2.0.102** (2026-12-11, non-prerelease) — https://github.com/semyon-alekseev-noveo/tt-sync/releases/tag/2.0.102 |
| Верхушка ветки | `abyss-mapping` @ `1d67440` — merge #355 (доки подписи Step 8) поверх #354/#353; тег **2.0.102** = `e8a889b` |
| CI на верхушке | **ЗЕЛЁНЫЙ** на `1d67440` и `e8a889b`; ранее зелёные тег 2.0.101 `de58ca3` и цепочка 2.0.100. `PROC-CI-CYCLES-RED` закрыт (#300, allowlist 118 → 56) |
| Юнит-тесты | **1065 / 150 файлов** (локальный `npx vitest run`) |
| Открытых issue | 9 |
| Открытых PR | 0 |

**Итог 2026-12-11: Step 8 подписан.** 2.0.101 (`de58ca3`) дал probe-фикс #349, новый копирайт модалок #350 и документы гейта; на нём AF-6 всё ещё падал — комментарий терялся уже на записи. 2.0.102 (`e8a889b`) закрыл `BUG-COMMENT-TT-ONLY-WRITE-SKIP` (#353). На релизной 2.0.102 AF-6 прошёл на пилоте ×2 + контроль (D/E: заголовок + комментарий; F: только заголовок), гейт подписан. AF-5 B (tag mode) и DEL — `not run`, приняты.

Практический вывод: **2.0.98 закрывает регрессию #299, которую выпустил 2.0.97.** На 2.0.97 живой prove отправлял задачу с тегом `note/don-253` в `00 Inbox/abyss-active.md`; на 2.0.98 тот же сценарий дважды попал в `DON-253.md`. Причин было две: поиск по тегу сравнивал слаг с basename, где остаётся `.md`, а маршрутизация была подключена только к модалке orphan-Add, а не к обычному pull-пути. Issue #299 закрыт. **#305 и #306 закрыты** — живой prove ×2 на OFF-пути (2026-11-14, изолированный scratch-vault) и ×2 + причинный контроль на пилоте с реальными default-project фикстурами (2026-11-21, `54-…`). **R1+R2 (#201) влиты в верхушку 2026-11-23 (#330, `d9cc4af`)** — юнит-покрытие есть, пилотный prove ещё `not run`. **#334 исправлен (#336, `570eb4b`) и live-proven ×2 + контроль 2026-12-05** (`55-…`: старая сборка росла 4→5, новая 5→1, второй pull остаётся 1). **R3 влит (#338), R6 влит (#339), всё вышло в 2.0.100** (`5f3c0a8`). **Сессия с флагом OFF 2026-12-05 нашла реальный баг R1** (`Modal.on` не существует → OFF-sync молча прерывался); исправлено на `onClose` + settle-guard и **live-proven** (Cancel — без запуска и не запоминается, Accept — запоминается). **R2/R3** — **R2 pass + R3 pass: owner glances 2026-12-06** (длинный label + четыре эффекта; таблица видна, «(inactive)», read-only; #332 закрыт). Сессия **подтвердила S2 live**: OFF-sync очистил тело в TickTick; восстановлено из vault и проверено. #291 и #202 закрыты. **Decision #1 = A.** FMT-OFF закрыт полностью; остался только **Step 8**. `PROC-PR-STACK-MISBASE` зафиксирован: #302 влился в промежуточную ветку и был пере-влит через #303 (`ec91fec`).


## Context

- Релиз **2.0.99** на `abyss-mapping` (2026-11-20, docs-only); история релизов 2.0.47–2.0.99 — в `CHANGELOG.md` и в разделе Validation.
- Abyss-first: задачи живут там, где их кладёт Abyss; TT зеркалит теги/списки и родителей-проекты (`ABYSS_FIRST_PLAN.md`, топология R / CASE-T4 отложена).
- Комментарии Abyss → TickTick **Comments API** (`syncAbyssCommentsViaApi`, по умолчанию вкл.); описание остаётся в `content`.
- Живой vault не трогаем; пилот — только `<pilot-vault>`. Ручной синк. Токен `tp_…` из чата — **отозван** (2026-10-25, [#32](https://github.com/semyon-alekseev-noveo/tt-sync/issues/32)).
- Аналитический мит 2026-10-19 (три аналитика) — см. раздел ниже.

## Target

1. **Надёжный sync без тихих сбоев:** любая ошибка pull/push видна пользователю, чекпоинт не обманывает.
2. **Abyss-комментарии и теги стабильны:** правка дочерней строки и TT-only изменения комментариев доезжают без ручных обходов.
3. **Безопасный запуск на живом vault:** Step 6 (кейсы AF-*) и Step 8, плюс soak NOTE-L3b на пилоте. Один живой прогон, не отдельный набор.
4. **Поддерживаемость:** интеграционный тест `synchronizationInner` есть на ветке. Цикл `main` ↔ `services` снят (`PluginContext`); модуляризация #66 (A–G) закрыта, 0 исключений по размеру файла.
5. **Зелёный CI и релиз:** верхушка проходит `CI / test`, релиз выпускается только с зелёного коммита.

## Validation

- **2.0.97 (2026-11-13, выпущен):** все изменения с 2.0.96 — Sync off kill switch (#287/#288), seal реактивных create/update (#295, prove ×2), detach ghost-маркеров после Reset (#290, prove ×2), list-root `note/*` не промоутится в `#system/project` (#284, prove ×2), Settings UX epic #189, ARCH-SYNC intent×identity (#255), Confirm Rebind (#272/#274), TT dup-create prevention (#279–#281), open-note Delete fix (#275), BUG-TT-TAGFILTER-INBOX (#299 — **фикс оказался нерабочим, см. 2.0.98**), GTD_ARRAY_KEYS (#213), UX-SET-TASKS-FOLDER-COPY (#202), AF-FMT-OFF-SYMBOL-LOSS (#305), AF-FMT-OFF-LIST-MOVE (#306), cycle fix (#300). Артефакты: `main.js`, `manifest.json`, `styles.css`, zip.
- Релиз **2.0.99** (2026-11-20, docs-only): доказательства по хвостам prove (`25`/`36` #317, `41` #318, `42` #319, `#291` #320) и схлопывание #243/#244 (#321). Кода с 2.0.98 не менялось — `main.js` байт-в-байт совпадает с 2.0.98 (`sha256 a3113a4b…88e347`). Артефакты: `main.js`, `manifest.json`, `styles.css`, zip.
- Релиз **2.0.98** (2026-11-13): рабочий фикс #299 — поиск по context-тегу через `slugForContextTag` и маршрутизация в обычном pull-пути (`determineTargetFile` → `fileForNewTickTickTask`). Live prove ×2 на этой же сборке. Артефакты: `main.js` (800 898 B), `manifest.json`, `styles.css`, zip.
- Релиз **2.0.96** (2026-11-03): фикс цикла после **2.0.95** (тег без релиза — публикация остановилась на `check:cycles`).
- Релиз **2.0.94** (2026-10-27): PROC-RELEASE-GATE в `release.yml` (#30); GAP-COMMENT-EDIT PUT (#63/#173); локальный LWW переписывает строку vault (#174); подсчёт `tasks.file` drift (#175).
- Релиз **2.0.93** (2026-10-26): NOTE-BODY-2 (TT body → Abyss `- >` на pull) + FEAT-NOTEBOOK MVP (opt-in TT→vault папка) — оба live **pass** ×2.
- Релиз **2.0.92** (2026-10-26): #66 слайсы A–G (модуляризация, 0 исключений по размеру); BUG-NOTEBOOK-NO-DELETE (#160); восстановление Synchronize после extract `waitForObsidianSync`.
- Релиз **2.0.91** (2026-10-25): AF-GTD-PREFIX `#type/…` → `#gtd/…` с автомиграцией; Option A mover-wins для двух stage-тегов; тихий toast вместо шумного Notice.
- Релиз **2.0.90** (2026-10-25): **AF-GTD-TAG-ADD** Option A + hash-stuck (#140/#141) — last stage tag wins list; vault rewrite; prove×2 pass. Also ships nest/GTD pilot docs. Tag after bump PR merges.
- Релиз **2.0.89** (2026-10-24): **API-seed comment map** from [#120](https://github.com/semyon-alekseev-noveo/tt-sync/pull/120) (#104) — equal-key link upserts the TickTick id so a later TT delete is a mapped miss (no re-POST). Tip prove×2 (API-seed + vault-first) pass before merge; #104 **closed**. BRAT install after tag.
- Релиз **2.0.88** (2026-10-24): **F1/F1b** from [#118](https://github.com/semyon-alekseev-noveo/tt-sync/pull/118) (#104). Box re-prove **fail**: API-seed comment re-POSTed, bullet kept, `syncedLists` empty (`104-live-2.0.88-box.md`). #104 **reopened** until [#120](https://github.com/semyon-alekseev-noveo/tt-sync/pull/120). Vault-first tip prove×2 does not cover that path.
- Релиз **2.0.87** (2026-10-24): **BUG-COMMENT-DELETE-REPOST** from [#112](https://github.com/semyon-alekseev-noveo/tt-sync/pull/112) (#104) — no create on single mapped miss; strip when live GET empty despite stale Dexie count. Owner re-prove on **2.0.87** still **fail** (F1).
- Релиз **2.0.86** (2026-10-23): **TP-COMMENT-TT-DELETE** unit fix from [#108](https://github.com/semyon-alekseev-noveo/tt-sync/pull/108) (#104) — single mapped miss waits for pull. Live **fail** (`104-live-2.0.86.md`).
- Релиз **2.0.85** (2026-10-23): PERF/DELTA slice 5 from [#99](https://github.com/semyon-alekseev-noveo/tt-sync/pull/99) (#98) — cut quiet `getTaskById` / `TP-IDLE-BYID-ZERO`. Live `#85` **pass**: byId **0**, comments **0**, `totalMs` ~7 s (`PERF-DELTA/85-idle-zero-2.0.85.md`). Epic [#62](https://github.com/semyon-alekseev-noveo/tt-sync/issues/62) **closed** (idle/wall-time; `TP-DELTA-*` → [#84](https://github.com/semyon-alekseev-noveo/tt-sync/issues/84)); evidence `PERF-DELTA/62-epic-close.md`. Post-PERF [#102](https://github.com/semyon-alekseev-noveo/tt-sync/issues/102) done; #104 unit on tip.
- Релиз **2.0.84** (2026-10-23): PERF/DELTA slice 4 from [#95](https://github.com/semyon-alekseev-noveo/tt-sync/pull/95) (#94) — empty-thread skip + `deferCommentSweep` / `TP-IDLE-EMPTY-SWEEP`. Live quiet: comments **0**, byId **44**, `totalMs` ~18 s (`PERF-DELTA/84-idle-zero-2.0.84.md`); idle-zero still fail on byId.
- Релиз **2.0.83** (2026-10-23): PERF/DELTA slice 3 from [#91](https://github.com/semyon-alekseev-noveo/tt-sync/pull/91) (#83) — stop double comment-sweep / `TP-IDLE-MANUAL-SCOPE`. Live quiet comments **871** (`PERF-DELTA/83-idle-zero-2.0.83.md`).
- Релиз **2.0.82** (2026-10-23): PERF/DELTA slice 2 from [#88](https://github.com/semyon-alekseev-noveo/tt-sync/pull/88) (#82) — `commentCount` backfill + idle-fast sync / `preparePersistNetwork` gate. Live `TP-IDLE-ZERO` **fail** (`getTaskComments` **1741**; `PERF-DELTA/82-idle-zero-2.0.82.md`).
- Релиз **2.0.81** (2026-10-23): PERF/DELTA slice 1 from [#79](https://github.com/semyon-alekseev-noveo/tt-sync/pull/79) — idle skip `getTaskComments` when vault threads already match `commentCount`. Live `TP-IDLE-ZERO` **fail** (1757 comment GETs; `PERF-DELTA/81-idle-zero-2.0.81.md`).
- Релиз **2.0.80** (2026-10-22): **BUG-COMMENT-VAULT-DUP-KEY** (#27) quiet-sync rewrite; merge [#60](https://github.com/semyon-alekseev-noveo/tt-sync/pull/60); Vitest **701**. Pilot `task-11-16` stays **4** bullets after release deploy (`docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/60-release-2.0.80-smoke.md`). #27 closed; #28/#29 stay open (unit-only).
- Релиз **2.0.79** (2026-10-22): **BUG-COMMENT-EMPTY-VAULT-WIPE** (#28), **BUG-COMMENT-GET-FAIL-OPEN** (#29) via [#58](https://github.com/semyon-alekseev-noveo/tt-sync/pull/58) (also merge collapse for #27, insufficient alone). Vitest **697**. Synchronize smoke **pass**; #27 twins remained until **2.0.80**.
- Релиз **2.0.78** (2026-10-22): modularization tip (**2.0.77**) + re-cut **BUG-COMMENT-ABYSS-VIEW** / **BUG-COMMENT-DUP-STAMP** (was open #24/#26). Combined PR into `abyss-mapping`; closes obsolete #24/#26/#54.
- Релиз **2.0.77** (2026-10-22): **TECH-SYNC-MODULARIZATION** (#31) — PRs #34–#40 on `abyss-mapping` (phases, lifecycle, vault-io, PluginContext, taskParser, TMD, store ports). Vitest **688**. Modularization-only tip (comment fixes were not ancestors).
- Релиз **2.0.76** (2026-10-21): **BUG-COMMENT-DUP-STAMP** — dedupe stamped+plain TT Comments; plain-only POST; skip create when key present. Vitest **685**. Pilot **pass** `docs/pilot/results/BUG-COMMENT-DUP-STAMP/` (`task-11-16` → 4 plain Comments).
- Пилот **2.0.76** (2026-10-21): **#16** open-note/editor — **pass** (4 rows); filed **BUG-COMMENT-VAULT-DUP-KEY** [#27](https://github.com/semyon-alekseev-noveo/tt-sync/issues/27) (vault stamp twins). Evidence `docs/pilot/results/PILOT-BATCH-EDITOR-SAFETY/`.
- Релиз **2.0.75** (2026-10-21): **BUG-COMMENT-ABYSS-VIEW** — Abyss `vault.modify` schedules 5s open-note push; flush without active markdown leaf. Pilot pass `docs/pilot/results/BUG-COMMENT-ABYSS-VIEW/`. Vitest **682**.
- Релиз **2.0.74** (2026-10-21): **BUG-COMMENT-API-POST-500** — v2 comment POST uses webapp body; **PILOT-GATE-TEST-11-12** pass. Vitest **680**.
- Релиз **2.0.64** (2026-10-21): **BUG-COMMENT-BOTH-WAYS** — при расхождении с обеих сторон reconcile пушит vault-only комменты в TT и не пропускает pull TT-only. Vitest **659**.
- Релиз **2.0.63** (2026-10-21): **BUG-COMMENT-TT-AHEAD-NO-DELETE** — не удалять TT Comments, которых ещё нет в vault (push до pull). Включает **2.0.61**/**2.0.62**. Vitest **658**.
- Релиз **2.0.62** (2026-10-21): **BUG-COMMENT-STALE-MAPS** — после массового wipe в TT снова пушит несколько vault-комментов со stale maps; reconcile не блокируется guard `skip` для vault-ahead. Vitest **657**. Пилот — **partial** (`TEST_PLAN.md`).
- Релиз **2.0.61** (2026-10-21): **BUG-COMMENT-NO-MASS-DELETE** — push path no longer deletes mapped TT comments when API list is empty or when adding a new vault bullet. Vitest **655**.
- Релиз **2.0.60** (2026-10-21): hotfix — `vaultHasUnpushedCommentThreads` restores **TP-COMMENT-TT-DELETE** while keeping **BUG-COMMENT-VAULT-AHEAD** push. Vitest **653**.
- Релиз **2.0.59** (2026-10-21): **BUG-COMMENT-VAULT-AHEAD**, **BUG-COMMENT-MERGE-NO-STRIP**, **BUG-COMMENT-MANUAL-PRE-PULL**. Vitest **652**. Superseded by **2.0.60** for TT-delete regression.
- Релиз **2.0.58** (2026-10-21): PR #9 comment sync wire — normalized keys (`planCommentSync`, **BUG-COMMENT-KEY-EQUIV**), no TT wipe when vault has no comment bullets (**BUG-COMMENT-NO-TT-WIPE**), active note in pre-pull push (**BUG-COMMENT-ACTIVE-NOTE**); `SyncRunContext` / `preparePhase` scaffold. Vitest **649**. Пилот NOTE-L3b / comment cases — **not run** (Thinkpad-tts-test).
- Релиз **2.0.57** (2026-10-21): **BUG-DEFERRED-ID-PHASE2-DELETE** (pending marker guard in Phase 2 deletion; `pendingMarkerTaskIds`, prune at sync start). Vitest **635**. Пилот `BUG-DEFERRED-ID-PHASE2-DELETE` — **not run** (vault Thinkpad-tts-test).
- Релиз **2.0.56** (2026-10-21): **BUG-EMPTY-EDITOR-DISK** (`repairEmptyEditorFromDisk`, disk fallback in `readNoteForWrite`, disk sync after open patch). Vitest **634**. Пилот `TP-EMPTY-EDITOR-DISK` — **not run** (vault Thinkpad-tts-test).
- Релиз **2.0.55** (2026-10-21): PR #6 **BUG-OPEN-NOTE-BUFFER** (`syncRead`, defer under caret, `lastVaultSync`, write trace). Vitest **631**. Пилот open-note-buffer и см. `TEST_PLAN.md` — **not run** (vault Thinkpad-tts-test).
- Релиз **2.0.54** (2026-10-20): PR #4 **BUG-STALE-EDITOR-WRITE** (`commitVaultText`, journal editor patches); PR #5 mass-deletion / empty-side guard. Vitest **625**. Пилот hotfix и `TP-EMPTY-SIDE-GUARD` — **not run** (`TEST_PLAN.md`).
- Релиз **2.0.47:** `npx vitest run` — 67 файлов, 550 тестов.
- Пилот **2.0.48** (2026-10-20): debounce/open-note — pass; NOTE-L3b / Comments API — **fail**; DEL-1 — pass. Детали в `TEST_PLAN.md`, `ABYSS_FIRST_CASES.md`, `CHANGELOG.md`.
- Релиз **2.0.53** (2026-10-20): idle sync без `getTaskById` на тихую задачу; эхо по `etag`; `getTaskComments` только при расхождении `commentCount`. Vitest **589**. Пилот `TP-IDLE-ZERO` — not run.
- Релиз **2.0.54** включает **EMPTY-SIDE-GUARD**: порог массового удаления и пустая сторона держат удаления и чекпоинт. Пилот `TP-EMPTY-SIDE-GUARD` — **not run**.
- Релиз **2.0.52** (2026-10-20): vault-комментарий сохраняется при перерисовке строки; пилот NOTE-L3b — not run.
- Релиз **2.0.51** (2026-10-20): PR #3 — `lastVaultPushWallMs`, delta `add`; пилот NOTE-L3b — **fail**.
- Релиз **2.0.50** (2026-10-20): PR #2 — id index, file-run cache, `[perf]`; 584 tests. Пилот TP-PERF-* частично (`TEST_PLAN.md`).
- Детали и даты прогонов — в `CHANGELOG.md`.

## Problems

| ID | Приоритет | Статус | Суть |
|----|-----------|--------|------|
| **PROC-CI-CYCLES-RED** | P0 | **shipped** в 2.0.97 (#300 `945d182`) | `check:cycles` падал на верхушке из-за цикла `pluginContext → EventHandlerService → settings → syncEnabled → settingsstore`. Цикл `settings ↔ settingsstore` разорван (стор регистрируется колбэком); allowlist сокращён **118 → 56**. Tests + build + sizes зелёные; влито и выпущено. |
| **UX-SET-SYNC-MASTER-OFF** | P1 | **resolved** ([#287](https://github.com/semyon-alekseev-noveo/tt-sync/issues/287) / [#288](https://github.com/semyon-alekseev-noveo/tt-sync/pull/288)) | Интервал 0 ≠ выключение синка. Появился kill switch `syncEnabled` + тумблер Sync Control; авто/reactive пути гейтятся, ручной Synchronize работает. Owner live pass (`49-…`). |
| **BUG-SYNC-OFF-REACTIVE-CREATE** | P0 | **resolved** ([#295](https://github.com/semyon-alekseev-noveo/tt-sync/issues/295)) | При Sync off диск всё равно создавал/обновлял задачу на DON-253. Seal реактивных путей + сверка с диском. Prove ×2 на `76cf71c`; первый hot-swap прогон **fail** сохранён и не зачтён. |
| **BUG-GHOST-MARKER-AFTER-RESET** | P0 | **resolved** ([#290](https://github.com/semyon-alekseev-noveo/tt-sync/issues/290)) | После Reset / Dexie-miss `ticktick_id` в vault без задачи в TT оставался «живым». Теперь vault-only + TT miss → detach. Prove ×2 @ `a1946a6` (`51-…`). |
| **BUG-LISTROOT-NOTE-PROMOTE** | P0 | **resolved** ([#284](https://github.com/semyon-alekseev-noveo/tt-sync/issues/284)) | Projects list-root с `note/<slug>` без тега `project` промоутился в `#system/project`. Prevention #285. Prove ×2 @ `358690e` (`47-…`); грязная иерархия восстановлена (`48-…`). |
| **ARCH-SYNC-INTENT-IDENTITY** | P0 | **resolved** ([#255](https://github.com/semyon-alekseev-noveo/tt-sync/issues/255)) | Проход идентичности перед разрушительным планом; порог массового удаления считает только destructive. Prove ×2 (`39-…`). |
| **UX-SYNC-CONFIRM-REBIND** | P1 | **resolved** ([#272](https://github.com/semyon-alekseev-noveo/tt-sync/issues/272)) | Confirm предлагает Rebind. Остаток `BUG-CONFIRM-REBIND-DUP` — **live-prove ×2 pass** 2026-11-17 на 2.0.98 (`41-…`). |
| **BUG-CREATE-MATCH-UNDEF** | P1 | **shipped + live pass ×2**; issue **закрыт** ([#291](https://github.com/semyon-alekseev-noveo/tt-sync/issues/291)) | Двойной Notice на create: «created» + «Failed to add … reading 'match'». Фикс влит (#293); live prove ×2 прошёл 2026-11-17 на 2.0.98 (`53-…`). Issue закрыт 2026-12-05. |
| **BUG-TT-TAGFILTER-INBOX** | P1 | **closed** — 2.0.98 ([#299](https://github.com/semyon-alekseev-noveo/tt-sync/issues/299)) | Задача, добавленная в TT в отфильтрованном по тегу заметки виде, уезжает в Inbox вместо строки заметки. Фикс из 2.0.97 оказался нерабочим (живой prove 2026-11-13: задача с `note/don-253` попала в `abyss-active.md`). Две причины: (1) `getFilepathForNoteTag` сравнивал слаг `don-253` с basename `don-253.md` → всегда `undefined`; (2) маршрутизация была только в модалке orphan-Add, а не в обычном pull (`determineTargetFile` → `fileForNewTickTickTask`). Исправлено в #313 (`6a91fdf`): обе стороны поиска идут через `slugForContextTag`; `fileForNewTickTickTask` принимает `contextNoteFile` перед capture/list, `determineTargetFile` резолвит его из тега. Регресс-тест red → green; живой prove **×2** на 2.0.98 (`DON-253.md:98` / `:99`). Вышел в 2.0.98, issue закрыт. |
| **GTD_ARRAY_KEYS** | P2 | **shipped** в 2.0.97 ([#213](https://github.com/semyon-alekseev-noveo/tt-sync/issues/213)) | `statusListMappings` не входил в wipe-guard: пустые дефолты могли затереть настроенную таблицу статус→список. Добавлен в `GTD_ARRAY_KEYS`; `wouldWipeGtdFromDisk` теперь зеркалит `preserveGtdFromDisk` по всем четырём массивам. Юнит `GTD-ARRAY-KEYS`. Влит #301 (`00ff923`), вышел в 2.0.97; пилотные строки `not run`. |
| **FMT-OFF-LOSSY** | P2 | **analysis** ([#201](https://github.com/semyon-alekseev-noveo/tt-sync/issues/201)) | Выключение `abyssTasksFormat` на настроенном Abyss-пилоте — не переключение режима, а потеря данных: символы `[/] [!] [?] [=] [~]` схлопываются в `[ ]` при pull, тела `- >` отвязываются и тело в TT может очиститься, заглушки `TTS-*` возвращаются, строка может переехать в другой файл. Матрица ON/OFF: `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`. Рекомендации R1–R6. R4 → **#305** — live prove ×2, закрыт (2026-11-14); R5 → **#306** — live prove ×2 + контроль, закрыт (2026-11-21). R1–R3 + R6 — owner **принял все** 2026-11-22 (`docs/pilot/FMT-OFF-R1-R3-DECISIONS.md`); **R1+R2 влиты** (#330), **R3 влит** (#338), **R6 влит** (#339) — всё вышло в **2.0.100** (`5f3c0a8`). **R1 live pass 2026-12-05 (`56-…`); R2/R3 owner pass 2026-12-06**. **S2 подтверждён live** (OFF-sync очистил TT-тело; восстановлено). Issue #201 закрыт ещё 2026-11-12; R1–R6 ведутся дочерними. |
| **AF-FMT-OFF-SYMBOL-LOSS** | P1 | **closed** — 2.0.97 ([#305](https://github.com/semyon-alekseev-noveo/tt-sync/issues/305)) | `abyssTasksFormat` OFF не должен схлопывать символы чекбоксов на pull при заданной `statusListMappings`. List-driven restore в `convertToLine.ts`; юнит red → green. Влит #309 (`78d8a82`), вышел в 2.0.97. **Живой prove ×2 (2026-11-14, изолированный scratch-vault):** при OFF `WIP → [/]`, `nextAction → [!]`, символы следуют за новым списком после переносов. Issue закрыт. |
| **AF-FMT-OFF-LIST-MOVE** | P2 | **closed** — 2.0.97 + live prove ×2 2026-11-21 ([#306](https://github.com/semyon-alekseev-noveo/tt-sync/issues/306)) | Перенос строки блокируется, пока активен Abyss-config. `abyssLineInPlace` в `src/syncScope.ts` + `persistTasksToFile`; юнит red → green. Влит #310 (`5190686`), вышел в 2.0.97. Первый живой prove (2026-11-14) не дал результата (плоские заглушки делают путь недостижимым). **Живой prove ×2 + причинный контроль 2026-11-21** на пилоте с настоящими default-project фикстурами (палитра «set default project for file»): гейт держит строку, сборка с выключенным гейтом её переносит (`54-…`). Issue закрыт. |
| **BUG-NOTE-BODY-ACCUMULATE** | P1 | **fixed + live pass ×2** ([#334](https://github.com/semyon-alekseev-noveo/tt-sync/issues/334), #336 `570eb4b`) | На relink `- >`-регион получал дубликаты вместо замены. Причины: `abyssRegionEnd` останавливался на первой whitespace-only строке (классический диалект пишет пустые строки с двумя пробелами), а `Math.min(indent)` брал за базу более мелкий классический блок → реальные `- >` строки классифицировались как `keep`. Фикс: регион идёт через отступленные пробельные строки; база — из сгенерированного блока; `mergeAbyssBlock` удаляет дубли классического диалекта. Реальный пилот: 4 копии + classic → **1**; два полных pull — 1; ids сохранены (168/28); TT не менялся. Evidence `UX-OBS-TT-SOAK/55-…`; issue закрыт. |
| **UX-SET-STATUS-OFF-RO** | P2 | **closed — pilot pass** (R3, [#332](https://github.com/semyon-alekseev-noveo/tt-sync/issues/332)) | При `abyssTasksFormat` OFF таблица статус→список **видна, но read-only** с бейджем «inactive» (#338). Owner glance **pass 2026-12-06**: видна, «(inactive)», read-only; после ON — редактируема. Issue закрыт. |
| **LEAVING-ABYSS-MODE** | P3 | **open** (R6, [#333](https://github.com/semyon-alekseev-noveo/tt-sync/issues/333)) | Docs-страница `docs/pilot/LEAVING-ABYSS-MODE.md`: безопасная последовательность выхода из Abyss-режима (сначала данные, потом флаг), что остаётся lossless после R4/R5, что нет. Ссылка из help R2 уже стоит в #330. |
| **UX-SET-TASKS-FOLDER-COPY** | P3 | **shipped** в 2.0.97 ([#202](https://github.com/semyon-alekseev-noveo/tt-sync/issues/202)) | Help у GTD «Tasks folder» читался как классический режим per-list файлов. Теперь на Abyss/GTD пути текст говорит, что list-зеркал нет и папка всегда в push scope; на классическом пути остаётся старый текст. #302 влился в промежуточную ветку, а не в `abyss-mapping` (`PROC-PR-STACK-MISBASE`); пере-влит #303 (`ec91fec`), вышел в 2.0.97. Abyss-строка — **owner glance pass 2026-11-22**; classic/save — `not run` (unit покрывает предикат). **Issue закрыт 2026-12-05.** |
| **BUG-OPENNOTE-DELETE-CONFIRM** | P1 | **live pass ×2** (2026-11-17, 2.0.98) | Delete/Backspace в открытой заметке вызывал PushDeleteTT Confirm. Фикс unit (keyup `deletedTaskCheck` убран); повторной live-prove **×2 pass** (`42-…`). |
| **BUG-RESET-CACHE-DELETE** | P1 | **resolved** (pass ×2 2026-11-14, #317) | После Reset Synchronize предлагал удалить строки vault по pre-wipe id. Ghost detach — ожидаемая честность; owner Reset→Synchronize ×2 **pass** (`25-…`). |
| **UX-NOTICE** | P2 | **resolved** (pass 2026-11-14, #317) | Тексты create vs reattach и модалки кэша — owner glance **pass** (`36-…`, один прогон); подписи в чеклисте `50` обновлены. |
| **BUG-COMMENT-1** | P1 | resolved в 2.0.47 | Комментарии не синкались при неизменном hash; нужен live-soak NOTE-L3b |
| **BUG-TAG-1** | P2 | mitigated в 2.0.47 | Дубли `note/`/`proj/`; на «грязных» задачах нужен один re-sync (CTX-D2) |
| **BUG-SYNC-SILENT-FAIL** | P1 | fixed on this branch | `getUpdatedTasks` бросает `TickTickPullError`, `syncTickTickWithDexie` пробрасывает, `synchronizationInner` возвращает `{ok:false}`. Notice: «Sync failed: …». Чекпоинт не двигается. Не релиз |
| **BUG-NOTICE-1** | P1 | fixed on this branch | Текст загрузки собирается в `formatPluginLoadedNotice` (`src/sync/result.ts`), без сломанного приоритета `+` / `?:` |
| **BUG-COMMENT-INLINE** | P1 | fixed on this branch | Дочерняя comment/description строка вызывает `checkLineForModifications` родителя. Соседние comment-буллеты — отдельные треды (`extractAbyssCommentThreads`) |
| **RISK-OPEN-FILE-EDIT** | P1 | mitigated on this branch | После 5 с тишины `editor-change` пушит строки с `ticktick_id`, кроме незакрытой строки захвата (`%%`). **BUG-COMMENT-ABYSS-VIEW**: `vault.modify` тоже планирует тот же debounce (Abyss view); flush не требует active markdown leaf. |
| **BUG-COMMENT-ABYSS-VIEW** | P0 | **pass** (**2.0.75**) | Коммент из Abyss view → TT Comments: `vault.modify` планирует 5s push; flush без active markdown leaf. Evidence: `docs/pilot/results/BUG-COMMENT-ABYSS-VIEW/`. Issue #23. |
| **BUG-COMMENT-DUP-STAMP** | P0 | **pass** (**2.0.76**, on tip **2.0.78**) | После Abyss push: пары stamped+plain в TT Comments на один vault-тред. Fixed: dedupe by key, plain-only POST, skip create when key present. Issue [#25](https://github.com/semyon-alekseev-noveo/tt-sync/issues/25) closed. |
| **BUG-PULL-COMMENT-STALE** | P2 | fixed on this branch | `vaultLineBehindTask` сравнивает отпечатки Comments API. `getTaskById` только если заголовок/статус/content уже совпали; повторного вызова в цикле vault-sync нет. Комментарии кэшируются на задаче (`_apiComments`) |
| **RISK-PULL-WINS-LOCAL** | P2 | **risk-accepted** (unit) — pilot **not run** ([#174](https://github.com/semyon-alekseev-noveo/tt-sync/issues/174)) | Local LWW win keeps the Dexie task and drops the older remote body. A vault line whose hash differs from that winner is rewritten from the local task (title, status, content). Dirty-flag vs bookkeeping `modifiedTime` stays out of scope. |
| **BUG-COMMENT-MAP-ORPHAN** | P2 | fixed on this branch | `deleteCommentMapsForTask` вызывается из `TaskRepository` (delete/hard delete/purge), `markTaskDeleted` и pull при удалённой на TT задаче |
| **PILOT-GATE-TEST-11-12** | P0 | **pass** (**2.0.74**) | `test-11-12` → TT Comments `comment 1` + `test-new-verision`. Evidence: `docs/pilot/results/PILOT-GATE-TEST-11-12/16-phase-3b-verify.md`. Корневой фикс **BUG-COMMENT-API-POST-500** (#21). Issues #10–#14/#21 closed. |
| **BUG-COMMENT-NO-PUSH** | P0 | **resolved** on **2.0.89** (also **2.0.85**) | Child comment → TT Comments; vault bullet kept. Evidence: `NOTE-L3B-RECHECK/65-note-l3b-2.0.89.md` (#65). Historical **2.0.51** fail. |
| **BUG-STALE-EDITOR-WRITE** | P0 | **resolved** (**2.0.54** code; pilot cluster **pass** on **2.0.76** / [#16](https://github.com/semyon-alekseev-noveo/tt-sync/issues/16)) | Открытая заметка переписывалась из снимка до Comments API. |
| **BUG-OPEN-NOTE-BUFFER** | P0 | **resolved** (**2.0.55** code; same #16 pilot **pass**) | Буфер открытой заметки откатывался при sync/push. |
| **BUG-EMPTY-EDITOR-DISK** | P0 | fixed в **2.0.56** (pilot **pass** on **2.0.76**) | Диск с текстом, markdown view пустой после reopen. **TP-EMPTY-EDITOR-DISK** pilot pass `#16`. |
| **BUG-DEFERRED-ID-PHASE2-DELETE** | P0 | fixed в **2.0.57** (pilot **not run**) | Создание в TT при открытой daily note: id в файл отложен (`commitVaultText` caret), Dexie уже знает задачу → ложный «удалена из Obsidian»; в строке нет `%%[ticktick_id:: …]%%`, Abyss view пусто. Guard: `registerPendingMarkerTaskId`, skip Phase 2 delete, `prunePendingMarkerTaskIds` at sync start. |
| **BUG-ACTIVEZONE-COMMENT-SHUFFLE** | P1 | **resolved** on **2.0.89** tip (#134) | `repairProjectNoteTasks` keeps Abyss comments with each sibling (#19). Pilot **pass** ×2: `BUG-ACTIVEZONE-COMMENT-SHUFFLE/19-prove-2.0.89.md`. |
| **BUG-TICKTICK-ID-LEAK** | P1 | mitigated in code; live confirm not run | Canonical `%%[ticktick_id:: <24hex>]%%` wins; loose fragment is stripped from the title (`bugTicktickIdLeak.test.ts`). Pilot lines were not re-scanned in the #63 pass. A title already saved in TickTick with the loose fragment stays until manual edit or delete. Not a live pass. |
| **AF-GTD-TAG-ADD** | P1 | **resolved** (#140+#141+#144) | Option A **kept** (PO 2026-10-25). Independence from Abyss: exclusivity in TTS. Intent **AF-GTD-STAGE-MOVE**. Planned rename `type/*`→`gtd/*`: `docs/pilot/AF-GTD-PREFIX.md`. Checkbox GTD parked. |
| **NOTE-BODY** | P2 | **resolved** ([#152](https://github.com/semyon-alekseev-noveo/tt-sync/issues/152)) | BODY-1/wipe/BODY-2 live **pass** ×2. `NOTE-BODY/03-live-body2-tip.md`. |
| **FEAT-NOTEBOOK** | P2 | open (M–L); MVP live **pass** | MVP TT→vault ×2 — [#159](https://github.com/semyon-alekseev-noveo/tt-sync/issues/159); `166-mvp-tt-to-vault-live.md`. Bi-di still open. |
| **BUG-NOTEBOOK-NO-DELETE** | P1 | **resolved** (#162) | Vault→TT delete skips Notebook — [#160](https://github.com/semyon-alekseev-noveo/tt-sync/issues/160). |
| **GAP-COMMENT-EDIT** | P2 | fixed on branch (unit); live not run | Unambiguous comment edit uses `PUT .../comment/{cid}` with `{ title }` and keeps the id. PUT failure falls back to delete+add. Two key changes in one sync are not paired. `origin: remote` is not overwritten. |
| **RISK-DUAL-STORE** | P2 | **risk-accepted** (unit) — pilot **not run** ([#175](https://github.com/semyon-alekseev-noveo/tt-sync/issues/175)) | Task body lives only in Dexie `tasks`. `files` stores the path and `defaultProjectId`. `FileMetadataService` builds `TickTickTasks` from `tasks.file` and does not persist that list. Each file pass counts and `log.warn`s three drifts for non-deleted tasks: (1) `tasks.file` set and that path missing from `files`; (2) `tasks.file` empty while a note has `%%[ticktick_id:: <24hex>]%%`; (3) that marker only in a different file than `tasks.file`. All three zero: no warning. No write. No auto-repair. |
| **RISK-LARGE-VAULT** | P2 | partial (#62 slice 1) | `idsPresentInVault` + file cache; idle `getTaskById` already 0; idle `getTaskComments` only on count mismatch / unknown count / stamp twins (not every vault thread). `ensureVaultFilesRegistered` reads the files table once, then only registers unseen `.md` paths. |
| **TECH-START-1** | P2 | mitigated (#86, unit) | Startup full pull runs outside blocking `pluginLoad` (`startStartupSync`), same delay/full sync; register scan indexed with one files-table read. Pilot startup wall-time **not measured** yet. |
| **TECH-API-1** | P1 | partial (playbook + contract via [#66](https://github.com/semyon-alekseev-noveo/tt-sync/issues/66)) | Live TT breakage risk remains; #66 closed for modularization DoD |
| **TECH-CIRC-1 / GOD-1/2** | P2 | **resolved** ([#66](https://github.com/semyon-alekseev-noveo/tt-sync/issues/66) A–G) | Cycle CI + 0 file-size exceptions on tip |
| **DOC-STALE-1** | P3 | mitigated on this branch | Канон: `DEV_FLOW.md`, `PO_STATUS.md`, `ABYSS_FIRST_PLAN.md`. `docs/archive/GTD_SYNC_*`, `docs/archive/TT_ABYSS_ROADMAP.md`, `docs/archive/SYNC_PROJECTS_AND_SUBTASKS.md` — архив. Comments API описан в `ABYSS_NOTES_ALIGNMENT.md` |
| **SEC-CREDS-1** | P1 | **resolved** 2026-10-25 | `tp_…` revoke + live auth: session cookie (not Open API); autologin password-in-`data.json` stays opt-in — exclude from vault sync if on. Step 8.0 in `ABYSS_FIRST_PLAN.md`. [#32](https://github.com/semyon-alekseev-noveo/tt-sync/issues/32). |
| **UX-ABYSS-STATUS-SRC** | P1 | **not DoR** ([#185](https://github.com/semyon-alekseev-noveo/tt-sync/issues/185)) | Abyss format should read task + project statuses from `abyss-tasks` `data.json`. Cases drafted (`docs/pilot/UX-ABYSS-STATUS-SRC.md`). Owner must confirm overlay vs derived lists, missing-plugin fallback, and project status → TT entity before code. Pilot **not run**. |
| Прежние | — | mitigated | Pilot `data.json` drift **resolved** on Thinkpad-tts-test **2.0.89** ([#64](https://github.com/semyon-alekseev-noveo/tt-sync/issues/64)). |

## Redo journal

Каждый синк пишет журнал `<vault>/.tickticksync/journal/YYYY-MM-DD.jsonl` до изменения (`src/redo/log.ts`). Откат: палитра **Undo last sync (preview first)** и **Preview undo of last sync (dry run only)** (`planUndo` в `src/redo/rollback.ts`, команды в `src/redo/commands.ts`). Откат сам пишется в журнал. Выключить плагин: Settings → Community plugins → TickTickSync. **Пилотный soak: да (2026-12-23, сборка 2.0.107, `abyss-mapping` @ `4ab8f92`)** — open/closed notes, undo и restore task version; evidence `docs/pilot/results/STEP7-AF-PILOT-SOAK/redo-journal-soak.md`. Наблюдение: при патче открытой заметки за один синк пишутся два одинаковых `file`/`line` записи, preview показывает restore дважды; применено 2 изменения, дубль пропущен. На основном vault откат не прогонять.

## To Be Done

Порядок. Step 8 не открывать, пока 1–3 не зелёные.

1. **[done 2026-11-12] PROC-CI-CYCLES-RED** — фикс влит #300 (`945d182`), CI зелёный, вышел в 2.0.97.
2. **Объявление сборки пилота — сделано (2026-11-13):** пилотный vault на **2.0.98**, байт-в-байт с релизным артефактом (`sha256 a3113a4b…88e347`) — те же байты, что прошли live prove ×2 по #299. Ранее объявленные сборки (2.0.97 и tip-сборки `5190686` / `ec91fec` / `00ff923` / `945d182`) больше не действуют.
3. **[done 2026-11-21] Закрыть хвосты prove** (`docs/pilot/results/UX-OBS-TT-SOAK/50-owner-live-tails-checklist.md`) — все пять закрыты:
   - [x] `41-…` — prove ×2 pass 2026-11-17 (#318).
   - [x] `42-…` — prove ×2 pass 2026-11-17 (#319).
   - [x] `25-…` — Reset → Synchronize ×2 pass 2026-11-14 (#317).
   - [x] `36-…` — strip-marker + orphan glance pass 2026-11-14 (#317).
   - [x] #291 — живой Notice на create prove ×2 pass 2026-11-17 (#320).
4. **[done 2026-11-13] #299** `BUG-TT-TAGFILTER-INBOX` — фикс из 2.0.97 **не работал** (живой prove). Исправлен в #313 (`6a91fdf`), живой prove **×2** прошёл, вышел в **2.0.98**, issue закрыт.
5. **[done 2026-11-17] #243/#244 схлопнуты** — #244 закрыт как duplicate #243; #245 остаётся единственным продуктовым решением (parent vs tags-only).
6. **#213** — вышел в 2.0.97 (#301, `00ff923`). Пилотные строки в `TEST_PLAN.md` остаются `not run`.
7. **[done 2026-11-22] #202** — вышел в 2.0.97 (#303, `ec91fec`); Abyss-строка пилота — **pass** глазом owner 2026-11-22; classic/save остаются `not run`.
8. **[done 2026-11-21] #172** — ruleset `abyss-mapping required CI` (27795106) активен: обязателен check-run **`test`** (job workflow CI, context `"test"`, integration 15368; строка `CI / test` для PR-only workflow не матчится и блокировала merge), strict. Красная верхушка больше не вольётся.
9. **#201** — **анализ опубликован 2026-11-12** (`docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`); issue закрыт ещё 2026-11-12, R1–R6 ведутся дочерними. **Всё вышло в 2.0.100** (`5f3c0a8`): R1+R2 #330, R3 #338, R6 #339, R4 #305, R5 #306. **R1, R2 и R3 — pass** (R1 live; R2/R3 owner 2026-12-06).
10. **[done 2026-12-05] #334 BUG-NOTE-BODY-ACCUMULATE** — исправлен (#336, `570eb4b`), live pass ×2 + контроль (`55-…`); регион заменяется, дубли схлопнуты, ids сохранены.
11. **[done 2026-12-06] #332 R3 / #333 R6** — R3 read-only таблица (#338); **R3 pilot pass owner 2026-12-06**, #332 закрыт. R6 docs (#339), #333 закрыт. Осталось только **строка R2** (label тумблера) — подтверждение owner.
12. **Опционально / parked:** #185, #159, #78, #245. Product decision brief: `docs/PRODUCT-DECISIONS-2026-12-23.md`. #214 epic and #218 DeletionPolicy closed 2026-12-23 (owner: refactor not needed now).
13. **Step 8 (живой vault)** — ранбук составлен 2026-11-22 (`docs/pilot/STEP8-LIVE-GATE-RUNBOOK.md`); гейт **закрыт**. **Decision #1 решён: A (2026-12-05)** — живой `taskIgnoreQuery` пустой. Осталось: pre-flight NOTE-L3b/CTX-D2, бэкап живого vault + креды 8.0 в том же прогоне. (#202 glance — сделан.)



## Аналитический мит 2026-10-19

**Analyst A — Abyss-задачи**
- Цепочка: строка Abyss → `convertLineToTask` → `TaskModificationDetector` (hash) → `syncAbyssCommentsToTickTick` → TT; обратно `fileOperation` → `convertTaskToLine`/`mergeAbyssBlock`.
- Дыры: правка дочерней строки не пушится; pull не видит TT-only комментарии; delete+recreate при правке; сироты `taskCommentMaps`.
- Тест `taskModificationCommentSmoke` считает hash через `abyssLinesToNote`, а прод использует `abyssDescriptionToNote` — тест может не ловить регрессию.
- Доки отстают от кода (Phase 1 уже в 2.0.46–2.0.47).

**Analyst B — архитектура плагина**
- Слои: `main.ts` → `TickTickService` (god-class) → Dexie/репозитории → `VaultSyncCoordinator`/`fileOperation`; `Tick` — неофициальный API-клиент.
- Связность: цикл `main` ↔ `services` снят (`PluginContext`); глобальные синглтоны (`getSettings`, `db`, `getTick`), дубль `FileOperation`.
- Нет тестов: `EventHandlerService`, `FolderSyncService`, `main.ts` lifecycle, `Tick`, полный `synchronizationInner`.
- BUG-NOTICE-1 подтверждён.

**Analyst C — стабильность sync**
- Жизненный цикл: startup full pull → `pushLocalEditsFirst` → pull в Dexie → `VaultSyncCoordinator` → `syncFiles`; конфликты по `modifiedTime`, 3-way merge на push.
- Главный риск — тихие ошибки pull/UI; затем активный файл без push, LWW «локальный побеждает», O(vault×tasks) сканы, двойное хранилище.

**Противоречия и их разрешение**
- C назвал сбой pull P0 («чекпоинт сдвигается») — **проверкой по коду не подтверждено**: при ошибке чекпоинт остаётся прежним (потери данных нет). Понижено до P1 как «тихий сбой» → BUG-SYNC-SILENT-FAIL.
- B: `SyncMan` — дублирующий движок; C: «не используется». Факт: `syncTickTickToObsidian` мёртв (вызов закомментирован), но `forceUpdates` живой (`services/index.ts`). Вывод: удалять только мёртвую часть.
- A считает «рассинхрон комментариев» багом задач, C — частным случаем LWW/`vaultLineBehindTask`: **общая корневая причина** — pull-детектор «строка отстаёт от задачи» не учитывает комментарии, а push-триггеры завязаны на родительскую строку.

**Общие корни**
1. Отсутствие fail-closed и наблюдаемости sync (тихие catch, «Sync completed» безусловно).
2. Триггеры push/pull завязаны на родительскую checkbox-строку и mtime, а не на полный состав блока (дети, комментарии, активный файл).
3. Нет интеграционных тестов поверх моков → регрессии 2.0.46/2.0.47 нашли вручную.
4. Большие связанные модули и неофициальный API повышают цену изменений.

**Консенсус:** сначала надёжность и видимость sync, затем live-soak, и только потом рефакторинг. На живой vault не выходить до Step 8.

**Проверка после мита (эта ветка, код, не номера строк из отчёта):**
- Тихий pull и notice закрыты тестами `BUG-SYNC-SILENT-FAIL` / `BUG-NOTICE-1`.
- Утверждение «прод хеширует через `abyssDescriptionToNote`, а тест через `abyssLinesToNote`» **не подтвердилось**. Оба пути хеша в `TaskModificationDetector` используют `abyssLinesToNote`. `abyssDescriptionToNote` — только тело `content` на push.
- Соседние comment-буллеты склеивались в один тред. Теперь каждый буллет — свой тред.
- Интеграционный тест `synchronizationInner` есть. Живые кейсы по-прежнему не прогнаны.

**Опорные mermaid-схемы при багфиксе (слои, цикл sync, Abyss comments, матрица безопасного diff):** [`docs/ANALYST_REFERENCE_DIAGRAMS.md`](docs/ANALYST_REFERENCE_DIAGRAMS.md). Процесс analyst → test → fix: [`DEV_FLOW.md`](DEV_FLOW.md).

---

## Приложение: история решений PO (2026-10-16)

Ниже — прежний бриф без изменений по существу (контекст первого sync, решения по topology R / Abyss-first).

---

## 1. What we wanted to learn

Can TickTickSync (Abyss fork) safely bidirectional-sync with Obsidian for a GTD/Abyss workflow, specifically:

| Direction | Desired behavior |
|-----------|------------------|
| **TickTick → Obsidian** | Parent tasks in TT list **Projects** become Obsidian project notes via **project scheme template** (`system/project`, `## Active Zone`, frontmatter `ticktick_id`) under `10 Projects/` |
| **Obsidian → TickTick** | Obsidian project notes (same scheme) create/update parent tasks in TT list **Projects**; inline/Active Zone tasks stay as children |

---

## 2. What actually happened (first sync)

| Area | Result |
|------|--------|
| Login | OK (session cookie; **not** Open API `tp_…` token) |
| Defaults | **Unlimited sync** (empty Sync Tag / Sync Project) → mirrored **all** TT lists into vault root (`Inbox.md`, `Projects.md`, …) |
| Obsidian (test) | ~123 tasks written with `ticktick_id`; Abyss format was off on first pull |
| TickTick (live) | ~123 titles got Obsidian file links; tag `ticktick` injected; 2 test tasks created |
| Real vault `Thinkpad` | Not modified |
| Limited soak | Failed — limits were wiped on login |

**Cleanup (2026-10-16):** TickTick restored via official MCP (`batch_update_tasks` + `delete_task`): stripped Obsidian links from titles, removed `ticktick` tags (~120 tasks), deleted TTS samples A/B. Verified: filter `tag=ticktick` → empty; probe titles clean.

Test-vault plugin settings hardened (do not re-enable full sync): Sync Tag `tts-test`, interval 86400s, `fileLinksInTickTick=noLink`, `stopInjectingTickTickTag=true`, `projectSchemeEnabled=true`.

---

## 3. Desired product behavior (for PO analysis)

### Project scheme (already in fork code — pilot)

Source: `src/projectScheme.ts`, `src/services/ProjectSchemeService.ts`

- Obsidian note with tag `system/project` in folder `10 Projects/` ↔ TT **parent** task in list `Projects` (tags `project` + `obsidian`).
- Template includes: frontmatter (`status`, `ticktick_id`, …), `# Title`, `## Overview`, `## Active Zone`.
- Subtasks live in Active Zone (and notes linked via `project:`); parents are not written as checkbox lines.
- Status sync: note `status` done-like ↔ parent completed (3-way via `projectSnapshot`).

### Gaps / decisions needed from PO

1. **Default safety:** Should empty Sync Tag/Project stay “sync everything”, or should a fresh install default to “pull nothing until configured”?
2. **Link injection:** Default `fileLinksInTickTick=taskLink` polluted live TT titles — should default be `noLink` for Abyss builds?
3. **Tag injection:** Default injects `#ticktick` into TT — keep, or default `stopInjectingTickTickTag=true`?
4. **Project scheme scope:** Sync **only** list `Projects` + project notes (ignore Inbox / nextAction / …), or full account + scheme as overlay?
5. **Single-file vs per-list files:** Abyss GTD often wants `newTasksFile` + tag→list mapping; project scheme wants `10 Projects/*.md`. Confirm preferred topology.
6. **Publish fork?** Still open (`TODO.md`).

---

## 4. Recommended next experiment (after PO OK)

1. Keep plugin **disabled** or Sync Tag limited until settings confirmed in UI.  
2. Enable **only** project scheme path: Sync Project = `Projects` (or Sync Tag reserved for projects).  
3. `fileLinksInTickTick=noLink`, stop injecting `ticktick` tag.  
4. Sync one TT Projects parent → expect one note under `10 Projects/` from template.  
5. Create one Obsidian `system/project` note → expect parent in TT Projects.  
6. Do **not** touch live vault until this passes.

---

## 5. Ask for PO

**§1 target scheme:** approved by owner 2026-10-16 (TT Projects ↔ Obsidian project notes both ways).

Still open for later (not blocking): defaults in §3 (items 1–5).

**Next:** limited soak — sync **only** list `Projects`, one parent task / one note.

## 6. PO decision (2026-10-16)

**Abyss-first principles P1–P6:** **confirmed** — see `ABYSS_FIRST_PLAN.md` §1. Topology R canonical list-file (CASE-T4) **parked** for v1.

---

## 6a. PO decision (proposed 2026-10-16, topology R era)

Full analysis: `docs/archive/GTD_SYNC_RESEARCH.md` (hypotheses A/B, recommended R, test plans, open questions §9). **Executable scenarios:** `docs/archive/GTD_SYNC_CASES.md` (CASE-* IDs, preconditions, expected Obsidian + TickTick, pilot matrix §9).

**Answers to §3 open points**

| §3 item | Proposed decision |
|---|---|
| 1 Default scope | A fresh install syncs **nothing** until lists are chosen (new `syncedLists`; empty = no sync + notice). |
| 2 Link injection | Fork default `fileLinksInTickTick=noLink`, `taskLinksInObsidian=noLink`. |
| 3 Tag injection | Fork default `stopInjectingTickTickTag=true`. |
| 4 Project scheme scope | Scheme is an **overlay** on an allow-listed account: list `Projects` + project notes in `10 Projects/`; other lists only if allow-listed. |
| 5 Topology | **R:** one file per GTD list in `30 Tasks/TickTick/` (no root files), GTD state by tag (`type/*` ↔ list), context by tag, projects by scheme. Hub file (`newTasksFile`) stays a fallback. |
| 6 Publish fork | Still open. |

**Why R:** the owner named `NextAction.md`, `Planned.md`… as the target, so list files stay; tags decide the list on push so inline tasks work anywhere; projects stay the only parent/child object.

**Test vault hardened (2026-10-16 follow-up):** `SyncTag=tts-test`, `projectSchemeEnabled=true`, `TickTickTasksFilePath=30 Tasks/TickTick`, `tagListMappings` for `type/*`, Abyss `membershipQuery=10 Projects/`. Sync still creates stub files for every TT list (under `30 Tasks/TickTick/`) until plugin fix G1 — see `docs/archive/GTD_SYNC_RESEARCH.md` §3.7.

**Owner confirmed (2026-10-16):** Topology **R + hub** (`30 Tasks/TickTick/` list files + capture hub). Sync lists: Inbox, nextAction, Planned, waitingFor, someDay, Projects, KB. GTD pilot: **Hypothesis A** tag table `type/next|planned|waiting|someday` (vault note `type/*` is mostly **document** taxonomy in frontmatter — not task routing; see `docs/archive/GTD_SYNC_RESEARCH.md` §2.4). Project template: **`60 templates/MOC.md`**. TTS-* test lists: **yes** (MCP).

**Owner closed (2026-10-25):** [#32](https://github.com/semyon-alekseev-noveo/tt-sync/issues/32) SEC-CREDS-1 — exposed `tp_…` revoked; live vault stays on session cookie; plaintext autologin remains opt-in with `data.json` excluded from vault sync if enabled.

**Install (2026-10-16):** Community id `tickticksync` replaced by **`tickticksync-abyss`** — TickTickSync (Abyss fork) via BRAT ([Review](0a91bc4d-6305-4611-b72b-1b50e114e0f3#changes)); see `docs/BRAT_INSTALL.md`. **Push `abyss-mapping` to GitHub** before BRAT can pull (branch not on remote yet). Test vault: only `tickticksync-abyss` enabled; latest `dist/` deployed.

**MVP behaviour:** GTD sync, login/settings fixes, auto-login, re-enable persistence, settings tab — see prior reviews in `CHANGELOG.md`. Settings: **Community plugins → TickTickSync (Abyss fork) → gear**. Preset: `00 Inbox/TTS-data-preset.json`.

**GTD settings wipe (2026-10-16):** Fixed in **2.0.20** — login no longer saves empty GTD defaults when `loadSettings` is still running; use **Import GTD from clipboard** (or re-merge preset) if `data.json` was already wiped. Test vault preset re-merged same day.

**Pilot sync checklist**

| Step | Status | Owner action |
|------|--------|----------------|
| 1 | **Ready** — preset + six `TTS-*` lists; deploy plugin **2.0.20** (`dist/` → test vault) | GTD settings → confirm lists; `projectsListName=TTS-Projects` (name wins over stale `projectsListId`) |
| 2 | **Retest (2.0.18)** — Phase B core passed on 2.0.17 but **FAIL** scoped pull (16 legacy project notes + wrong list id); fix in 2.0.18 | **Synchronize** → only `#tts-test` parent creates/updates; other `10 Projects/` notes untouched; `TTS-Projects.md` stub under `30 Tasks/TickTick/` |
| 3 | **Pass (2026-10-16)** — `TTS-PILOT- Phase C test` → TT parent `6ad1dc711befa8582aceadd7` in **TTS-Projects**, clean title | Optional: add `tts-test` tag on TT parent (note had YAML tag) |
| 4 | **Code done (2026-10-16)** — scope sync without `#ticktick`; no file move on list change; pull by id in place; CASE-T4 **parked** | Deploy `dist/` → reload → Phase D (`TTS-PILOT-tag-routing.md`) |
| 5 | **Pass (spot)** — empty `syncedLists` sync added no journal pulls | Formal UI test still useful |

**Phase B validation (2026-10-16, subagent):** pilot parent + MOC note — pass; five list stubs — pass; missing `TTS-Projects.md` — fixed in 2.0.18; 16 unrelated project notes updated — **fail** (fixed in 2.0.18 via scheme scope + `resolveProjectsList`).

Runbook: test vault `00 Inbox/TTS-PILOT-RUN.md` (phases map to **CASE-*** in `docs/archive/GTD_SYNC_CASES.md`).

**Still open:** reverse `projectMappings`; dual hub + per-list files; existing installs that relied on `SyncTag` only need `syncedLists` set.

## References

- `CHANGELOG.md` (история итераций, 2.0.47)  
- `SMOKE_TESTS.md`, `docs/archive/TT_ABYSS_ROADMAP.md`  
- `ABYSS_FIRST_PLAN.md` (current step-by-step alignment with Abyss)  
- `docs/archive/GTD_SYNC_CASES.md` (legacy TickTick/topology-R case catalog)  
- `docs/archive/GTD_SYNC_RESEARCH.md` (GTD research and recommendation)  
- `ABYSS_MAPPING.md` (step 7 project scheme)  
- `TODO.md`  
- `CHANGELOG.md`  
- `docs/BRAT_INSTALL.md`  
- `PROJECT_STATE.md`  
- Docs: https://thesamim.github.io/TickTickSync/ (upstream UX)  
