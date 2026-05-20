-- =============================================================================
-- Vitas Backend — PostgreSQL Schema
-- =============================================================================
-- Run in: Supabase Dashboard → SQL Editor
--
-- Purpose:
--   Canonical record of all application tables. Backend access uses the Supabase
--   service role (bypasses RLS). Frontend never queries these tables directly.
--
-- Cloud SQL migration (target ~3 months):
--   1. Replace `profiles.id REFERENCES auth.users` with a standalone UUID PK and
--      a dedicated `users` / auth table managed by your JWT service.
--   2. Re-run this file (minus auth.users FK) against Cloud SQL.
--   3. pg_dump data-only from Supabase → pg_restore to Cloud SQL.
--   4. Extensions below are standard PostgreSQL and work on Cloud SQL.
-- =============================================================================

-- Extensions ------------------------------------------------------------------

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Optional: enable when AI/RAG embeddings are added (Section 8 of architecture doc)
-- CREATE EXTENSION IF NOT EXISTS "vector";

-- Enumerations ----------------------------------------------------------------
-- Portable to Cloud SQL. Add new values with ALTER TYPE ... ADD VALUE.

CREATE TYPE user_role AS ENUM (
  'admin',
  'supervisor',
  'agent',
  'support',
  'loan_officer'
);

CREATE TYPE channel_type AS ENUM (
  'whatsapp',
  'facebook',
  'instagram',
  'website',
  'app'
);

CREATE TYPE conversation_source AS ENUM (
  'support',
  'ai'
);

CREATE TYPE conversation_status AS ENUM (
  'open',
  'in_progress',
  'resolved',
  'escalated',
  'closed'
);

CREATE TYPE conversation_priority AS ENUM (
  'low',
  'normal',
  'high',
  'urgent'
);

CREATE TYPE activity_status AS ENUM (
  'qualified',
  'pending',
  'escalated'
);

CREATE TYPE issue_type AS ENUM (
  'complaint',
  'general',
  'loan',
  'other'
);

CREATE TYPE message_sender_type AS ENUM (
  'customer',
  'agent',
  'system',
  'ai'
);

CREATE TYPE message_content_type AS ENUM (
  'text',
  'image',
  'audio',
  'document',
  'template'
);

CREATE TYPE message_status AS ENUM (
  'raw',
  'processing',
  'queued',
  'sent',
  'delivered',
  'read',
  'failed'
);

CREATE TYPE qualification_status AS ENUM (
  'qualified',
  'not_qualified',
  'pending'
);

CREATE TYPE ticket_status AS ENUM (
  'open',
  'in_progress',
  'resolved',
  'closed'
);

CREATE TYPE assignment_type AS ENUM (
  'manual',
  'auto',
  'escalation',
  'handover'
);

-- Shared trigger helper -------------------------------------------------------

CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- profiles --------------------------------------------------------------------
-- Supabase: one row per auth.users record, created on signup via trigger or API.
-- Cloud SQL: drop the auth.users FK and treat id as the primary user identifier.

CREATE TABLE profiles (
  id            UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email         TEXT NOT NULL,
  full_name     TEXT,
  role          user_role NOT NULL DEFAULT 'agent',
  region        TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT profiles_email_unique UNIQUE (email)
);

CREATE INDEX idx_profiles_role ON profiles (role);
CREATE INDEX idx_profiles_region ON profiles (region) WHERE region IS NOT NULL;

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE profiles IS 'Application users. Roles enforced server-side on every route.';
COMMENT ON COLUMN profiles.region IS 'Used for loan_officer regional filtering.';

-- conversations ---------------------------------------------------------------
-- One thread per customer on a channel. Assignment history lives in assignments.

