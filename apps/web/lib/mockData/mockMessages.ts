import type { ApiMessage } from "@/features/chat/services/messagesApi";
import { MOCK_AGENT_IDS } from "./mockTeam";
import { MOCK_CONVERSATION_IDS } from "./mockConversations";
import { minutesAgo } from "./shared";

/**
 * Demo message threads, keyed by conversation id.
 *
 * - Agent replies use `senderType: "agent"` with the `senderProfileId` of the
 *   agent assigned to that conversation in `mockConversations.ts`.
 * - AI threads replay the "Loan Application" flow questions whose
 *   answers are stored per lead in `mockFlowAnswers.ts`.
 */

const C = MOCK_CONVERSATION_IDS;

type SimpleMessage = {
  from: "customer" | "agent" | "ai";
  text: string;
  minutesAgo: number;
  agentId?: string;
};

function buildThread(conversationId: string, channel: string, items: SimpleMessage[]): ApiMessage[] {
  return items.map((item, index) => {
    const at = minutesAgo(item.minutesAgo);
    return {
      id: `${conversationId}-msg-${index + 1}`,
      conversationId,
      metaMessageId: null,
      channel,
      senderType: item.from,
      senderRef: null,
      senderProfileId: item.from === "agent" ? (item.agentId ?? null) : null,
      contentType: "text" as const,
      body: item.text,
      mediaUrl: null,
      status: "delivered",
      receivedAt: item.from === "customer" ? at : null,
      sentAt: item.from === "customer" ? null : at,
      deliveredAt: at,
      readAt: at,
      errorMessage: null,
      metadata: {},
      createdAt: at,
      updatedAt: at,
    };
  });
}

