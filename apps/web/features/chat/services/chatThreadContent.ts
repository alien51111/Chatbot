/** Static thread bodies for support & AI inbox UIs (keyed by conversation id). */

export type ThreadMessage = {
  sender: string;
  text: string;
  time: string;
  isAgent?: boolean;
<<<<<<< Updated upstream
=======
  /** Full agent line above bubble, e.g. "Agent Ahmed" or "Agent not assigned". */
  agentLabel?: string;
  internalOnly?: boolean;
>>>>>>> Stashed changes
  avatarUrl?: string;
  attachmentUrl?: string;
  attachmentKind?: "image" | "file";
  attachmentName?: string;
};

export type SupportThread = {
  phone: string;
  ticketId: string;
  avatarUrl: string;
  issueLabel?: string;
  messages: ThreadMessage[];
};

export const SUPPORT_THREAD_BY_ID: Record<string, SupportThread> = {
  "sup-1": {
    phone: "+964 770 100 1001",
    ticketId: "VT-441200",
    avatarUrl: "https://i.pravatar.cc/150?u=ma",
    issueLabel: "General",
    messages: [
      {
        sender: "Mohammad Salem",
        text: "Sure! let me check the other inquiry — can you confirm the branch?",
        time: "5:58pm",
        avatarUrl: "https://i.pravatar.cc/150?u=ma",
      },
      {
        sender: "You",
        text: "Baghdad Central is fine for pickup when you’re ready.",
        time: "5:59pm",
        isAgent: true,
      },
    ],
  },
  "sup-2": {
    phone: "07788899988",
    ticketId: "VT-441201",
    avatarUrl: "https://i.pravatar.cc/150?u=la",
    issueLabel: "Loan",
    messages: [
      {
        sender: "Layla Ahmed",
        text: "And one last thing before I forget, what files I need to attach?",
        time: "6:00pm",
        avatarUrl: "https://i.pravatar.cc/150?u=la",
      },
      {
        sender: "You",
        text: "You just need to attach your ID and some papers that are listed in the requierments list",
        time: "6:00pm",
        isAgent: true,
      },
      {
        sender: "Layla Ahmed",
        text: "okay I'll check them later",
        time: "6:00pm",
        avatarUrl: "https://i.pravatar.cc/150?u=la",
      },
      {
        sender: "You",
        text: "Done preparing your form you can receive it now.",
        time: "6:00pm",
        isAgent: true,
      },
      {
        sender: "Layla Ahmed",
        text: "Thank you!",
        time: "6:00pm",
        avatarUrl: "https://i.pravatar.cc/150?u=la",
      },
    ],
  },
  "sup-3": {
    phone: "+964 771 200 3003",
    ticketId: "VT-441202",
    avatarUrl: "https://i.pravatar.cc/150?u=sh",
    issueLabel: "General",
    messages: [
      {
        sender: "Sara Hassan",
        text: "Let the sky fall — I meant to ask if my application was archived.",
        time: "4:12pm",
        avatarUrl: "https://i.pravatar.cc/150?u=sh",
      },
      {
        sender: "You",
        text: "It’s marked resolved on our side. I’ve reopened the thread if you need anything else.",
        time: "4:20pm",
        isAgent: true,
      },
    ],
  },
  "sup-4": {
    phone: "+964 772 300 4004",
    ticketId: "VT-441203",
    avatarUrl: "https://i.pravatar.cc/150?u=ak",
    issueLabel: "Complaint",
    messages: [
      {
        sender: "Ahmed Kareem",
        text: "When it crumbles — I still haven’t received the callback promised yesterday.",
        time: "3:40pm",
        avatarUrl: "https://i.pravatar.cc/150?u=ak",
      },
      {
        sender: "You",
        text: "Sorry for the delay. I’m escalating this to a supervisor now.",
        time: "3:45pm",
        isAgent: true,
      },
    ],
  },
  "sup-5": {
    phone: "+964 773 400 5005",
    ticketId: "VT-441204",
    avatarUrl: "https://i.pravatar.cc/150?u=na",
    issueLabel: "Complaint",
    messages: [
      {
        sender: "Noor Ali",
        text: "We will stand tall — but I need a clear timeline for the loan decision.",
        time: "2:10pm",
        avatarUrl: "https://i.pravatar.cc/150?u=na",
      },
      {
        sender: "You",
        text: "You should have an update within one business day. I’ve flagged this as escalated.",
        time: "2:18pm",
        isAgent: true,
      },
    ],
  },
  "sup-6": {
    phone: "+964 774 500 6006",
    ticketId: "VT-441205",
    avatarUrl: "https://i.pravatar.cc/150?u=zm",
    issueLabel: "Loan",
    messages: [
      {
        sender: "Zainab Mustafa",
        text: "Can you help me with this? I’m not sure which loan product fits.",
        time: "1:05pm",
        avatarUrl: "https://i.pravatar.cc/150?u=zm",
      },
      {
        sender: "You",
        text: "Let’s compare personal vs small-business — I’ll send a short checklist.",
        time: "1:12pm",
        isAgent: true,
      },
    ],
  },
};

