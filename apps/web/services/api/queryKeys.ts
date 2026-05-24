/**
 * React Query key factory — keep server-state keys centralized when wiring the API.
 */

export const queryKeys = {
  inbox: {
    all: ["inbox"] as const,
    support: () => [...queryKeys.inbox.all, "support"] as const,
    ai: () => [...queryKeys.inbox.all, "ai"] as const,
    thread: (id: string) => [...queryKeys.inbox.all, "thread", id] as const,
  },
  qualifications: {
    all: ["qualifications"] as const,
    applicants: (filters?: Record<string, string>) =>
      [...queryKeys.qualifications.all, "applicants", filters ?? {}] as const,
    flowAnswers: (leadId: string) =>
      [...queryKeys.qualifications.all, "flow-answers", leadId] as const,
  },
  flows: {
    all: ["flows"] as const,
    list: () => [...queryKeys.flows.all, "list"] as const,
    detail: (id: string) => [...queryKeys.flows.all, "detail", id] as const,
  },
  reports: {
    all: ["reports"] as const,
    snapshot: (filters: Record<string, unknown>) =>
      [...queryKeys.reports.all, "snapshot", filters] as const,
  },
  settings: {
    general: ["settings", "general"] as const,
    notifications: ["settings", "notifications"] as const,
    ai: ["settings", "ai"] as const,
    company: ["settings", "company"] as const,
  },
  dashboard: {
    metrics: (period: string) => ["dashboard", "metrics", period] as const,
  },
  auth: {
    all: ["auth"] as const,
    session: () => [...queryKeys.auth.all, "session"] as const,
  },
} as const;