CREATE TABLE conversations (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel                 channel_type NOT NULL,
  source                  conversation_source NOT NULL DEFAULT 'support',
  customer_name           TEXT,
  customer_ref            TEXT NOT NULL,
  status                  conversation_status NOT NULL DEFAULT 'open',
  priority                conversation_priority NOT NULL DEFAULT 'normal',
  tags                    TEXT[] NOT NULL DEFAULT '{}',
  issue_type              issue_type,
  activity_status         activity_status NOT NULL DEFAULT 'pending',
  unread_count            INTEGER NOT NULL DEFAULT 0,
  is_escalated            BOOLEAN NOT NULL DEFAULT FALSE,
  escalated_to_id         UUID REFERENCES conversations (id) ON DELETE SET NULL,
  escalated_from_id       UUID REFERENCES conversations (id) ON DELETE SET NULL,
  assigned_agent_id       UUID REFERENCES profiles (id) ON DELETE SET NULL,
  last_message_at         TIMESTAMPTZ,
  last_message_snippet    TEXT,
  in_trash                BOOLEAN NOT NULL DEFAULT FALSE,
  needs_ai_review         BOOLEAN NOT NULL DEFAULT FALSE,
  metadata                JSONB NOT NULL DEFAULT '{}',
  created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT conversations_customer_channel_unique
    UNIQUE (channel, customer_ref)
);

CREATE INDEX idx_conversations_status ON conversations (status);
CREATE INDEX idx_conversations_source ON conversations (source);
CREATE INDEX idx_conversations_channel ON conversations (channel);
CREATE INDEX idx_conversations_assigned_agent ON conversations (assigned_agent_id)
  WHERE assigned_agent_id IS NOT NULL;
CREATE INDEX idx_conversations_last_message_at ON conversations (last_message_at DESC NULLS LAST);
CREATE INDEX idx_conversations_activity_status ON conversations (activity_status);

CREATE TRIGGER conversations_set_updated_at
  BEFORE UPDATE ON conversations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE conversations IS 'Omnichannel conversation threads (WhatsApp, FB, IG, etc.).';
COMMENT ON COLUMN conversations.customer_ref IS 'Phone number or platform user ID (Meta sender.id).';
COMMENT ON COLUMN conversations.assigned_agent_id IS 'Denormalized current assignee; see assignments for history.';

-- messages --------------------------------------------------------------------
-- Idempotency: meta_message_id (inbound) and idempotency_key (outbound).

CREATE TABLE messages (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id     UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  meta_message_id     TEXT,
  idempotency_key     UUID,
  channel             channel_type NOT NULL,
  sender_type         message_sender_type NOT NULL,
  sender_ref          TEXT,
  sender_profile_id   UUID REFERENCES profiles (id) ON DELETE SET NULL,
  content_type        message_content_type NOT NULL DEFAULT 'text',
  body                TEXT,
  media_url           TEXT,
  status              message_status NOT NULL DEFAULT 'raw',
  received_at         TIMESTAMPTZ,
  sent_at             TIMESTAMPTZ,
  delivered_at        TIMESTAMPTZ,
  read_at             TIMESTAMPTZ,
  error_message       TEXT,
  metadata            JSONB NOT NULL DEFAULT '{}',
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT messages_meta_message_id_unique UNIQUE (meta_message_id),
  CONSTRAINT messages_idempotency_key_unique UNIQUE (idempotency_key)
);

CREATE INDEX idx_messages_conversation_created ON messages (conversation_id, created_at DESC);
CREATE INDEX idx_messages_status ON messages (status);
CREATE INDEX idx_messages_sender_type ON messages (sender_type);

CREATE TRIGGER messages_set_updated_at
  BEFORE UPDATE ON messages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE messages IS 'All inbound and outbound messages. Webhook saves raw payload first.';
COMMENT ON COLUMN messages.meta_message_id IS 'Meta message_id — ON CONFLICT DO NOTHING prevents duplicates.';
COMMENT ON COLUMN messages.idempotency_key IS 'UUID generated before outbound enqueue; prevents double-send on retry.';

-- leads -----------------------------------------------------------------------
-- Loan qualification pipeline linked to originating conversation when available.

