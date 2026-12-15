# LIVE-DATA-REHEARSAL — план v3 (чистый старт: restore 10-15 + основной волт)

**Дата:** 2026-12-13
**Статус:** план, не выполнялся.
**Цель:** откатить обе стороны к состоянию **до TTS** — TT из `Downloads/TickTick-backup-2026-10-15.csv`, волт — `/home/sam/obsidian/Thinkpad` — и с этого чистого листа прогнать Abyss + TTS. Пилот перезаписываем.

---

## 1. Что значит «чистый старт» и чего он не значит

**Значит:**
- в TT нет следов TTS-экспериментов (маркеров, project-тегов, созданных плагином задач);
- в волте нет `ticktick_id` и следов TTS;
- TTS стартует с пустой локальной БД (checkPoint 0).

**Не значит:**
- что TT и волт — две копии одного набора. Это **разные данные**, которые никогда не были связаны плагином.

Факты:
- В волте **0** `ticktick_id`.
- В бэкапе 10-15 `taskId` — порядковый номер строки, настоящих TT-id нет; restore выдаст новые id.
- Совпадение заголовков волт ↔ 10-15: **~1%** (3 точных из 275; task notes — 0.4%).
- В бэкапе 10-15: 2081 строка, 1924 completed, 25 списков, 79 parents.

**Следствие:** первый Synchronize не сможет «соединить» эти наборы по id/заголовку. Он либо создаст задачи из волта, либо вставит задачи из TT в волт. Чтобы не получить хаос и удаления, первый прогон делаем **узко и без delete**.

## 2. Ограничения

1. **Restore 10-15 заменит текущее состояние TT-аккаунта** (всё, что появилось после 15 октября, включая TTS-эксперименты). Это и есть цель «откатиться», но перед restore обязателен свежий экспорт текущего состояния.
2. **Один аккаунт** — значит, все реальные списки после restore снова станут «живыми». Прогон TTS изолируем тестовыми списками; иначе плагин начнёт трогать реальные задачи.
3. **Task notes — line-level да, note-level нет.** Шаблон `30 Tasks/*` не трогаем. В scope включаем `30 Tasks/`, но синкаются только checkbox-строки. Сама task note (frontmatter `task:`, `status:`, `project:`) TT-задачей не становится. Замер: **698** строк в 191 файле — 570 open, 128 done, 5 вложенных, без тегов и символов; `project:` текущая ветка не преследует (option a). Значит, все строки — root-задачи в default-листе, если не задан stage.
4. **Никаких «Delete in TickTick»** на первом прогоне.

## 3. Стратегия

- Восстановить 10-15 в аккаунт.
- Перезаписать пилот основным волтом, сохранив `.obsidian` (плагины/настройки).
- Сбросить локальную БД TTS.
- Работать в **реальных списках восстановленного аккаунта** — без промежуточных `TTS-Rehearsal`.
- `syncedLists` = списки из 10-15, которые хотим видеть (по умолчанию: `Inbox, nextAction, Planned, Projects, someDay, KB`; числовые legacy-списки и `HappyBirthdays` — по желанию).
- `projectsListName` = `Projects`.
- `defaultProjectId` = `Inbox` (строки `30 Tasks` без stage/тега пойдут в Inbox).
- Первый sync — только `90 Rehearsal/` (срез 10–20 строк) + 1 project note. Остальной волт и `30 Tasks` — после зелёного среза, поэтапно.
- Rollback — restore 10-15 ещё раз + Reset DB + снапшот пилота. **Caveat:** Comments API и вложения CSV не восстанавливает; если это критично — на прогон выключить `syncAbyssCommentsViaApi`/`syncNotes` или принять остаточные комментарии.

## 4. Пошаговый план

### Фаза 0 — предохранители

1. Закрыть Obsidian/CLI-сессии пилота; `syncEnabled:false`.
2. Снапшот пилота:
   `mkdir -p /home/sam/obsidian/_snapshots && tar -C /home/sam/obsidian -czf /home/sam/obsidian/_snapshots/pilot-pre-reset-<ts>.tgz Thinkpad-tts-test`
3. **Свежий CSV-export текущего TT-аккаунта** в `Downloads` (rollback после restore).
4. Сохранить `main.js` sha256 и `data.json` (без токена).
5. **G0:** снапшот + свежий CSV читаются; понятно, что restore 10-15 откатит аккаунт на 15 октября.

### Фаза 1 — restore TT 10-15

1. В TickTick (web/desktop) выполнить restore/import файла `Downloads/TickTick-backup-2026-10-15.csv`.
2. Зафиксировать, каким способом (меню/версия), потому что официальный restore может отличаться от import.
3. Проверить после restore:
   - число задач ≈ 2081 (или сколько восстановилось),
   - списки: `physical environment`, `KB`, `nextAction`, `Planned`, `Projects`, `someDay`, `HappyBirthdays`, `Inbox`, числовые списки,
   - parents ≈ 79,
   - completed ≈ 1924.
4. Экспортировать CSV обратно и сравнить counts.
5. **G1:** restore соответствует бэкапу; текущее (post-15.10) состояние сохранено отдельным CSV.

### Фаза 2 — перезапись пилота основным волтом

