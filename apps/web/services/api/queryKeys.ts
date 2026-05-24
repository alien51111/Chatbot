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
  conversations: {
    all: ["conversations"] as const,
    list: (params?: Record<string, string>) =>
      [...queryKeys.conversations.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.conversations.all, "detail", id] as const,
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
    team: (params?: Record<string, string>) =>
      ["settings", "team", params ?? {}] as const,
  },
  dashboard: {
    metrics: (period: string) => ["dashboard", "metrics", period] as const,
  },
  messages: {
    all: ["messages"] as const,
    byConversation: (conversationId: string, params?: Record<string, string>) =>
      [...queryKeys.messages.all, conversationId, params ?? {}] as const,
  },
  knowledge: {
    all: ["knowledge"] as const,
    datasets: () => [...queryKeys.knowledge.all, "datasets"] as const,
    dataset: (id: string) => [...queryKeys.knowledge.all, "dataset", id] as const,
  },
  users: {
    all: ["users"] as const,
    list: (params?: Record<string, string>) =>
      [...queryKeys.users.all, "list", params ?? {}] as const,
    detail: (id: string) => [...queryKeys.users.all, "detail", id] as const,
  },
  channels: {
    all: ["channels"] as const,
    list: () => [...queryKeys.channels.all, "list"] as const,
  },
  integrations: {
    all: ["integrations"] as const,
    list: () => [...queryKeys.integrations.all, "list"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (params?: Record<string, string>) =>
      [...queryKeys.notifications.all, "list", params ?? {}] as const,
  },
  personal: {
    profile: ["personal", "profile"] as const,
  },
  auth: {
    all: ["auth"] as const,
    session: () => [...queryKeys.auth.all, "session"] as const,
  },
} as const;
