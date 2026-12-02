-- Site-level RLS: enforce user_site_access so a user in workspace W
-- cannot read/write sites they have no access row for.
-- This is defense-in-depth on top of the workspace-level tenant_isolation policy.

CREATE OR REPLACE FUNCTION app_user_id() RETURNS uuid AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid;
$$ LANGUAGE sql STABLE;

-- Sites: user must have an access row (or be workspace owner/admin via users table)
CREATE POLICY site_access ON sites
  USING (
    EXISTS (
      SELECT 1 FROM user_site_access usa
      WHERE usa.site_id = sites.id
        AND usa.user_id = app_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = app_user_id()
        AND u.workspace_id = sites.workspace_id
        AND u.role IN ('owner', 'admin')
    )
  );

-- Pages: user must have access to the page's site
CREATE POLICY page_site_access ON pages
  USING (
    EXISTS (
      SELECT 1 FROM user_site_access usa
      WHERE usa.site_id = pages.site_id
        AND usa.user_id = app_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = app_user_id()
        AND u.workspace_id = pages.workspace_id
        AND u.role IN ('owner', 'admin')
    )
  );

-- Tasks: user must have access to the task's site
CREATE POLICY task_site_access ON tasks
  USING (
    EXISTS (
      SELECT 1 FROM user_site_access usa
      WHERE usa.site_id = tasks.site_id
        AND usa.user_id = app_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = app_user_id()
        AND u.workspace_id = tasks.workspace_id
        AND u.role IN ('owner', 'admin')
    )
  );

-- Gate runs: user must have access to the gate run's page's site
CREATE POLICY gate_run_site_access ON gate_runs
  USING (
    EXISTS (
      SELECT 1 FROM pages p
      JOIN user_site_access usa ON usa.site_id = p.site_id
      WHERE p.id = gate_runs.page_id
        AND usa.user_id = app_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = app_user_id()
        AND u.workspace_id = gate_runs.workspace_id
        AND u.role IN ('owner', 'admin')
    )
  );

-- Keyword map: user must have access to the keyword's site
CREATE POLICY keyword_map_site_access ON keyword_map
  USING (
    EXISTS (
      SELECT 1 FROM user_site_access usa
      WHERE usa.site_id = keyword_map.site_id
        AND usa.user_id = app_user_id()
    )
    OR EXISTS (
      SELECT 1 FROM users u
      WHERE u.id = app_user_id()
        AND u.workspace_id = keyword_map.workspace_id
        AND u.role IN ('owner', 'admin')
    )
  );
