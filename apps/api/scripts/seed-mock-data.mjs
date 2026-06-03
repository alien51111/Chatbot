/**
 * Insert temporary demo data tagged with mockBatch = vitas-mock-v1.
 *
 * Usage (from apps/api):
 *   pnpm seed:mock
 *
 * Remove later:
 *   pnpm purge:mock
 */

import {
  MOCK_BATCH,
  MOCK_KB_DATASET_ID,
  createSupabaseClient,
  hoursAgo,
  minutesAgo,
  mockMeta,
  resolveCompanyId,
} from './mock-data.shared.mjs';

async function assertNotAlreadySeeded(supabase) {
  const { count, error } = await supabase
    .from('conversations')
    .select('id', { count: 'exact', head: true })
    .eq('metadata->>mockBatch', MOCK_BATCH);

  if (error) throw new Error(`Failed to check existing mock data: ${error.message}`);
  if ((count ?? 0) > 0) {
    console.error(
      `Mock batch "${MOCK_BATCH}" already exists (${count} conversations). Run pnpm purge:mock first.`,
    );
    process.exit(1);
  }
}

async function seedKnowledgeDataset(supabase, companyId) {
  const dataset = {
    id: MOCK_KB_DATASET_ID,
    name: '[MOCK] Vitas Loan FAQ',
    contentType: 'FAQ',
    dataFormat: 'Free Text',
    freeTextContent: `[MOCK DATA — safe to delete with pnpm purge:mock]

Q: What loan products does Vitas offer?
A: Vitas offers personal loans, salary-backed loans, and small business financing for eligible customers in Iraq.

Q: What is the minimum monthly income?
A: Applicants typically need a stable monthly income of at least 500,000 IQD.

Q: How long does approval take?
A: Most applications are reviewed within 2–3 business days after documents are submitted.

Q: Can I apply through WhatsApp?
A: Yes. Message us on WhatsApp and our team or AI assistant will guide you through the first steps.`,
    enabled: true,
    files: [],
    updatedAt: new Date().toISOString(),
    mock: true,
    mockBatch: MOCK_BATCH,
  };

  const { data: existing } = await supabase
    .from('ai_configs')
    .select('settings')
    .eq('company_id', companyId)
    .maybeSingle();

  const settings = (existing?.settings ?? {});
  const datasets = Array.isArray(settings.knowledgeDatasets) ? settings.knowledgeDatasets : [];
  const withoutMock = datasets.filter((row) => row?.id !== MOCK_KB_DATASET_ID);

  const nextSettings = {
    ...settings,
    knowledgeDatasets: [...withoutMock, dataset],
  };

  const { error } = await supabase.from('ai_configs').upsert(
    {
      company_id: companyId,
      model: existing?.model ?? 'gemini-2.5-flash',
      enabled: existing?.enabled ?? true,
      settings: nextSettings,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'company_id' },
  );

  if (error) throw new Error(`Failed to seed knowledge dataset: ${error.message}`);
}