export type AiReviewThread = {
  phone: string;
  avatarUrl: string;
  summary: string;
  messages: ThreadMessage[];
};

export const AI_THREAD_BY_ID: Record<string, AiReviewThread> = {
  "ai-1": {
    phone: "+964 770 123 4567",
    avatarUrl: "https://i.pravatar.cc/150?u=ah1",
    summary:
      "Ahmed (customer) inquired about microloan requirements for his small tailoring business. The AI verified his age, business tenure, and location. The customer meets all primary criteria and agreed to provide a guarantor. The next step is for an agent to formally review and confirm qualification.",
    messages: [
      {
        sender: "Ahmed",
        text: "مرحباً، أريد الاستفسار عن القروض المتاحة لأصحاب المشاريع الصغيرة",
        time: "10:24 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=ah1",
      },
      {
        sender: "AI Assistant",
        text: "مرحباً أحمد! يسعدني مساعدتك. لدينا عدة برامج تمويلية لأصحاب المشاريع الصغيرة. هل تريد معرفة المزيد عن شروط التأهل للقرض؟",
        time: "10:24 AM",
        isAgent: true,
      },
      {
        sender: "Ahmed",
        text: "نعم، ما هي الشروط المطلوبة؟",
        time: "10:25 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=ah1",
      },
      {
        sender: "AI Assistant",
        text: "للتأهل للقرض، تحتاج إلى: 1) أن يكون عمرك 21 سنة فأكثر 2) أن يكون مشروعك قائماً منذ سنتين على الأقل 3) وجود كفيل 4) أن تكون ضمن المنطقة الجغرافية المعتمدة. هل تريد التقديم الآن؟",
        time: "10:25 AM",
        isAgent: true,
      },
    ],
  },
  "ai-2": {
    phone: "+964 781 111 2200",
    avatarUrl: "https://i.pravatar.cc/150?u=sj",
    summary:
      "Sara asked for written loan requirements. The AI outlined age, income, and guarantor rules and offered to start an application.",
    messages: [
      {
        sender: "Sara Al-Jabouri",
        text: "What are the loan requirements?",
        time: "9:50 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=sj",
      },
      {
        sender: "AI Assistant",
        text: "Typically we look at age (21+), stable income, and a guarantor. Would you like a checklist by email?",
        time: "9:51 AM",
        isAgent: true,
      },
    ],
  },
  "ai-3": {
    phone: "+964 782 222 3300",
    avatarUrl: "https://i.pravatar.cc/150?u=oi",
    summary:
      "Omar asked about applying online. AI explained the digital flow and next verification steps.",
    messages: [
      {
        sender: "Omar Ibrahim",
        text: "Can I apply for a loan online?",
        time: "9:12 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=oi",
      },
      {
        sender: "AI Assistant",
        text: "Yes — you can start online and upload ID and income proof. A specialist will verify within 1–2 days.",
        time: "9:13 AM",
        isAgent: true,
      },
    ],
  },
  "ai-4": {
    phone: "+964 783 333 4400",
    avatarUrl: "https://i.pravatar.cc/150?u=fn",
    summary: "Fatima asked for the nearest branch. AI returned branch hours and a map link template.",
    messages: [
      {
        sender: "Fatima Noor",
        text: "أين أقرب فرع لكم؟",
        time: "8:40 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=fn",
      },
      {
        sender: "AI Assistant",
        text: "The nearest branch to your area is listed in your profile city — I can share directions and working hours.",
        time: "8:41 AM",
        isAgent: true,
      },
    ],
  },
  "ai-5": {
    phone: "+964 784 444 5500",
    avatarUrl: "https://i.pravatar.cc/150?u=ak2",
    summary:
      "Ali asked about microloans; AI provided limits and documents, then flagged escalation for income edge case.",
    messages: [
      {
        sender: "Ali Karim",
        text: "I need information about microloans",
        time: "7:55 AM",
        avatarUrl: "https://i.pravatar.cc/150?u=ak2",
      },
      {
        sender: "AI Assistant",
        text: "Microloans here start at smaller ticket sizes with lighter documentation. If income is near the threshold, a human review is required.",
        time: "7:56 AM",
        isAgent: true,
      },
    ],
  },
};
