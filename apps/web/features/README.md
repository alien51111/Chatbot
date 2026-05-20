# Features

Domain modules live here (`layout`, `chat`, `automated-flows`, `dashboard`, etc.).

App Router pages under `app/` stay thin re-exports; feature code migrates incrementally.

## Migrated

- **layout** — `features/layout/` (DashboardLayout, Sidebar, TopHeader)
- **chat** — `features/chat/` (Customer Support, AI Responses, ChatLayout, inbox services)
- **automated-flows** — `features/automated-flows/` (flow builder, test panel, flow types, answers store)
- **dashboard** — `features/dashboard/` (metrics page, StatusPill, platformActivity)
- **qualifications** — `features/qualifications/` (applicants table, qualificationApplicants)
- **reports** — `features/reports/` (ReportDetailPanel, reportPanelData, PDF/CSV export)
- **settings** — `features/settings/` (SettingsShell, sub-pages, company settings persistence)

## Cross-cutting (Phase 5)

- **i18n** → `lib/i18n/` (was `app/i18n` + `LanguageContext`)
- **context** → `lib/context/` (company settings)
- **icons** → `components/icons.tsx`
- **API** → `services/api/` (`apiFetch`, `queryKeys`)
