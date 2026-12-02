-- Restricted application role for the API/MCP server.
-- This role is NOT superuser and does NOT bypass RLS.
-- The API connects as this role, never as the owner.

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'brandiv_api') THEN
    CREATE ROLE brandiv_api LOGIN PASSWORD 'brandiv_api';
  END IF;
END $$;

-- Grant connect + usage
GRANT CONNECT ON DATABASE brandiv_seo TO brandiv_api;
GRANT USAGE ON SCHEMA public TO brandiv_api;

-- Table privileges: SELECT, INSERT, UPDATE, DELETE — but NOT TRUNCATE
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO brandiv_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO brandiv_api;

-- Sequences (for bigserial columns like audit_log.id)
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO brandiv_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO brandiv_api;

-- Functions (app_workspace_id, etc.)
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO brandiv_api;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO brandiv_api;

-- Explicitly revoke dangerous privileges
REVOKE TRUNCATE ON ALL TABLES IN SCHEMA public FROM brandiv_api;
REVOKE CREATE ON SCHEMA public FROM brandiv_api;

-- Audit log: only SELECT + INSERT (no UPDATE/DELETE)
REVOKE UPDATE, DELETE ON audit_log FROM brandiv_api;