function buildMockConversations(companyId) {
  return [
    {
      key: 'wa-sara',
      channel: 'whatsapp',
      customer_name: 'Sara Al-Mousawi',
      customer_ref: 'mock-wa-9647701234567',
      status: 'open',
      source: 'ai',
      activity_status: 'pending',
      issue_type: 'loan',
      unread_count: +2,
      needs_ai_review: true,
      last_message_snippet: 'What documents do I need for a personal loan?',
      messages: [
        {
          sender_type: 'customer',
          body: 'السلام عليكم، أريد معلومات عن قرض شخصي',
          status: 'delivered',
          offsetMinutes: 45,
        },
        {
          sender_type: 'ai',
          body: 'وعليكم السلام Sara! Vitas offers personal loans for eligible applicants. May I ask your monthly income range?',
          status: 'sent',
          offsetMinutes: 44,
        },
        {
          sender_type: 'customer',
          body: 'What documents do I need for a personal loan?',
          status: 'delivered',
          offsetMinutes: 2,
        },
      ],
    },
    {
      key: 'wa-ahmed',
      channel: 'whatsapp',
      customer_name: 'Ahmed Hassan',
      customer_ref: 'mock-wa-9647809876543',
      status: 'in_progress',
      source: 'support',
      activity_status: 'pending',
      issue_type: 'general',
      unread_count: 0,
      needs_ai_review: false,
      last_message_snippet: 'Thank you, that helps.',
      messages: [
        {
          sender_type: 'customer',
          body: 'What are your working hours?',
          status: 'delivered',
          offsetMinutes: 180,
        },
        {
          sender_type: 'ai',
          body: 'We are open Sunday–Thursday, 9:00 AM to 5:00 PM (Baghdad time).',
          status: 'sent',
          offsetMinutes: 179,
        },
        {
          sender_type: 'customer',
          body: 'Thank you, that helps.',
          status: 'delivered',
          offsetMinutes: 120,
        },
      ],
    },
    {
      key: 'fb-layla',
      channel: 'facebook',
      customer_name: 'Layla Fadhil',
      customer_ref: 'mock-fb-100009876543210',
      status: 'open',
      source: 'support',
      activity_status: 'pending',
      issue_type: 'complaint',
      unread_count: 1,
      needs_ai_review: false,
      last_message_snippet: 'Nobody called me back about my complaint.',
      messages: [
        {
          sender_type: 'customer',
          body: 'I filed a complaint last week and nobody contacted me.',
          status: 'delivered',
          offsetMinutes: 240,
        },
        {
          sender_type: 'agent',
          body: 'Sorry for the delay, Layla. I will check your case and call you today.',
          status: 'sent',
          offsetMinutes: 200,
        },
        {
          sender_type: 'customer',
          body: 'Nobody called me back about my complaint.',
          status: 'delivered',
          offsetMinutes: 60,
        },
      ],
    },
    {
      key: 'ig-karim',
      channel: 'instagram',
      customer_name: 'Karim Nasser',
      customer_ref: 'mock-ig-17841400006677888',
      status: 'in_progress',
      source: 'support',
      activity_status: 'pending',
      issue_type: 'loan',
      unread_count: 0,
      needs_ai_review: false,
      last_message_snippet: 'When will I receive the disbursement?',
      messages: [
        {
          sender_type: 'customer',
          body: 'My loan was approved — when is the disbursement?',
          status: 'delivered',
          offsetMinutes: 400,
        },
        {
          sender_type: 'agent',
          body: 'Congratulations Karim! Disbursement usually takes 2 business days after signing.',
          status: 'sent',
          offsetMinutes: 390,
        },
        {
          sender_type: 'customer',
          body: 'When will I receive the disbursement?',
          status: 'delivered',
          offsetMinutes: 300,
        },
      ],
    },
    {
      key: 'fb-noor',
      channel: 'facebook',
      customer_name: 'Noor Ali',
      customer_ref: 'mock-fb-100001234567890',
      status: 'escalated',
      source: 'ai',
      activity_status: 'escalated',
      issue_type: 'complaint',
      is_escalated: true,
      unread_count: 1,
      needs_ai_review: true,
      last_message_snippet: 'I need to speak with a manager please.',
      messages: [
        {
          sender_type: 'customer',
          body: 'My application has been pending for two weeks with no update.',
          status: 'delivered',
          offsetMinutes: 360,
        },
        {
          sender_type: 'ai',
          body: 'I am sorry for the delay, Noor. I can check common reasons or connect you with our support team.',
          status: 'sent',
          offsetMinutes: 358,
        },
        {
          sender_type: 'customer',
          body: 'I need to speak with a manager please.',
          status: 'delivered',
          offsetMinutes: 30,
        },
      ],
    },
    {
      key: 'ig-zainab',
      channel: 'instagram',
      customer_name: 'Zainab Kareem',
      customer_ref: 'mock-ig-17841400005566777',
      status: 'resolved',
      source: 'ai',
      activity_status: 'qualified',
      issue_type: 'loan',
      unread_count: 0,
      needs_ai_review: false,
      last_message_snippet: 'Perfect, I will visit the Erbil branch tomorrow.',
      messages: [
        {
          sender_type: 'customer',
          body: 'Do you have a branch in Erbil?',
          status: 'delivered',
          offsetMinutes: 720,
        },
        {
          sender_type: 'ai',
          body: 'Yes — Vitas Erbil branch is open Sunday–Thursday. Would you like the address?',
          status: 'sent',
          offsetMinutes: 718,
        },
        {
          sender_type: 'customer',
          body: 'Perfect, I will visit the Erbil branch tomorrow.',
          status: 'delivered',
          offsetMinutes: 700,
        },
      ],
    },
    {
      key: 'wa-omar',
      channel: 'whatsapp',
      customer_name: 'Omar Jalal',
      customer_ref: 'mock-wa-9647505551234',
      status: 'open',
      source: 'ai',
      activity_status: 'pending',
      issue_type: 'loan',
      unread_count: 1,
      needs_ai_review: false,
      last_message_snippet: 'My salary is 850,000 IQD per month.',
      messages: [
        {
          sender_type: 'customer',
          body: 'Hi, am I eligible for a 10 million IQD loan?',
          status: 'delivered',
          offsetMinutes: 90,
        },
        {
          sender_type: 'ai',
          body: 'Hi Omar! Eligibility depends on income, employment, and age. What is your approximate monthly salary?',
          status: 'sent',
          offsetMinutes: 88,
        },
        {
          sender_type: 'customer',
          body: 'My salary is 850,000 IQD per month.',
          status: 'delivered',
          offsetMinutes: 15,
        },
      ],
    },
  ].map((row) => ({ ...row, company_id: companyId, metadata: mockMeta({ mockKey: row.key }) }));
}

