-- Brandiv SEO Engine — core schema.
-- Every tenant table carries workspace_id and is protected by row-level security.
-- See rules/10-data-model-and-states.md.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Tenancy + identity
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS workspaces (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  email         text NOT NULL UNIQUE,
  name          text NOT NULL DEFAULT '',
  password_hash text NOT NULL,
  role          text NOT NULL DEFAULT 'editor'
                  CHECK (role IN ('owner','admin','editor','viewer')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clients (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name          text NOT NULL,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sites (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  client_id         uuid NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  domain            text NOT NULL,
  connector_kind    text NOT NULL DEFAULT 'wordpress'
                      CHECK (connector_kind IN
                        ('wordpress','shopify','wix','webflow','git','webhook','readonly')),
  -- encrypted connector secret (WP app password / token); never logged
  secret_enc        bytea,
  preset            text,
  ymyl              boolean NOT NULL DEFAULT false,
  rule_set_version  text NOT NULL DEFAULT 'latest',
  voice_profile_id  uuid,
  cadence_cap       integer,
  autonomy_state    text NOT NULL DEFAULT 'manual'
                      CHECK (autonomy_state IN ('manual','assisted','scheduled')),
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- drives row-level security at the site level
CREATE TABLE IF NOT EXISTS user_site_access (
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id       uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  site_id       uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  role          text NOT NULL DEFAULT 'editor'
                  CHECK (role IN ('owner','admin','editor','viewer')),
  can_publish   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, site_id)
);

-- ---------------------------------------------------------------------------
-- Work: tasks, pages, gate runs
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS tasks (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  site_id              uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  type                 text NOT NULL DEFAULT 'article',
  keyword              text,
  profile              text,
  rules_version        text NOT NULL DEFAULT 'latest',
  acceptance_criteria  text,
  assignee             uuid REFERENCES users(id),
  draft_id             uuid,
  state                text NOT NULL DEFAULT 'open'
                         CHECK (state IN ('open','in_progress','blocked','in_review','done')),
  created_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pages (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  site_id       uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  task_id       uuid REFERENCES tasks(id) ON DELETE SET NULL,
  type          text NOT NULL DEFAULT 'article',
  mode          text,
  tier          text,
  state         text NOT NULL DEFAULT 'planned',
  title         text,
  slug          text,
  body          text,
  scheduled_at  timestamptz,
  published_url text,
  remote_id     text,
  author_id     uuid REFERENCES users(id),
  reviewer_id   uuid REFERENCES users(id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gate_runs (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  page_id           uuid NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  rule_set_version  text NOT NULL,
  layer_results     jsonb NOT NULL DEFAULT '[]'::jsonb,
  audit_result_line text,
  not_verifiable    jsonb NOT NULL DEFAULT '[]'::jsonb,
  outcome           text NOT NULL CHECK (outcome IN ('PASS','FIX','CONDITIONAL')),
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS keyword_map (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  site_id       uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  keyword       text NOT NULL,
  cluster_id    uuid,
  owner_url     text,
  page_type     text,
  intent        text,
  priority_v    integer, priority_w integer, priority_c integer, priority_e integer,
  status        text NOT NULL DEFAULT 'planned',
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (site_id, keyword)
);

-- ---------------------------------------------------------------------------
-- Append-only audit log (excluded from RLS deletes)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_log (
  id            bigserial PRIMARY KEY,
  workspace_id  uuid NOT NULL,
  actor         uuid,
  action        text NOT NULL,
  object        text,
  rule_version  text,
  at            timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
-- The API/MCP runs each request inside a transaction that first executes:
--   SET LOCAL app.workspace_id = '<uuid>';
--   SET LOCAL app.user_id      = '<uuid>';
-- Policies below scope every read/write to that workspace. Site-level access
-- (user_site_access) is enforced in the application layer on top of this.

CREATE OR REPLACE FUNCTION app_workspace_id() RETURNS uuid AS $$
  SELECT nullif(current_setting('app.workspace_id', true), '')::uuid;
$$ LANGUAGE sql STABLE;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'clients','sites','user_site_access','tasks','pages',
    'gate_runs','keyword_map'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON %I
        USING (workspace_id = app_workspace_id())
        WITH CHECK (workspace_id = app_workspace_id());
    $f$, t);
  END LOOP;
END $$;

-- audit_log: readable within the workspace, insert-only, never updated/deleted.
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_read   ON audit_log FOR SELECT USING (workspace_id = app_workspace_id());
CREATE POLICY audit_insert ON audit_log FOR INSERT WITH CHECK (workspace_id = app_workspace_id());
