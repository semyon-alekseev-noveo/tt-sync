# PROJECT-AS-TAG — план (DRAFT, не реализовано)

**Дата:** 2026-12-13 (UTC)
**Статус:** реализовано на `feat/project-as-tag`; live-прогон на пилоте **pass ×1** (2026-12-13, `results/PROJECT-AS-TAG/2026-12-13-live.md`); миграция реализована и проверена live (`2026-12-13-migration-live.md`); миграция существующих реальных проектов не прогонялась.
**Контекст:** Abyss GTD-модель. Решения владельца 2026-12-13.

---

## 1. Зафиксированная модель

- **Проект = маркер-задача** в листе `Projects` (уже существует как project parent task).
  - На маркере: тег `project/<slug>` + контекст проекта (goal/areas/dates/status).
  - `ticktick_id` проекта хранится во frontmatter заметки (как сейчас).
- **Проектные задачи = плоские задачи**, связаны с проектом **тегом** `project/<slug>`.
  - Живут на **stage-листах** (nextAction / waitingFor / planned / someday) или в Inbox.
  - `parentId`/`childIds` для проектов **не используем**.
  - **Флэт подтверждён live-пробой (2026-12-13):** API переносит подзадачу на другой лист с сохранением `parentId`, но **UI рисует её под родителем** → в stage-листе она не видна. Для DnD-этапа подзадачи не годятся.
- **Этап = лист** (`statusListMappings`): `! ? = ~` → списки. Теги `status/next|waiting|planned|someday` **не эмитим**.
- **Inbox = дефолт-лист.** Тег `#inbox` **удаляем** (стадию кодирует сам лист).
- **Контекст = свободные теги.**

```mermaid
flowchart LR
  PN[Project note] --> MK[Marker task in Projects list]
  IT[Inline task] --> PT[Project task on stage list]
  MK -. project/slug .-> PT
```

### Отображение Obsidian ↔ TickTick

| Obsidian (Abyss) | TickTick |
|---|---|
| Project note (матчит `membershipQuery`) | **Marker task** в листе `Projects` |
| `status:` проекта | тег `project-status/<name>` на маркере; `done` → маркер completed |
| `description:` проекта (frontmatter, text) | `desc` маркера (блок Description), **двусторонне** |
| Тело заметки (goal/milestones) | не синкаем на первом этапе |
| Inline-задача в проектной заметке | Плоская задача, тег `project/<slug>`, на stage-листе |
| Чекбокс `! ? = ~` | **Лист** (stage) |
| Чекбокс `/`, `-` | теги `status/in-progress`, `status/cancelled` |
| Одиночная задача (не в проекте) | Плоская задача без `project/*`, на stage-листе |

---

## 2. Неймспейсы тегов (TT: максимум 2 уровня)

- `project` — родитель (вью «все проекты»).
- `project/<slug>` — проект.
- `project-status/<name>` — статус проекта на маркере.
- `status/in-progress`, `status/cancelled` — только `/` и `-`.
- `note/<slug>` — не-проектная заметка (если нужно).
- Контексты — свободные.

`slug` = basename заметки. При коллизии — `basename-<short id>` (иначе два одноимённых проекта сольются).

---

## 3. Маркер проекта (lifecycle)

**Создание.** Заметка стала проектной (матчит `membershipQuery`) →
1. `createTags([{name:'project',parent:null},{name:'project/<slug>',parent:'project'}])` (если нет).
2. Создать маркер в `Projects`: title = basename, tags = [`project/<slug>`], content = контекст заметки.
3. Записать `ticktick_id` маркера во frontmatter заметки.

**Обновление.** Изменение title / `status:` / контекста заметки → обновить маркер (push-only; TT→note для контекста не тянем на первом этапе).

**Удаление.** Заметка проекта не удаляется (инвариант Abyss-модели) → удаление маркера не поддерживаем. Если маркер осиротел (заметки нет) — оставляем как есть + `warn`.

**Статус.** `status: done` → маркер completed. Иначе тег `project-status/<name>`. Неизвестные значения (напр. `🟡 Paused`) — как есть в теге (не падать).