function buildMockLeads(companyId, conversationIdsByKey) {
  return [
    {
      reference_code: 'MOCK-LEAD-001',
      full_name: 'Zainab Kareem',
      phone: '+9647501112233',
      email: 'zainab.kareem@example.com',
      location: 'Erbil',
      branch: 'Erbil Main',
      region: 'Kurdistan',
      channel: 'instagram',
      qualification_status: 'qualified',
      loan_type: 'Personal Loan',
      loan_amount_iqd: 12000000,
      loan_offer_accepted: true,
      conversation_id: conversationIdsByKey['ig-zainab'] ?? null,
      criteria: {
        employmentStatus: { pass: true, value: 'Government employee' },
        monthlyIncome: { pass: true, value: '920,000 IQD' },
        age: { pass: true, value: '34' },
        residency: { pass: true, value: '3 years in Erbil' },
      },
      metadata: mockMeta({ mockKey: 'lead-zainab' }),
      created_at: hoursAgo(48),
    },
    {
      reference_code: 'MOCK-LEAD-002',
      full_name: 'Omar Jalal',
      phone: '+9647505551234',
      email: 'omar.jalal@example.com',
      location: 'Baghdad',
      branch: 'Baghdad Central',
      region: 'Baghdad',
      channel: 'whatsapp',
      qualification_status: 'pending',
      loan_type: 'Salary Loan',
      loan_amount_iqd: 10000000,
      loan_offer_accepted: false,
      conversation_id: conversationIdsByKey['wa-omar'] ?? null,
      criteria: {
        employmentStatus: { pass: true, value: 'Private sector' },
        monthlyIncome: { pass: true, value: '850,000 IQD' },
        age: { pass: true, value: '29' },
        residency: { pass: true, value: '2 years' },
      },
      metadata: mockMeta({ mockKey: 'lead-omar' }),
      created_at: hoursAgo(20),
    },
    {
      reference_code: 'MOCK-LEAD-003',
      full_name: 'Hassan Mahdi',
      phone: '+9647804445566',
      email: 'hassan.m@example.com',
      location: 'Basra',
      branch: 'Basra',
      region: 'Basra',
      channel: 'whatsapp',
      qualification_status: 'not_qualified',
      loan_type: 'Personal Loan',
      loan_amount_iqd: 15000000,
      loan_offer_accepted: false,
      criteria: {
        employmentStatus: { pass: false, value: 'Freelance' },
        monthlyIncome: { pass: false, value: '380,000 IQD' },
        age: { pass: true, value: '41' },
        residency: { pass: true, value: '5 years' },
      },
      metadata: mockMeta({ mockKey: 'lead-hassan' }),
      created_at: hoursAgo(72),
    },
    {
      reference_code: 'MOCK-LEAD-004',
      full_name: 'Layla Fadhil',
      phone: '+9647708889900',
      email: 'layla.f@example.com',
      location: 'Najaf',
      branch: 'Najaf',
      region: 'Najaf',
      channel: 'facebook',
      qualification_status: 'qualified',
      loan_type: 'Business Loan',
      loan_amount_iqd: 25000000,
      loan_offer_accepted: false,
      criteria: {
        employmentStatus: { pass: true, value: 'Business owner' },
        monthlyIncome: { pass: true, value: '1,400,000 IQD' },
        age: { pass: true, value: '38' },
        residency: { pass: true, value: '6 years' },
      },
      metadata: mockMeta({ mockKey: 'lead-layla' }),
      created_at: hoursAgo(96),
    },
    {
      reference_code: 'MOCK-LEAD-005',
      full_name: 'Sara Al-Mousawi',
      phone: '+9647701234567',
      email: 'sara.m@example.com',
      location: 'Baghdad',
      branch: 'Baghdad Central',
      region: 'Baghdad',
      channel: 'whatsapp',
      qualification_status: 'pending',
      loan_type: 'Personal Loan',
      loan_amount_iqd: 8000000,
      loan_offer_accepted: false,
      conversation_id: conversationIdsByKey['wa-sara'] ?? null,
      criteria: {
        employmentStatus: { pass: true, value: 'Bank employee' },
        monthlyIncome: { pass: true, value: '710,000 IQD' },
        age: { pass: true, value: '31' },
        residency: { pass: true, value: '4 years' },
      },
      metadata: mockMeta({ mockKey: 'lead-sara' }),
      created_at: hoursAgo(6),
    },
  ].map((row) => ({ ...row, company_id: companyId }));
}

