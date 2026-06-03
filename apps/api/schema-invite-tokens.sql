-- Invite & password-reset tokens
-- Apply after schema-auth.sql and schema-multitenant.sql

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE users ADD CONSTRAINT users_status_check
  CHECK (status IN ('active', 'inactive', 'pending'));

CREATE TYPE invite_token_purpose AS ENUM ('invite', 'password_reset');

CREATE TABLE IF NOT EXISTS invite_tokens (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token         uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  workspace_id  uuid REFERENCES companies (id) ON DELETE CASCADE,
  purpose       invite_token_purpose NOT NULL DEFAULT 'invite',
  expires_at    timestamptz NOT NULL,
  used_at       timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invite_tokens_token ON invite_tokens (token);
CREATE INDEX IF NOT EXISTS idx_invite_tokens_user ON invite_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_invite_tokens_active
  ON invite_tokens (token, purpose)
  WHERE used_at IS NULL;