---

## 4. Механики

### 4.1 Создать проект
Создать заметку в папке проектов с тегом `system/project` (или иным, что требует `membershipQuery`) → п.3.

### 4.2 Перенести инлайн-задачу в проект
- В Obsidian: перенести строку в проектную заметку → синк меняет `note/*` → `project/<slug>`, **лист (этап) не трогает**.
- В TT: drag на тег — опционально (аддитивно; синк обеспечивает эксклюзивность `project/*`).
- Канон — Obsidian.

### 4.3 Обработать Inbox (GTD)
- Inbox = дефолт-лист = «не обработано».
- Processing: перенести задачу в stage-лист (organize), навесить `project/<slug>`/контекст.
- Отдельного `#inbox`-тега нет.

### 4.4 Description проекта (push + pull)
- Источник в Обсе: **frontmatter `description:`** (Abyss-свойство с фиксированным именем, type text).
- В ТТ: поле **`desc`** маркера (блок «Description»), **не** `content`.
- **Push:** `description:` изменился → обновить `desc` маркера.
- **Pull:** `desc` маркера изменился → записать в `description:`.
- Конфликт: snapshot-3-way (как title проекта), **Obsidian wins** при равенстве; Notice при конфликте.
- Многострочное — YAML block scalar; предпочтительно plain text.

### 4.5 Смена этапа
- Root и проектные — одинаково: смена **листа** (`statusListMappings`). DnD между листами эксклюзивен.
- `! ? = ~` тегом **не** дублируем.
- `/`, `-` — теги (нет stage-листа).

---

## 5. Вью

- `project/<slug>` — задачи одного проекта (тег-вью, авто).
- `project` — все проекты (родительский тег, авто).
- `Projects` — маркеры проектов (статус виден).
- Kanban поверх `project/<slug>`, группировка по List = **борд проекта по этапам** (колонки = листы).
- **Подтверждено live (2026-12-13):** Kanban поверх тега — колонки = листы; DnD между колонками меняет лист; drag на тег добавляет тег.
- **Filters через API не создаются** (эндпоинтов нет) — тег-вью их заменяет.

---

## 6. Точки кода (что менять)

| Файл | Изменение |
|---|---|
| `src/services/ProjectSchemeService.ts` | Маркер уже есть. Добавить ensure тега `project/<slug>`; убрать parent-map для children; `noteForTag(slug)` вместо `noteForParent`. |
| `src/projectScheme.ts` | Удалить/переписать `isListRoot`, reattach по `parentId`; добавить slug/tag helpers. |
| `src/taskParser/convertToTask.ts` | Проект → тег `project/<slug>`, **без** `parentId`; этап → лист; не эмитить `status/next|waiting|planned|someday`. |
| `src/taskParser/convertToLine.ts` | `project/<slug>` → проектная заметка; символ из листа (`restoreStatusFromList`) — уже есть; теги `status/*` вырезать. |
| `src/inboxStage.ts` | Убрать `INBOX_TAG`/`isBareInboxCapture` на теге; Inbox = дефолт-лист. |
| `src/statusMapping.ts` | Оставить `/`, `-`; seed `! ? = ~` больше не нужен. |
| `src/statusListMapping.ts` | Основной путь этапа (уже есть). |
| `src/listMapping.ts` | `gtd/*` (tagListMappings) — legacy только для не-Abyss режима. |
| `src/settings.ts` | `gtdStageVia` фактически `'list'`; новые флаги миграции. |
| `src/api/index.ts` | `createTags({parent})` — уже есть. |

---

## 7. Одноразовая миграция — **реализовано 2026-12-13**

Команда **Migrate projects to tags (one-time)** (`tts-migrate-project-as-tag`):