CREATE TABLE leads (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id       UUID REFERENCES conversations (id) ON DELETE SET NULL,
  reference_code        TEXT NOT NULL,
  full_name             TEXT NOT NULL,
  phone                 TEXT,
  email                 TEXT,
  location              TEXT,
  branch                TEXT,
  region                TEXT,
  channel               channel_type NOT NULL,
  qualification_status  qualification_status NOT NULL DEFAULT 'pending',
  loan_type             TEXT,
  loan_amount_iqd       BIGINT,
  loan_offer_accepted   BOOLEAN NOT NULL DEFAULT FALSE,
  criteria              JSONB NOT NULL DEFAULT '{}',
  qualified_by          UUID REFERENCES profiles (id) ON DELETE SET NULL,
  qualified_at          TIMESTAMPTZ,
  metadata              JSONB NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT leads_reference_code_unique UNIQUE (reference_code)
);

CREATE INDEX idx_leads_qualification_status ON leads (qualification_status);
CREATE INDEX idx_leads_region ON leads (region) WHERE region IS NOT NULL;
CREATE INDEX idx_leads_channel ON leads (channel);
CREATE INDEX idx_leads_conversation ON leads (conversation_id) WHERE conversation_id IS NOT NULL;

CREATE TRIGGER leads_set_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE leads IS 'Loan qualification records with AI/human assessment criteria.';
COMMENT ON COLUMN leads.criteria IS 'JSON snapshot: employment, income, age, residency checks.';

-- tickets ---------------------------------------------------------------------
-- Formal support tickets (e.g. escalations from AI queue).

CREATE TABLE tickets (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id   UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  ticket_number     TEXT NOT NULL,
  title             TEXT NOT NULL,
  description       TEXT,
  status            ticket_status NOT NULL DEFAULT 'open',
  priority          conversation_priority NOT NULL DEFAULT 'normal',
  issue_type        issue_type,
  created_by        UUID REFERENCES profiles (id) ON DELETE SET NULL,
  assigned_to       UUID REFERENCES profiles (id) ON DELETE SET NULL,
  resolved_at       TIMESTAMPTZ,
  metadata          JSONB NOT NULL DEFAULT '{}',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT tickets_ticket_number_unique UNIQUE (ticket_number)
);

CREATE INDEX idx_tickets_status ON tickets (status);
CREATE INDEX idx_tickets_assigned_to ON tickets (assigned_to) WHERE assigned_to IS NOT NULL;
CREATE INDEX idx_tickets_conversation ON tickets (conversation_id);

CREATE TRIGGER tickets_set_updated_at
  BEFORE UPDATE ON tickets
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMENT ON TABLE tickets IS 'Customer support tickets surfaced in the Tickets tab.';

-- assignments -----------------------------------------------------------------
-- Full assignment history; conversations.assigned_agent_id mirrors the active row.

CREATE TABLE assignments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id   UUID NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  agent_id          UUID NOT NULL REFERENCES profiles (id) ON DELETE CASCADE,
  assigned_by       UUID REFERENCES profiles (id) ON DELETE SET NULL,
  assignment_type   assignment_type NOT NULL DEFAULT 'manual',
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  notes             TEXT,
  assigned_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  unassigned_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_assignments_conversation ON assignments (conversation_id);
CREATE INDEX idx_assignments_agent_active ON assignments (agent_id, is_active)
  WHERE is_active = TRUE;
CREATE UNIQUE INDEX idx_assignments_one_active_per_conversation
  ON assignments (conversation_id)
  WHERE is_active = TRUE;

COMMENT ON TABLE assignments IS 'Agent assignment history. Only one active assignment per conversation.';

-- Row Level Security ----------------------------------------------------------
-- Backend uses service role (bypasses RLS). Enable RLS as defense-in-depth;
-- add policies only if Supabase client-side access is ever introduced.

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE assignments ENABLE ROW LEVEL SECURITY;

-- No policies defined intentionally — all access goes through Express + service role.

-- Auto-create profile on Supabase Auth signup ---------------------------------
-- Cloud SQL migration: remove this trigger; create profiles from your auth API.

CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'agent')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
