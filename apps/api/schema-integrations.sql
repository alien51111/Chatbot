-- Workspace channel integrations (WhatsApp, Facebook, Instagram, Website)
-- Apply after schema-multitenant.sql

CREATE TYPE integration_channel AS ENUM (
  'whatsapp',
  'facebook',
  'instagram',
  'website'
);

CREATE TABLE IF NOT EXISTS workspace_integrations (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  channel       integration_channel NOT NULL,
  credentials   jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_connected  boolean NOT NULL DEFAULT false,
  connected_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, channel)
);

CREATE INDEX IF NOT EXISTS idx_workspace_integrations_workspace
  ON workspace_integrations (workspace_id);

CREATE INDEX IF NOT EXISTS idx_workspace_integrations_wa_phone
  ON workspace_integrations ((credentials->>'phoneNumberId'))
  WHERE channel = 'whatsapp';

CREATE INDEX IF NOT EXISTS idx_workspace_integrations_fb_page
  ON workspace_integrations ((credentials->>'pageId'))
  WHERE channel = 'facebook';

CREATE INDEX IF NOT EXISTS idx_workspace_integrations_ig_account
  ON workspace_integrations ((credentials->>'igAccountId'))
  WHERE channel = 'instagram';
