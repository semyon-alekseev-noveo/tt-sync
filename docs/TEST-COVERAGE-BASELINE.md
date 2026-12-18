# Test coverage baseline — 2026-12-18

Scope: `abyss-mapping` @ `396bcc8` (2.0.107) + QA-1 coverage config; pilot vaults
are not part of unit coverage. Related issues: #385 (QA-1), #386 (QA-2), #384 (QA-5).

## Command

```bash
npm run test:coverage   # vitest run --coverage
```

Provider: `@vitest/coverage-v8@5.0.0`, reports in `coverage/` (gitignored):
`text-summary`, `json-summary`, `lcov`. CI uploads `coverage/` as the `coverage`
artifact and fails when thresholds drop below the floors below.

Measured baseline: **169 test files, 1173 tests passed**, 235 source files with
executable coverage.

## Global baseline and thresholds

Thresholds are ratchet floors derived from this baseline (integer floor of the
measured percent). `autoUpdate` is intentionally off: raise thresholds in the same
PR that adds meaningful tests; lower only with a documented reason.

| Metric | Baseline | CI threshold |
|---|---:|---:|
| Statements | 44.94% (7759/17263) | 44 |
| Branches | 48.38% (5051/10439) | 48 |
| Functions | 48.44% (1371/2830) | 48 |
| Lines | 46.72% (6639/14208) | 46 |

## Per-layer baseline and thresholds

Layer globs are configured in `vite.config.mts` under `test.coverage.thresholds`.
Layer numbers are aggregated from `coverage/coverage-summary.json`.

| Layer (glob) | Files | Statements | Branches | Functions | Lines | Thresholds (S/B/F/L) |
|---|---:|---:|---:|---:|---:|---|
| `src/sync/**` | 67 | 71.19% | 62.91% | 81.82% | 73.39% | 71 / 62 / 81 / 73 |
| `src/taskParser/**` | 12 | 77.69% | 71.26% | 80.85% | 78.62% | 77 / 71 / 80 / 78 |
| `src/api/**` | 15 | 38.27% | 47.37% | 50.00% | 38.43% | 38 / 47 / 50 / 38 |
| `src/db/**` | 11 | 56.60% | 37.32% | 50.00% | 60.22% | 56 / 37 / 50 / 60 |
| `src/repositories/**` | 10 | 29.64% | 38.99% | 40.78% | 29.69% | 29 / 38 / 40 / 29 |
| `src/services/**` | 20 | 31.32% | 26.36% | 34.42% | 31.70% | 31 / 26 / 34 / 31 |
| `src/utils/**` | 11 | 62.24% | 59.52% | 57.95% | 60.71% | 62 / 59 / 57 / 60 |
| `src/ui/**` | 25 | 5.99% | 7.09% | 6.11% | 8.91% | 5 / 7 / 6 / 8 |
| `src/modals/**` | 16 | 4.86% | 5.52% | 6.02% | 4.56% | 4 / 5 / 6 / 4 |
| `src/query/**` | 7 | 36.08% | 42.02% | 22.03% | 39.66% | 36 / 42 / 22 / 39 |
| `src/redo/**` | 4 | 45.13% | 46.47% | 31.85% | 51.81% | 45 / 46 / 31 / 51 |
| `src/*.ts` (root modules) | 37 | 69.90% | 67.13% | 80.69% | 68.59% | 69 / 67 / 80 / 68 |
| **Global** | 235 | 44.94% | 48.38% | 48.44% | 46.72% | 44 / 48 / 48 / 46 |

## Interpretation notes

- Low `ui` / `modals` / `services` / `repositories` numbers are real: existing
  source-string tests (27 files, see QA-5 #384) assert copy/layout without
  executing Svelte/modal/service wiring. Thresholds are floors to prevent hidden
  regressions, not a claim of adequate behavioral coverage.
- Raising coverage here should come from behavior tests (QA-2 #386 stateful sync
  harness, QA-3 #381 contract fixtures, QA-6 #380 runtime smoke), not from
  source-string assertions.
- Exclusions: `src/test/**`, `src/**/*.test.ts`, `src/**/*.d.ts`. Coverage includes
  `src/**/*.{ts,svelte}`. Reports are generated locally in `coverage/`; CI keeps the
  baseline artifact for trend review.
