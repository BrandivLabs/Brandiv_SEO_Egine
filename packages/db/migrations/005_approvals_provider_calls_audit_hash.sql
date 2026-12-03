-- 005: approvals table, provider_calls table, and hash chain on audit_log.

-- ---------------------------------------------------------------------------
-- Approvals — human review decisions on pages
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS approvals (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  page_id       uuid NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  reviewer_id   uuid NOT NULL REFERENCES users(id),
  decision      text NOT NULL CHECK (decision IN ('approved', 'rejected', 'needs_changes')),
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON approvals
  USING (workspace_id = app_workspace_id())
  WITH CHECK (workspace_id = app_workspace_id());

-- ---------------------------------------------------------------------------
-- Provider calls — log every external API call (WP, GSC, LLM judgment)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS provider_calls (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  provider        text NOT NULL,          -- 'wordpress', 'gsc', 'anthropic', etc.
  method          text NOT NULL,          -- 'POST /wp-json/wp/v2/posts', 'messages.create', etc.
  site_id         uuid REFERENCES sites(id),
  page_id         uuid REFERENCES pages(id),
  status_code     integer,
  duration_ms     integer,
  error           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE provider_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE provider_calls FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON provider_calls
  USING (workspace_id = app_workspace_id())
  WITH CHECK (workspace_id = app_workspace_id());

-- ---------------------------------------------------------------------------
-- Audit log hash chain — prev_hash links each row to its predecessor
-- ---------------------------------------------------------------------------

ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS prev_hash text;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS row_hash  text;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS detail    jsonb;