export const MOCK_MESSAGES_BY_CONVERSATION: Record<string, ApiMessage[]> = {
  // ---------------------------------------------------------------- support
  [C.supMariam]: buildThread(C.supMariam, "whatsapp", [
    { from: "customer", text: "Hello, I applied for a personal loan last week and wanted to check the status.", minutesAgo: 180 },
    { from: "agent", agentId: MOCK_AGENT_IDS.sara, text: "Hi Mariam, happy to help. Your application is under review — we are only missing your salary certificate.", minutesAgo: 150 },
    { from: "customer", text: "Oh, I thought I attached it. Which format do you need?", minutesAgo: 60 },
    { from: "agent", agentId: MOCK_AGENT_IDS.sara, text: "A PDF or a clear photo stamped by your employer works. You can send it right here.", minutesAgo: 40 },
    { from: "customer", text: "Thank you, I will send the salary certificate now.", minutesAgo: 25 },
  ]),
  [C.supHussein]: buildThread(C.supHussein, "facebook", [
    { from: "customer", text: "Hi, I have a quick question about your branches.", minutesAgo: 40 },
    { from: "customer", text: "Is the Erbil branch open on Saturdays?", minutesAgo: 12 },
  ]),
  [C.supRania]: buildThread(C.supRania, "instagram", [
    { from: "customer", text: "I was talking to your bot but I need a real person. I have a complaint.", minutesAgo: 120 },
    { from: "agent", agentId: MOCK_AGENT_IDS.omar, text: "Hi Rania, this is Omar from Vitas support. I'm sorry for the trouble — what happened with your documents?", minutesAgo: 90 },
    { from: "customer", text: "I already sent my documents twice and nobody replied.", minutesAgo: 35 },
  ]),
  [C.supKarim]: buildThread(C.supKarim, "whatsapp", [
    { from: "customer", text: "Hello, I was pre-qualified last month. When will the loan be disbursed?", minutesAgo: 2880 },
    { from: "agent", agentId: MOCK_AGENT_IDS.lina, text: "Hi Karim, congratulations again! Disbursement was approved — the transfer should arrive within 24 hours.", minutesAgo: 2820 },
    { from: "customer", text: "Great, the amount arrived. Thank you!", minutesAgo: 1440 },
  ]),
  [C.supNoor]: buildThread(C.supNoor, "whatsapp", [
    { from: "customer", text: "Hi, I'm having a technical problem with the app.", minutesAgo: 300 },
    { from: "agent", agentId: MOCK_AGENT_IDS.sara, text: "Hi Noor, sorry about that. Can you describe what happens exactly?", minutesAgo: 240 },
    { from: "customer", text: "My app keeps logging me out when I try to upload documents.", minutesAgo: 120 },
  ]),
  [C.supSalim]: buildThread(C.supSalim, "facebook", [
    { from: "customer", text: "Good morning, I run a small grocery store in Basra.", minutesAgo: 360 },
    { from: "customer", text: "What documents do I need for a small business loan?", minutesAgo: 300 },
  ]),
  [C.supTrash]: buildThread(C.supTrash, "whatsapp", [
    { from: "customer", text: "Congratulations! You have won a prize, click this link...", minutesAgo: 2880 },
  ]),
  // --------------------------------------------------------------------- ai
  [C.aiAhmed]: buildThread(C.aiAhmed, "whatsapp", [
    { from: "customer", text: "Hi, I want to apply for a personal loan.", minutesAgo: 120 },
    { from: "ai", text: "Welcome to Vitas Iraq! I'll ask a few quick questions to check your eligibility. Do you have a guarantee (collateral) for the loan?", minutesAgo: 118 },
    { from: "customer", text: "Yes", minutesAgo: 116 },
    { from: "ai", text: "Are you above 21 years old?", minutesAgo: 115 },
    { from: "customer", text: "Yes", minutesAgo: 113 },
    { from: "ai", text: "Are you an Iraqi resident with a valid national ID?", minutesAgo: 112 },
    { from: "customer", text: "Yes", minutesAgo: 110 },
    { from: "ai", text: "Do you have stable employment or business income?", minutesAgo: 109 },
    { from: "customer", text: "Yes, salaried in the private sector.", minutesAgo: 107 },
    { from: "ai", text: "Is your monthly income above 500,000 IQD?", minutesAgo: 106 },
    { from: "customer", text: "Yes, about 950,000", minutesAgo: 104 },
    { from: "ai", text: "Have you lived at your current address for more than 1 year?", minutesAgo: 103 },
    { from: "customer", text: "Yes, 8 years in Baghdad.", minutesAgo: 100 },
    { from: "ai", text: "What type of loan are you interested in?", minutesAgo: 99 },
    { from: "customer", text: "Personal loan", minutesAgo: 97 },
    { from: "ai", text: "How much would you like to borrow (IQD)?", minutesAgo: 96 },
    { from: "customer", text: "5,000,000 IQD", minutesAgo: 95 },
    { from: "ai", text: "You are pre-qualified! A loan officer will contact you shortly.", minutesAgo: 60 },
  ]),
  [C.aiRania]: buildThread(C.aiRania, "instagram", [
    { from: "customer", text: "Hello, I want to continue my loan application.", minutesAgo: 150 },
    { from: "ai", text: "Welcome back! Do you have a guarantee (collateral) for the loan?", minutesAgo: 148 },
    { from: "customer", text: "Yes", minutesAgo: 146 },
    { from: "ai", text: "Are you above 21 years old?", minutesAgo: 145 },
    { from: "customer", text: "Yes. But first — I sent my documents twice already and nobody answered me!", minutesAgo: 140 },
    { from: "ai", text: "I'm sorry to hear that. This sounds like something our support team should handle.", minutesAgo: 139 },
    { from: "ai", text: "Connecting you with a support agent now.", minutesAgo: 120 },
  ]),
  [C.aiZahra]: buildThread(C.aiZahra, "facebook", [
    { from: "customer", text: "Can I get a loan?", minutesAgo: 420 },
    { from: "ai", text: "I can check your eligibility in a few questions. Do you have a guarantee (collateral) for the loan?", minutesAgo: 418 },
    { from: "customer", text: "No", minutesAgo: 416 },
    { from: "ai", text: "Are you above 21 years old?", minutesAgo: 415 },
    { from: "customer", text: "Yes", minutesAgo: 413 },
    { from: "ai", text: "Are you an Iraqi resident with a valid national ID?", minutesAgo: 412 },
    { from: "customer", text: "Yes", minutesAgo: 410 },
    { from: "ai", text: "Do you have stable employment or business income?", minutesAgo: 409 },
    { from: "customer", text: "Yes, part-time work", minutesAgo: 407 },
    { from: "ai", text: "Is your monthly income above 500,000 IQD?", minutesAgo: 406 },
    { from: "customer", text: "No, about 300,000", minutesAgo: 405 },
    { from: "ai", text: "Unfortunately you do not meet the minimum income requirement right now.", minutesAgo: 360 },
  ]),
  [C.aiTariq]: buildThread(C.aiTariq, "whatsapp", [
    { from: "customer", text: "Hi, I saw your ad about quick loans.", minutesAgo: 60 },
    { from: "ai", text: "Welcome! I'll ask a few quick questions. Do you have a guarantee (collateral) for the loan?", minutesAgo: 58 },
    { from: "customer", text: "Yes", minutesAgo: 56 },
    { from: "ai", text: "Are you above 21 years old?", minutesAgo: 55 },
    { from: "customer", text: "Yes", minutesAgo: 53 },
    { from: "ai", text: "Are you an Iraqi resident with a valid national ID?", minutesAgo: 52 },
    { from: "customer", text: "Yes", minutesAgo: 50 },
    { from: "ai", text: "Do you have stable employment or business income?", minutesAgo: 49 },
    { from: "customer", text: "I'm not sure, can I check with my employer first?", minutesAgo: 30 },
  ]),
  [C.aiYasmin]: buildThread(C.aiYasmin, "instagram", [
    { from: "customer", text: "Hi! Do you offer loans for small businesses?", minutesAgo: 1600 },
    { from: "ai", text: "We do! Do you have a guarantee (collateral) for the loan?", minutesAgo: 1598 },
    { from: "customer", text: "Yes", minutesAgo: 1596 },
    { from: "ai", text: "Are you above 21 years old?", minutesAgo: 1595 },
    { from: "customer", text: "Yes", minutesAgo: 1593 },
    { from: "ai", text: "Are you an Iraqi resident with a valid national ID?", minutesAgo: 1592 },
    { from: "customer", text: "Yes", minutesAgo: 1590 },
    { from: "ai", text: "Do you have stable employment or business income?", minutesAgo: 1589 },
    { from: "customer", text: "Yes, I own a salon in Erbil.", minutesAgo: 1587 },
    { from: "ai", text: "Is your monthly income above 500,000 IQD?", minutesAgo: 1586 },
    { from: "customer", text: "Yes, around 1,200,000", minutesAgo: 1584 },
    { from: "ai", text: "Have you lived at your current address for more than 1 year?", minutesAgo: 1583 },
    { from: "customer", text: "Yes, 5 years.", minutesAgo: 1580 },
    { from: "ai", text: "What type of loan are you interested in?", minutesAgo: 1579 },
    { from: "customer", text: "Small business", minutesAgo: 1577 },
    { from: "ai", text: "How much would you like to borrow (IQD)?", minutesAgo: 1576 },
    { from: "customer", text: "12,000,000 IQD to expand the salon", minutesAgo: 1575 },
    { from: "ai", text: "You are pre-qualified for a small business loan!", minutesAgo: 1440 },
  ]),
};

export function getMockMessages(conversationId: string): ApiMessage[] {
  return MOCK_MESSAGES_BY_CONVERSATION[conversationId] ?? [];
}
