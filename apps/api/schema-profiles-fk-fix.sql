-- Fix profiles.id foreign key for JWT auth (schema-auth.sql users table).
-- Run once in Supabase SQL Editor after schema.sql + schema-auth.sql + schema-multitenant.sql.
--
-- Without this, profile/company_member rows cannot be created for dashboard users
-- and API requests fail with "Company context required".

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_id_fkey;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id) REFERENCES users (id) ON DELETE CASCADE;
