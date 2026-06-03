-- =============================================================================
-- Migrate user roles to: admin | support_agent | loan_officer
-- Safe to run on existing databases (adds enum value + rewrites profile rows).
-- =============================================================================

ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'support_agent';

UPDATE profiles
SET role = 'support_agent'
WHERE role IN ('agent', 'support');

UPDATE profiles
SET role = 'admin'
WHERE role = 'supervisor';

-- JWT auth users table (schema-auth.sql)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role'
  ) THEN
    UPDATE users
    SET role = 'support_agent'
    WHERE role::text IN ('agent', 'support');

    UPDATE users
    SET role = 'admin'
    WHERE role::text = 'supervisor';
  END IF;
END $$;

ALTER TABLE profiles ALTER COLUMN role SET DEFAULT 'support_agent';
