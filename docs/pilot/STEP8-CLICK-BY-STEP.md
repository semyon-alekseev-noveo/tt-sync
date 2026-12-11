# Step 8 — пошаговая проверка (куда зайти, что добавить, куда нажать)

Подробная версия `STEP8-LIVE-GATE-RUNBOOK.md`. Выполняется **за один присест** на `<live-vault>` (пилот — только pre-flight).

**Ещё детальнее (что создать, что нажать, что уходит в TickTick):** [`STEP8-LIVE-TEST-DETAILED.md`](STEP8-LIVE-TEST-DETAILED.md).
Язык интерфейса ниже — англ. подписи Obsidian/TickTick, как в приложении.

**Правила:**
- Гейт **закрыт**, пока все строки ниже не отмечены `pass` в файле прогона.
- Перед живым vault — **бэкап** (§1) и **pre-flight на пилоте** (§5).
- Не удаляйте лишние строки в живом vault, не жмите `Apply` в модалке удаления без понимания (§7, AF-4).
- `Undo last sync` на live **не прогонялся** (#78) — откат делаем восстановлением бэкапа.

---

## 1. Бэкап живого vault (до всего остального)

1. Закройте Obsidian (или хотя бы не сохраняйте в этот момент).
2. Сделайте архив папки vault, например в терминале:
   `tar -czf ~/tts-step8-backup-YYYYMMDD.tgz -C <parent-of-live-vault> <live-vault-folder>`
3. Проверьте, что архив открывается и в нём есть `10 Projects/`, `30 Tasks/`, `00 Inbox/` и `.obsidian/plugins/tickticksync-abyss/`.
4. Запишите путь и размер архива в файл прогона (§8).

---

## 2. Установка 2.0.100 в живой vault

1. Obsidian → **Settings** (шестерёнка внизу слева) → **Community plugins**.
2. Убедитесь, что **BRAT** установлен. Откройте BRAT → **Add a beta plugin**.
3. Вставьте `https://github.com/semyon-alekseev-noveo/tt-sync`, нажмите **Add plugin** — BRAT поставит последний **non-prerelease** (2.0.100).
4. **Settings → Community plugins** → включите **TickTickSync (Abyss fork)**.
5. Проверка версии: **Settings → Community plugins** → у плагина должно быть **2.0.100**.

> Если BRAT ставит pre-release — не продолжайте. Нужен именно релиз 2.0.100.

### 2.1. Проверка байтов (10 секунд)

1. Откройте папку плагина: `<live-vault>/.obsidian/plugins/tickticksync-abyss/`.
2. Найдите `main.js`, посмотрите размер/хэш. Ожидаемый `sha256`:
   `70880221…7bf7ca` (полное значение — в runbook §1).
3. Если хэш другой — **стоп**, записать и не синхронизировать.

---

## 3. Настройки живого vault (по вкладкам)

**Settings → TickTickSync (Abyss fork)** открывается в отдельном окне — это нормально.

| Вкладка | Что проверить |
|---|---|
| **Access Control** | Вы залогинены (список проектов виден). Только session cookie; **никакого `tp_…`**. Autologin лучше **off**; если on — исключите `data.json` из vault-sync. |
| **Sync Control** | Тумблер **«Enable automatic and reactive sync»** — **OFF** (ручной Synchronize на весь гейт). Интервал не важен. |
| **Task Settings → GTD and projects** | **Synced lists** — только production-списки (тикните нужные). **Push scope folders** — production-папки (`00 Inbox/`, `10 Projects/`, `30 Tasks/` или ваши). **Tasks folder** — без классических per-list зеркал (Abyss-путь). |
| **Task & note format** | **Abyss Tasks format** — **ON** (длинный label). **Status → list mapping** — production-таблица (6 строк как на пилоте). **Abyss child indent** — Tab (или 4 spaces, как в vault). |
| **Maintenance** | Пока **ничего не нажимать**. Здесь кнопки **Synchronize**, **Check local sync cache**, Reset, Undo. |

> Если случайно выключите Abyss format при настроенном Abyss-конфиге, ручной Synchronize спросит подтверждение (R1) — это защита, а не ошибка.

---

## 4. Как запускать Synchronize и где смотреть

**Запуск (любой способ):**
- Лента слева: иконка **TickTickSync** (круговые стрелки) — клик.
- Или `Ctrl/Cmd+P` → наберите `TickTickSync` → **Synchronize**.
- Или **Settings → Maintenance → кнопка «Synchronize»**.

**Как понять, что закончилось:**
- Появляется Notice **«Sync completed…»** (или результат с числами). Красного **«Sync failed»** быть не должно.
- Синк идёт 12–90 с (иногда дольше). Не запускайте второй, пока идёт первый.

**Где смотреть в TickTick:**
- **Списки** — левая панель.
- **Задача** — клик по строке, справа детали.
- **Комментарии** — иконка «речевой пузырь» (Activity/Comments) в деталях задачи.
- **Описание/тело** — блок под заголовком задачи.

---

## 5. Pre-flight на пилоте (до живого vault)

Откройте `<pilot-vault>`, плагин 2.0.100, ручной Synchronize.

### 5.1. NOTE-L3b — комментарий доезжает

1. Откройте `00 Inbox/abyss-active.md`.
2. Найдите любую задачу с `%%[ticktick_id:: …]%%`.
3. **С новой строки под задачей** (один Tab) добавьте:
   `<Tab>- 2026-12-06 15:30: NOTE-L3b preflight`
   (формат: `- ГГГГ-ММ-ДД ЧЧ:ММ: текст`).
4. Сохраните (`Ctrl/Cmd+S`), подождите 5–10 с или запустите **Synchronize**.
5. TickTick → та же задача → **Comments** → текст `NOTE-L3b preflight` присутствует.
6. **Описание задачи не изменилось** (комментарий не попал в body).
7. Запишите `NOTE-L3b: pass/fail`.

### 5.2. CTX-D2 — дубль тега схлопывается

1. В той же заметке возьмите строку с `#note/abyss-active` (или `#proj/…`).
2. **Допишите второй такой же тег** в конец строки: `… #note/abyss-active #note/abyss-active`.
3. Сохраните → **Synchronize**.
4. В строке vault остался **ровно один** `#note/abyss-active`; в TickTick — один тег `note/abyss-active`.
5. Второй **Synchronize** ничего не меняет (idle).
6. Запишите `CTX-D2: pass/fail`.

> Если pre-flight упал — **стоп**, живой vault не трогаем, заводим issue/фикс.

---

## 6. Живой гейт — 10 строк

Откройте файл прогона `docs/pilot/results/STEP8-LIVE-GATE/YYYY-MM-DD-run.md` и отмечайте по ходу.

### AF-1 — новая задача уезжает в список
1. В `<live-vault>/00 Inbox/` (или вашей in-scope заметке) добавьте строку:
   `- [ ] Step8 AF-1 проверка #gtd/next`
2. Сохраните → **Synchronize**.
3. TickTick: задача в **mapped list** (для `#gtd/next` — nextAction). На строке появился `%%[ticktick_id:: …]%%`.
4. Ровно **один** Notice. → `AF-1: pass`.

### AF-2 — правка заголовка/тегов
1. В той же строке поменяйте заголовок (добавьте ` v2`) и тег.
2. Сохраните → **Synchronize**.
3. TickTick: заголовок обновился, **дубликата нет** (поиск по названию — одна задача). → `AF-2`.

### AF-3 — вложенность
1. В заметке сделайте вторую задачу и **вложите** её под первую (Tab / Abyss View drag-onto-task).
2. Сохраните → **Synchronize**.
3. TickTick: вторая задача стала **subtask** первой (`parentId` следует). → `AF-3`.

### AF-4 — удаление строки (самое опасное)
1. Удалите **целую** синхронизированную строку из vault (не просто текст — всю строку).
2. Сохраните → **Synchronize**.
3. Может появиться **Sync discrepancies / Confirm** — **это единственная строка, где это ожидаемо**.
   - **Don’t delete anything** — оставить задачу в TickTick; строка в vault останется удалённой.
   - **Delete in TickTick** (в кнопке будет число) — удалить задачу в TickTick.
   - Сверху модалка показывает число задач, внизу — через сколько секунд она закроется (закрытие = ничего не удалять).
4. Выберите осознанно, запишите что выбрали. → `AF-4`.

### AF-5 — смена stage
1. На задаче поменяйте `#gtd/next` → `#gtd/waiting`.
2. **Synchronize**.
3. TickTick: список сменился; в строке **ровно один** stage-тег. → `AF-5`.

### AF-6 — правка со стороны TickTick
1. В TickTick поменяйте заголовок и **добавьте комментарий** к задаче.
2. **Synchronize**.
3. Vault: заголовок обновился; комментарий появился как `- дата: текст`; **тело задачи не потеряно**. → `AF-6`.

### AF-7 — вне scope
1. В папке **вне** `Push scope folders` добавьте `- [ ] Step8 AF-7 вне scope`.
2. **Synchronize**.
3. В TickTick задачи **нет**; строка не изменилась. → `AF-7`.

### AF-8 — пустой чекбокс
1. Добавьте `- [ ] ` (без заголовка) в in-scope заметку.
2. **Synchronize**.
3. В TickTick задачи **нет**. → `AF-8`.

### DEL — после Reset (осторожно)
1. На **live** Reset делать **не обязательно**. Если не делали — честно запишите `DEL: not run`.
2. Если делали Reset: **Synchronize ×2**; не должно быть «придуманных» удалений (поведение `25-…`). → `DEL`.

### NOTE-L3b — на live
1. Повторите §5.1 на `<live-vault>` (комментарий под задачей).
2. TickTick Comments содержит текст; тело не изменилось. → `NOTE-L3b`.

**Между строками:** ждите `Sync completed`, проверяйте отсутствие красных Notice.

---

## 7. Запись результатов

Файл: `docs/pilot/results/STEP8-LIVE-GATE/YYYY-MM-DD-run.md`. Минимум:

| Поле | Значение |
|---|---|
| Дата/время | |
| Версия / `main.js` sha256 | 2.0.100 / `70880221…` |
| Бэкап | путь, размер |
| AF-1…AF-8 | pass / fail / not run |
| DEL | pass / not run |
| NOTE-L3b | pass / fail |
| Стоп-события | нет / описание |

Строки в `ABYSS_FIRST_CASES.md` зеркалим после прогона.

---

## 8. Стоп-условия

- Непонятная модалка **PushDeleteTT / Sync discrepancies** → **Don’t delete anything**, стоп, записать.
- Journal показывает `create` там, где должно быть re-attach → стоп.
- Notice **«Sync failed»** → чекпоинт честный; записать текст, один повтор, затем стоп.

---

## 9. Откат

1. **Предпочтительно:** закрыть Obsidian, восстановить бэкап §1 (папка vault).
2. Плагин: **Maintenance → Undo last sync (preview first)** — только если план совпадает с повреждением; на live не soaked (#78).
3. Кэш: **Maintenance → Reset local sync cache**, затем Synchronize — только после того, как причина на ветке.

---

## 10. Sign-off

- Все строки `pass` → отметить Preconditions в runbook §0 и подписать в `PO_STATUS.md` (To Be Done #11, дата).
- `syncEnabled` на live можно включить **после** гейта — решение owner, записать финальные ключи `data.json` (без значений) в файл прогона.
- Гейт открыт только после этого.
