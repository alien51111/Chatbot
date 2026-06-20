-- Automated flow engine schema extension
-- Apply after schema.sql and schema-multitenant.sql

ALTER TABLE automation_flows
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS draft_graph jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS published_version_id uuid,
  ADD COLUMN IF NOT EXISTS platform_greeting jsonb NOT NULL DEFAULT '{"enabled":false,"text":""}'::jsonb;

ALTER TABLE leads
  ADD COLUMN IF NOT EXISTS company_id uuid REFERENCES companies(id),
  ADD COLUMN IF NOT EXISTS flow_id uuid,
  ADD COLUMN IF NOT EXISTS flow_session_id uuid;

CREATE TABLE IF NOT EXISTS automation_flow_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_id uuid NOT NULL REFERENCES automation_flows(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  version_number int NOT NULL,
  ui_graph jsonb NOT NULL,
  execution_graph jsonb NOT NULL,
  validation_report jsonb,
  published_at timestamptz NOT NULL DEFAULT now(),
  published_by uuid REFERENCES profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (flow_id, version_number)
);

CREATE TABLE IF NOT EXISTS flow_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  conversation_id uuid NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL REFERENCES automation_flows(id) ON DELETE CASCADE,
  flow_version_id uuid NOT NULL REFERENCES automation_flow_versions(id) ON DELETE CASCADE,
  channel text NOT NULL,
  current_node_id text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  awaiting_input boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  visit_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE TABLE IF NOT EXISTS lead_flow_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  flow_id uuid NOT NULL,
  flow_version_id uuid NOT NULL REFERENCES automation_flow_versions(id) ON DELETE CASCADE,
  question_key text NOT NULL,
  question_text text NOT NULL,
  answer_value jsonb NOT NULL,
  node_type text,
  save_to_profile boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (lead_id, question_key)
);

CREATE INDEX IF NOT EXISTS idx_flow_versions_flow ON automation_flow_versions(flow_id);
CREATE INDEX IF NOT EXISTS idx_flow_sessions_conversation ON flow_sessions(conversation_id);
CREATE INDEX IF NOT EXISTS idx_flow_sessions_active ON flow_sessions(conversation_id, status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_lead_flow_answers_lead ON lead_flow_answers(lead_id);
CREATE INDEX IF NOT EXISTS idx_automation_flows_company_active ON automation_flows(company_id, is_active);

ALTER TABLE automation_flows
  DROP CONSTRAINT IF EXISTS automation_flows_published_version_id_fkey;

ALTER TABLE automation_flows
  ADD CONSTRAINT automation_flows_published_version_id_fkey
  FOREIGN KEY (published_version_id) REFERENCES automation_flow_versions(id);

ALTER TABLE leads
  DROP CONSTRAINT IF EXISTS leads_flow_session_id_fkey;

ALTER TABLE leads
  ADD CONSTRAINT leads_flow_session_id_fkey
  FOREIGN KEY (flow_session_id) REFERENCES flow_sessions(id);

ALTER TABLE leads
  DROP CONSTRAINT IF EXISTS leads_flow_id_fkey;

ALTER TABLE leads
  ADD CONSTRAINT leads_flow_id_fkey
  FOREIGN KEY (flow_id) REFERENCES automation_flows(id);

-- Step 1.1 — FK on lead_flow_answers.flow_version_id (prevents orphaned answer rows)
ALTER TABLE lead_flow_answers
  DROP CONSTRAINT IF EXISTS lead_flow_answers_flow_version_id_fkey;

ALTER TABLE lead_flow_answers
  ADD CONSTRAINT lead_flow_answers_flow_version_id_fkey
  FOREIGN KEY (flow_version_id) REFERENCES automation_flow_versions(id) ON DELETE CASCADE;

-- Step 1.2 — completed_at on flow_sessions (for Reports / session lifecycle)
ALTER TABLE flow_sessions
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

-- Step 4.1 — resolve conflicts when multiple channel_open flows are active
ALTER TABLE automation_flows
  ADD COLUMN IF NOT EXISTS priority int NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_automation_flows_company_active_priority
  ON automation_flows(company_id, is_active, priority DESC);

-- Step 4.2 — reporting queries on completed / abandoned sessions
CREATE INDEX IF NOT EXISTS idx_flow_sessions_company_status
  ON flow_sessions(company_id, status);

-- Step 4.3 — legacy builder column (replaced by draft_graph)
ALTER TABLE automation_flows
  DROP COLUMN IF EXISTS definition;

-- Optimistic locking for concurrent inbound message processing
ALTER TABLE flow_sessions
  ADD COLUMN IF NOT EXISTS version int NOT NULL DEFAULT 0;

-- Atomic unread_count increment for inbound message processing
CREATE OR REPLACE FUNCTION increment_conversation_unread(p_conversation_id uuid)
RETURNS void
LANGUAGE sql
AS $$
  UPDATE conversations
  SET unread_count = unread_count + 1
  WHERE id = p_conversation_id;
$$;
