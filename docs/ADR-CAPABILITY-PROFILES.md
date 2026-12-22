# ADR: Capability profiles and versioned settings schema

- **Status:** accepted — 2026-12-22
- **Issue:** [#376](https://github.com/semyon-alekseev-noveo/tt-sync/issues/376) (ARCH-5)
- **Scope:** settings model, persistence merge/hydrate, migration, UI visibility/copy and sync gates.
- **Related:** ARCH-1 ports, ARCH-4 reactive dispatcher, `docs/pilot/ABYSS-FORMAT-OFF-MATRIX.md`, #243/#245 (product toggles — out of scope).

## Context

Behavior used to depend on combinations of ~10 booleans/arrays
(`abyssTasksFormat`, `projectSchemeEnabled`, `syncScopeFolders`, `syncedLists`,
`statusListMappings`, `tagListMappings`, `gtdStageVia`, `newTasksFile`,
`stopInjectingTickTickTag`, `SyncTag`/`SyncProject`/`tagAndOr`). The same predicates
were re-implemented in `src/syncScope.ts`, `src/sync/fmtOffWarn.ts` and
`src/ui/settings/settingsUxVisibility.ts`, while defaults, merge/preserve key lists and
schema migrations lived separately.

## Decision

1. **Profiles are derived, not stored.** Existing `data.json` flags remain the source of
   truth; no user-visible setting is removed or renamed.
2. **One capability module** (`src/settingsCapabilities.ts`) derives all mode,
   visibility/copy and sync-gate predicates from a minimal settings slice.
3. **One versioned settings schema** (`src/settingsSchema.ts`) owns types, defaults,
   validation, persistence roles and schema migrations. `settings.ts` re-exports the
   types/defaults and keeps the runtime accessors.

### Profiles

| Profile | Definition | Meaning |
|---|---|---|
| `abyss` | `abyssGtdPathActive` = `projectSchemeEnabled && abyssTasksFormat && syncScopeFolders.length > 0` | Abyss/GTD path active |
| `classic` | `!projectSchemeEnabled && !abyssTasksFormat && !pushScopeConfigured` | Classic path (hub mode `newTasksFile` is a classic variant) |
| `custom` | any other combination | Mixed/partial setup, including the lossy fmt-off state |

The **fmt-off lossy state** (`projectSchemeEnabled` + non-empty `statusListMappings` +
non-empty trimmed `syncScopeFolders`, with `abyssTasksFormat` OFF) is `custom` and keeps
the R1–R6 behavior from `ABYSS-FORMAT-OFF-MATRIX.md` (one-time sync warning, read-only
status→list table, list stubs allowed, line-in-place). It is not silently converted into
`classic` or `abyss`.

### Capabilities and old-flag mapping

| Old flag | Kind | Capability / predicate | Notes |
|---|---|---|---|
| `projectSchemeEnabled` | mode | `projectScheme` | Profile flag; hides Keep TickTick folders |
| `abyssTasksFormat` | mode | `abyssFormat` | Profile flag; format/parser switch |
| `syncScopeFolders` | mode | `pushScopeConfigured` (trimmed) / `syncScopeFoldersPresent` (length) | Profile flag; Step 4 scope |
| `syncedLists` | feature | `listAllowList` | Hides legacy Extra filters |
| `statusListMappings` | feature | `statusListMap` → `statusListSourceOfTruth` | SoT for list; inactive when fmt-off lossy |
| `newTasksFile` | feature | `hubMode` | Disables list stubs; keeps lines in place |
| `tagListMappings` | feature | `hideOrInactiveGtdStageMapping` | Stage tag mapping; inactive when status→list is SoT |
| `gtdStageVia` | feature | `hideOrInactiveGtdStageMapping` | `list` / `tag` stage routing |
| `stopInjectingTickTickTag` | feature | `pushWithoutMarker` | Control-tag injection toggle |
| `SyncTag` / `SyncProject` / `tagAndOr` | feature | `listAllowList` | Narrowing filters; hidden when allow-list is active |
| `enableFullVaultSync` | feature | `lineInPlace` | Full-vault rule toggle |
| `syncNotes` + `syncAbyssCommentsViaApi` | feature | `abyssCommentsViaApi` | Comments API gate (requires `abyssFormat`) |

Derived capabilities (`deriveCapabilities(slice)`):

| Capability | Predicate |
|---|---|
| `abyssConfigPresent` | `projectScheme && statusListMap && pushScopeConfigured` |
| `abyssGtdPathActive` | `projectScheme && abyssFormat && syncScopeFoldersPresent` |
| `fmtOffLossy` | `!abyssFormat && abyssConfigPresent` |
| `listStubFilesEnabled` | `!hubMode && !(projectScheme && abyssFormat && pushScopeConfigured)` |
| `lineInPlace` | `hubMode \|\| abyssFormat \|\| (projectScheme && pushScopeConfigured)` |
| `pushWithoutMarker` | `abyssFormat && pushScopeConfigured` |
| `hideDefaultsTasksFolderTwin` / `hideHubSingleTasksFile` | `abyssGtdPathActive` |
| `hideKeepTickTickFolders` | `projectScheme` |
| `hideExtraFilters` | `listAllowList` |
| `statusListSourceOfTruth` / `hideOrInactiveGtdStageMapping` | `statusListMap` |
| `statusListTableInactive` | `fmtOffLossy` |
| `statusListTableVisible` | `abyssFormat \|\| fmtOffLossy` |
| `tasksFolderHelpMode` | `abyssGtdPathActive ? 'abyss' : 'classic'` |
| `abyssCommentsViaApi` | `syncNotes && abyssFormat && syncAbyssCommentsViaApi` |

Consumers:

- `src/syncScope.ts` — `hasConfiguredPushScope`, `scopePushWithoutMarker`,
  `abyssLineInPlace`, `listStubFilesEnabled`, `implicitScopeFolders`.
- `src/sync/fmtOffWarn.ts` — `fmtOffWarnPredicate` (R1 warning, session-once behavior kept).
- `src/abyssCommentSync.ts` — `useAbyssCommentsApi`.
- `src/ui/settings/settingsUxVisibility.ts` — all visibility/copy helpers delegate to
  `deriveCapabilities`.

## Versioned settings schema

- **Version:** `SETTINGS_SCHEMA_VERSION = 1`; persisted as `settingsSchemaVersion` in
  `data.json` and in `DEFAULT_SETTINGS`.
- **Defaults:** `DEFAULT_SETTINGS` now lives in `src/settingsSchema.ts` and is re-exported
  from `src/settings.ts` for existing imports.
- **Field specs:** `SETTINGS_FIELD_SPECS` is complete over `DEFAULT_SETTINGS` plus optional
  interface fields (`token`, `username`, `password`, `version`, `projectsListId`,
  `tagPathMap`). Each spec has kind/default/persistence role.
- **Persistence roles** replace manual lists in `settingsMerge.ts`:
  - `gtd-array` → `GTD_ARRAY_KEYS` (`syncedLists`, `tagListMappings`, `syncScopeFolders`,
    `statusListMappings`)
  - `gtd-scalar` → `GTD_SCALAR_KEYS` (`TickTickTasksFilePath`, `projectsFolder`,
    `projectsListName`, `newTasksFile`, `projectTemplatePath`, `projectsListId`,
    `defaultProjectId`, `defaultProjectName`, `gtdStageVia`)
  - `login-session` → `LOGIN_SESSION_KEYS` (`token`, `inboxID`, `inboxName`, `checkPoint`,
    `username`, `password`, `baseURL`)
  - legacy blobs omitted on persist: `PERSIST_OMIT_KEYS`.
- **Validation:** `validateSettingsData` type-checks persisted values against the schema;
  wrong-typed values fall back to the default and are reported. Unknown keys are preserved.
- **Migration:** `migrateSettingsSchema` runs in `mergeSettingsWithDefaults`, which is used
  by `loadSettings`, `applyExternalSettings`/`hydrateSettingsFromDisk` and the early-save
  path. v1 only stamps `settingsSchemaVersion`; no flag semantics change.
- **Wipe guard:** `preserveGtdFromDisk`, `wouldWipeGtdFromDisk`, `overlayLoginSession` and
  `buildPersistedSettings` keep their behavior; their key lists now come from the schema.

## Compatibility and migration notes

- **No silent behavior change:** all predicates were extracted 1:1 and covered by a
  64-combination matrix test against the legacy formulas. Existing tests for
  `GTD-ARRAY-KEYS`, preset/cold-start, fmt-off warning/read-only table, list stubs and
  structure-move remain green.
- **Legacy data.json:** missing `settingsSchemaVersion` is treated as v0 and migrated to
  v1 on load/merge. `version` (plugin version) and `notable-changes` flow are unchanged.
- **Invalid persisted values:** wrong types (e.g. string boolean) are reset to defaults
  instead of reaching sync; valid values are untouched.
- **Contradictions resolved by derivation:** visibility/copy and sync gates can no longer
  drift from each other (`statusListTableInactive` ≡ `fmtOffWarnPredicate` ≡ `fmtOffLossy`);
  fmt-off remains a lossy `custom` state rather than an implicit mode switch.
- **Non-goals:** removing/changing user-visible settings without migration; deciding
  product toggles #243/#245; forcing one mode.

## Tests

- `src/test/settingsSchema.test.ts` — schema completeness, defaults, validation,
  migration, merge/hydrate/wipe-guard integration.
- `src/test/settingsCapabilities.test.ts` — profiles, blank-scope edge cases, flag map
  coverage, 64-combination pairwise matrix vs legacy predicates and UI helpers.
- Existing: `settingsMerge`, `settingsPreserveGtd`, `settingsMigration`,
  `settingsDataMigrate`, `settingsVaultMigrate`, `afFmtOffWarn`, `uxSetStatusOffRo`,
  `uxSetPhase2.settingsVisibility`, `uxSetTasksFolderCopy`, `uxStubListFiles`,
  `bugFmtOffListMove`, `uxSetPhase4.settingsColdStart`.
