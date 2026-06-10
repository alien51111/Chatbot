/**
 * Centralized frontend demo dataset.
 *
 * One coherent "world": the team in `mockTeam.ts` appears both in
 * Settings → Roles & Permissions and as conversation assignees in
 * Customer Support; the AI conversations in `mockConversations.ts`
 * produced the leads in `mockLeads.ts`, whose automated-flow answers
 * live in `mockFlowAnswers.ts`.
 *
 * Toggle with `NEXT_PUBLIC_USE_MOCK_DATA` in `apps/web/.env.local`.
 */

export { isMockDataEnabled, assertMockWritesAllowed } from "./mockMode";
export { MOCK_COMPANY_ID } from "./shared";
export {
  MOCK_AGENT_IDS,
  MOCK_TEAM_USERS,
  getMockTeamMemberOptions,
  getMockUsers,
  findMockUser,
} from "./mockTeam";
export {
  MOCK_CONVERSATION_IDS,
  MOCK_CONVERSATIONS,
  filterMockConversations,
} from "./mockConversations";
export { MOCK_MESSAGES_BY_CONVERSATION, getMockMessages } from "./mockMessages";
export { MOCK_LEAD_IDS, MOCK_LEADS, filterMockLeads } from "./mockLeads";
export { MOCK_FLOW_ANSWERS_BY_LEAD, getMockFlowAnswers } from "./mockFlowAnswers";
export { getMockDashboardMetrics, getMockReportsSnapshot } from "./mockAnalytics";
export { MOCK_FLOW_ID, MOCK_FLOWS, getMockFlows } from "./mockFlows";
export {
  MOCK_KNOWLEDGE_DATASETS,
  getMockKnowledgeDatasets,
  findMockKnowledgeDataset,
  mockKnowledgePreviewReply,
} from "./mockKnowledge";
export { MOCK_NOTIFICATIONS, getMockNotifications } from "./mockNotifications";
export { MOCK_CHANNELS, getMockChannels } from "./mockChannels";
export { getMockGeneralSettings } from "./mockSettings";