1. План: legacy-подзадачи маркеров — снять `parentId`, добавить `project/<slug>`, лист по символу чекбокса из заметки; `status/*` и list-mapped stage-теги — перенести в лист и снять; тег `inbox` — снять.
2. Dry-run модалка: сколько задач и что меняется; предупреждения для задач без листа/строки.
3. Бэкап `.tickticksync/backups/project-as-tag-<ts>.json` (план, заметки, затронутые задачи) до записи.
4. Применение; свежие задачи из TT кладутся в Dexie. Идемпотентно: повторный запуск находит 0 задач.
5. `projectAsTagMigrationVersion: 1` ставится только если **все** задачи записались; при ошибках флаг остаётся 0 для повтора.

Units: `projectAsTagMigration.test.ts`; live: `results/PROJECT-AS-TAG/2026-12-13-migration-live.md`.

---

## 8. #357 (tag-only edit не бампает `modifiedTime`) — **решено**

Проверено live (2026-12-13):
- контроль (тег-онли, без явного bump): `modifiedTime` **не меняется** (#357);
- фикс (тег-онли + `modifiedTime = now`): сервер **принимает и сохраняет** ровно это значение.

**Фикс:** всегда слать `modifiedTime = now` при записи тегов (в т.ч. `project/<slug>`, `project-status/*`). Etag-костыли не нужны.

---

## 9. Тест-кейсы (DEV_FLOW: ID → падающий тест → фикс → TEST_PLAN)

- `AF-PROJ-MARKER-CREATE` — заметка → маркер + теги.
- `AF-PROJ-TAG-PUSH` / `AF-PROJ-TAG-PULL` — членство тегом туда-обратно.
- `AF-PROJ-FLAT-NO-PARENT` — у бывших подзадач нет `parentId`.
- `AF-STAGE-LIST-ROOT` — `!` → лист, без `status/next`.
- `AF-INBOX-NO-TAG` — `#inbox` не эмитится и не парсится.
- `AF-PROJ-STATUS-TAG` — `status:` → `project-status/*` на маркере.
- `AF-PROJ-MOVE-TASK` — перенос строки в проектную заметку → смена тега, лист прежний.

---

## 10. Пробы — результаты (2026-12-13)

1. **Подзадача → другой лист:** API да (persistent, reversible, `parentId` preserved), **UI нет** (рисует под родителем) → **флэт обязателен**.
2. **Kanban поверх тега:** колонки = **листы**; DnD между колонками меняет лист. **Подтверждено.**
3. **Kanban persistence:** не проверено явно; низкий риск.
4. **Цвет тега:** в модели есть (`GetTags().color`), но `CreateTags`-обёртка вырезает; не нужно.
5. **`modifiedTime`:** сервер уважает явный `now` → фикс #357 подтверждён.

---

## 11. Открытые решения

1. ~~Маркер при удалении заметки~~ — заметка не удаляется; удаление маркера не поддерживаем.
2. **Description**: двусторонне (`description:` ↔ `desc`), Obsidian wins — подтверждено.
3. **`note/<slug>`**: сохраняем (по аналогии с Abyss).
4. **Коллизия slug**: суффикс только при коллизии — ок.
5. **`gtdStageVia`/`tagListMappings`**: retire в Abyss-режиме (см. §12).
6. ~~Flat vs non-flat~~ — **флэт обязателен** (UI-проверка).

---

## 12. Глоссарий legacy-настроек

- **`gtdStageVia: 'list' | 'tag'`** — старый глобальный переключатель: представлять GTD-этап в ТТ **листом** или **тегом**. В новой модели этап всегда лист → переключатель не нужен (оставляем только для не-Abyss режима).
- **`tagListMappings`** — старый маппинг `Obsidian-тег gtd/next = TT-лист` (этап тегом). В Abyss-модели этап берётся из **символа чекбокса** (`statusListMappings`), поэтому `gtd/*` избыточен → retire в Abyss-режиме, сохранить для Tasks-only.
- **`tagMappings`** — общий маппинг имён тегов Obsidian↔TT (не про этап), остаётся.

## 13. Влияние на in-flight

Незакоммиченная работа (`inboxStage.ts`, seed `statusMappings`, правки парсеров) **частично перекрывается**:
- `#inbox`-логика и seed `! ? = ~` в этой модели не нужны;
- `statusListMappings` остаётся основным;
- перед PR сверить с этим планом.
