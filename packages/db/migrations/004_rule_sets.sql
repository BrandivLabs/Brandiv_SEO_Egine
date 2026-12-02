-- Versioned rule sets: replaces the free-text 'latest' with a real FK.
-- Every gate run and site config pins to a specific rule_sets row.

CREATE TABLE IF NOT EXISTS rule_sets (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  version      text NOT NULL,
  approved_by  uuid REFERENCES users(id),
  diff         text,
  status       text NOT NULL DEFAULT 'draft'
                 CHECK (status IN ('draft', 'canary', 'active', 'retired')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, version)
);

ALTER TABLE rule_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE rule_sets FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON rule_sets
  USING (workspace_id = app_workspace_id())
  WITH CHECK (workspace_id = app_workspace_id());

-- Add FK columns to sites and gate_runs pointing at rule_sets.
-- Keep the old text columns temporarily for migration, rename them.

ALTER TABLE sites
  ADD COLUMN rule_set_id uuid REFERENCES rule_sets(id);

ALTER TABLE gate_runs
  ADD COLUMN rule_set_id uuid REFERENCES rule_sets(id);

-- Grant to the api role
GRANT SELECT, INSERT, UPDATE, DELETE ON rule_sets TO brandiv_api;