1. Остановить Obsidian (или закрыть волт).
2. В пилоте сохранить `.obsidian/`; удалить note-папки (`00 Inbox`, `10 Projects`, `30 Tasks`, `40 KB`, `60 templates`, `80 Sandbox`, `90 Databases`, `Index.md` и т.п.) и `.tickticksync`.
3. Скопировать:
   `rsync -a --exclude '.obsidian' --exclude '.trash' --exclude 'pictures' --exclude 'media-lib' --exclude 'Source' --exclude '08-04-2023.backup' --exclude '90 Databases' /home/sam/obsidian/Thinkpad/ /home/sam/obsidian/Thinkpad-tts-test/`
4. Создать `90 Rehearsal/`:
   - project note `119 Дача дом ремонт.md` (копия);
   - inbox-заметка;
   - 2–3 task notes (только контекст Abyss);
   - 10–20 checkbox-строк из разных мест волта.
5. Настроить Abyss: `taskFilePath: 00 Inbox/abyss-active.md`, `membershipQuery: #system/project and "10 Projects/"`, `projects.createFolder: "10 Projects"`.
6. **G2:** 731 `.md` (или близко), 855 checkbox-строк, 0 `ticktick_id`, 6 project notes; Abyss открывает вью.

### Фаза 3 — настройка TTS без промежуточных списков

1. Установить branch build; `sha256` записать.
2. Настройки:
   - `abyssTasksFormat:true`;
   - `syncedLists` = списки из 10-15 (`Inbox`, `nextAction`, `Planned`, `Projects`, `someDay`, `KB`; numeric/HBD — по решению);
   - `projectsListName:"Projects"`;
   - `statusListMappings`/`tagListMappings` — в реальные `nextAction/Planned/someDay` (как в production-конфиге);
   - `defaultProjectId` = Inbox;
   - `syncScopeFolders: ["90 Rehearsal/"]`;
   - `syncEnabled:false`, `onTickTickDeletion:'cancel'`, mass-delete guard on.
3. **Reset local sync database** → checkPoint 0, пустые таблицы.
4. **G3:** восстановленные списки не менялись; TTS не сделал ни одного write.

### Фаза 4 — read-only baseline

1. `Check sync cache` — только диагностика.
2. Отчёт: сколько строк волта, сколько задач TT, сколько Link/Insert/Delete кандидатов.
3. **G4:** delete-кандидатов 0; create только для `90 Rehearsal`; реальные списки вне игры.

### Фаза 5 — первый Synchronize

1. Synchronize на срезе.
2. Ожидаем: строки среза → задачи в реальных списках по stage/тегу (без тега — Inbox); project note → маркер в `Projects`.
3. Journal: ни одного `deleteTask`; create только из среза.
4. **Стоп:** delete, create вне среза, массовый hold, дубли.
5. **G5:** 1 строка = 1 id; маркер один; восстановленные задачи не тронуты, кроме явного pull в волт.

### Фаза 6 — `30 Tasks` line-level, поэтапно

1. **6a — одна task note.** Скопировать в `90 Rehearsal/` одну реальную task note (например, `DON-237` с `Step 1/2/3`), `syncScopeFolders += 90 Rehearsal/`. Synchronize. Проверить: 3 строки → 3 задачи (или skip/reattach по same-title guard), note сама не создаётся.
2. **6b — подпапка.** Добавить `30 Tasks/301 Noveo_tasks/` в scope (105 файлов). Ожидать сотни create; journal: ни одного delete; дубли заголовков (`Step 1` и т.п.) должны давать skip/reattach, а не новые задачи.
3. **6c — вся папка.** `30 Tasks/` целиком: 698 строк (570 open, 128 done; done создаются и сразу закрываются). Отчёт: created / skipped / reattached / closed. Все строки — root-задачи в Inbox (если нет stage/тега).
4. **Стоп:** массовые дубли, create вне среза, delete, ошибки API.
5. **G6:** note-level объектов в TT нет; line-level соответствует отчёту; 0 delete.

### Фаза 7 — accept / rollback

1. Второй sync — no-op.
2. Отчёт в `docs/pilot/results/LIVE-DATA-REHEARSAL/<date>/`.
3. Rollback: пилот — tar; TT — restore свежего CSV из фазы 0 (не 10-15, если хочешь вернуть post-15.10 состояние) или 10-15, если нужен именно чистый baseline.

## 5. Acceptance

- Restore 10-15 даёт ожидаемые counts/списки/parents.
- 0 удалённых задач в реальных списках; 0 изменений вне тестовых.
- Срез: каждая строка получила один id; дублей нет.
- `30 Tasks`: отчёт created/skipped/reattached; 0 delete; note-level задач в TT нет.
- Project scheme: маркер + flat tasks + `project-status/*`, без `note/<slug>`.
- Второй sync — no-op.
- Отчёт с counts/journal/spot-check.

## 6. Открытые решения

1. **Restore 10-15 действительно заменит текущий аккаунт** — подтверждаешь? Свежий CSV текущего состояния делаем обязательно.
2. Работаем в реальных списках 10-15 (без `TTS-Rehearsal`) — подтверждаешь? Тогда rollback = повторный restore 10-15; комментарии/вложения CSV не откатит.
3. Первый срез: `119 Дача дом ремонт` + inbox + 10–20 строк — ок?
4. Task notes: line-level включаем (checkbox-строки), note-level — нет. Ок?