async function seedConversations(supabase, companyId) {
  const templates = buildMockConversations(companyId);
  const conversationIdsByKey = {};

  for (const template of templates) {
    const { key, messages, ...conversationRow } = template;
    const lastMessageAt = minutesAgo(messages[messages.length - 1].offsetMinutes);

    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .insert({
        ...conversationRow,
        last_message_at: lastMessageAt,
        created_at: minutesAgo(messages[0].offsetMinutes + 5),
        updated_at: lastMessageAt,
      })
      .select('id')
      .single();

    if (convError || !conversation) {
      throw new Error(`Failed to insert conversation ${key}: ${convError?.message}`);
    }

    conversationIdsByKey[key] = conversation.id;

    const messageRows = messages.map((msg, index) => ({
      conversation_id: conversation.id,
      company_id: companyId,
      channel: conversationRow.channel,
      sender_type: msg.sender_type,
      sender_ref:
        msg.sender_type === 'customer' ? conversationRow.customer_ref : null,
      content_type: 'text',
      body: msg.body,
      status: msg.status,
      meta_message_id: `mock-${MOCK_BATCH}-${key}-msg-${index + 1}`,
      received_at: msg.sender_type === 'customer' ? minutesAgo(msg.offsetMinutes) : null,
      sent_at: msg.sender_type !== 'customer' ? minutesAgo(msg.offsetMinutes) : null,
      created_at: minutesAgo(msg.offsetMinutes),
      updated_at: minutesAgo(msg.offsetMinutes),
      metadata: mockMeta({ mockKey: `${key}-msg-${index + 1}` }),
    }));

    const { error: msgError } = await supabase.from('messages').insert(messageRows);
    if (msgError) throw new Error(`Failed to insert messages for ${key}: ${msgError.message}`);
  }

  return conversationIdsByKey;
}

