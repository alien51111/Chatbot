import type { ChannelConnection } from "@/features/settings/services/channelsApi";
import { MOCK_COMPANY_ID, daysAgo } from "./shared";

/** Connected messaging channels — matches the channels used in demo conversations. */
export const MOCK_CHANNELS: ChannelConnection[] = [
  {
    id: "mock-channel-wa",
    companyId: MOCK_COMPANY_ID,
    channel: "whatsapp",
    displayName: "Vitas Iraq WhatsApp",
    status: "connected",
    externalId: "+964 770 000 1001",
    settings: { businessAccountId: "vitas-iq-wa" },
    lastSyncAt: daysAgo(0),
    connectedAt: daysAgo(180),
    disconnectedAt: null,
    errorMessage: null,
    createdAt: daysAgo(180),
    updatedAt: daysAgo(0),
  },
  {
    id: "mock-channel-fb",
    companyId: MOCK_COMPANY_ID,
    channel: "facebook",
    displayName: "Vitas Iraq Facebook",
    status: "connected",
    externalId: "vitas.iraq.fb",
    settings: { pageId: "vitas-iraq-page" },
    lastSyncAt: daysAgo(0),
    connectedAt: daysAgo(150),
    disconnectedAt: null,
    errorMessage: null,
    createdAt: daysAgo(150),
    updatedAt: daysAgo(0),
  },
  {
    id: "mock-channel-ig",
    companyId: MOCK_COMPANY_ID,
    channel: "instagram",
    displayName: "Vitas Iraq Instagram",
    status: "connected",
    externalId: "@vitas.iraq",
    settings: { accountId: "vitas-iraq-ig" },
    lastSyncAt: daysAgo(0),
    connectedAt: daysAgo(120),
    disconnectedAt: null,
    errorMessage: null,
    createdAt: daysAgo(120),
    updatedAt: daysAgo(0),
  },
];

export function getMockChannels(): ChannelConnection[] {
  return MOCK_CHANNELS;
}
