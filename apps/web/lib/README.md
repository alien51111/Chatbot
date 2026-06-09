# Shared library (`lib/`)

Cross-cutting modules used by multiple features:

| Path | Purpose |
|------|---------|
| `i18n/` | Translations + `LanguageProvider` |
| `context/` | Company branding settings |
| `providers/` | React Query `AppProviders` |
| `platformConversations.ts` | Shim → `features/chat/services` |
| `flowAnswersStore.ts` | Shim → `features/automated-flows/services` |
| `platformActivity.ts` | Shim → `features/dashboard/services` |
| `qualificationApplicants.ts` | Shim → `features/qualifications/services` |
| `reportPanelData.ts` | Shim → `features/reports/services` |

Feature-specific logic lives under `features/<name>/`. Shims remain until all imports are migrated to feature paths.