async function seedLeads(supabase, companyId, conversationIdsByKey) {
  const rows = buildMockLeads(companyId, conversationIdsByKey);
  const { error } = await supabase.from('leads').insert(rows);
  if (error) throw new Error(`Failed to insert mock leads: ${error.message}`);
}

async function seedTickets(supabase, companyId, conversationIdsByKey) {
  const fbConversationId = conversationIdsByKey['fb-noor'];
  if (!fbConversationId) return;

  const { error } = await supabase.from('tickets').insert({
    conversation_id: fbConversationId,
    ticket_number: 'MOCK-TKT-001',
    title: '[MOCK] Escalated application delay',
    description: 'Customer requested manager after pending application with no update.',
    status: 'open',
    priority: 'high',
    issue_type: 'complaint',
    metadata: mockMeta({ mockKey: 'ticket-noor' }),
    created_at: hoursAgo(5),
    updated_at: hoursAgo(5),
  });

  if (error) throw new Error(`Failed to insert mock ticket: ${error.message}`);
}

async function seedNotifications(supabase, companyId, conversationIdsByKey) {
  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id')
    .eq('company_id', companyId)
    .eq('is_active', true)
    .limit(1);

  if (profileError) throw new Error(`Failed to resolve profile for notifications: ${profileError.message}`);
  const profileId = profiles?.[0]?.id;
  if (!profileId) return;

  const fbConversationId = conversationIdsByKey['fb-noor'] ?? null;
  const waConversationId = conversationIdsByKey['wa-sara'] ?? null;

  const { data: saraLead } = await supabase
    .from('leads')
    .select('id')
    .eq('reference_code', 'MOCK-LEAD-005')
    .maybeSingle();

  const { error } = await supabase.from('notifications').insert([
    {
      company_id: companyId,
      profile_id: profileId,
      type: 'conversation.escalated',
      title: '[MOCK] Escalation: Noor Ali requested a human',
      body: 'Noor Ali requested to speak with a manager on Facebook.',
      metadata: mockMeta({
        mockKey: 'notif-escalation',
        conversationId: fbConversationId,
        channel: 'facebook',
        customerName: 'Noor Ali',
      }),
      created_at: hoursAgo(1),
    },
    {
      company_id: companyId,
      profile_id: profileId,
      type: 'lead.new',
      title: '[MOCK] New qualification lead — Sara Al-Mousawi',
      body: 'Sara Al-Mousawi started a personal loan inquiry on WhatsApp.',
      metadata: mockMeta({
        mockKey: 'notif-lead',
        leadId: saraLead?.id ?? null,
        conversationId: waConversationId,
        channel: 'whatsapp',
        region: 'Baghdad',
      }),
      created_at: hoursAgo(3),
    },
  ]);

  if (error && error.code !== 'PGRST205' && error.code !== '42P01') {
    throw new Error(`Failed to insert mock notifications: ${error.message}`);
  }
}

async function main() {
  const supabase = createSupabaseClient();
  const companyId = await resolveCompanyId(supabase);

  await assertNotAlreadySeeded(supabase);

  console.log(`Seeding mock data for company ${companyId} (batch: ${MOCK_BATCH})...`);

  await seedKnowledgeDataset(supabase, companyId);
  console.log('  ✓ Knowledge dataset [MOCK] Vitas Loan FAQ');

  const conversationIdsByKey = await seedConversations(supabase, companyId);
  console.log(`  ✓ ${Object.keys(conversationIdsByKey).length} conversations + messages`);

  await seedLeads(supabase, companyId, conversationIdsByKey);
  console.log('  ✓ 5 qualification leads');

  await seedTickets(supabase, companyId, conversationIdsByKey);
  console.log('  ✓ 1 support ticket');

  await seedNotifications(supabase, companyId, conversationIdsByKey);
  console.log('  ✓ notifications (if table exists)');

  console.log('\nMock data ready. Remove anytime with: pnpm purge:mock');
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
