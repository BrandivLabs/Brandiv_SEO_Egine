-- Dev seed: one workspace, one admin user, one client, one site, one rule set.
-- Password is bcrypt hash of 'password123' — dev only.

INSERT INTO workspaces (id, name)
VALUES ('a0000000-0000-0000-0000-000000000001', 'Brandiv Dev')
ON CONFLICT (id) DO NOTHING;

INSERT INTO users (id, workspace_id, email, name, password_hash, role)
VALUES (
  'b0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'admin@brandiv.local',
  'Dev Admin',
  '$2b$10$XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX',
  'owner'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO clients (id, workspace_id, name, notes)
VALUES (
  'c0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'Demo Client',
  'Sample client for local development'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO rule_sets (id, workspace_id, version, status)
VALUES (
  'e0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  '2026.12.01',
  'active'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO sites (id, workspace_id, client_id, domain, connector_kind, ymyl, rule_set_id, rule_set_version)
VALUES (
  'd0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000001',
  'c0000000-0000-0000-0000-000000000001',
  'demo.example.com',
  'wordpress',
  false,
  'e0000000-0000-0000-0000-000000000001',
  '2026.12.01'
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO user_site_access (workspace_id, user_id, site_id, role, can_publish)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000001',
  'd0000000-0000-0000-0000-000000000001',
  'owner',
  true
)
ON CONFLICT (user_id, site_id) DO NOTHING;
