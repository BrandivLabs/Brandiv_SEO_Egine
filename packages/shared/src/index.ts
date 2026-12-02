// Shared types for the Brandiv SEO Engine.
// Mirrors the tables in rules/10-data-model-and-states.md.

export type Role = "owner" | "admin" | "editor" | "viewer";

export type ConnectorKind =
  | "wordpress"
  | "shopify"
  | "wix"
  | "webflow"
  | "git"
  | "webhook"
  | "readonly";

export type AutonomyState = "manual" | "assisted" | "scheduled";

export type PageState =
  | "planned"
  | "awaiting_input"
  | "researched"
  | "drafted"
  | "gate_fix"
  | "awaiting_approval"
  | "scheduled"
  | "published"
  | "monitoring"
  | "refresh"
  | "merged"
  | "retired";

export type TaskState =
  | "open"
  | "in_progress"
  | "blocked"
  | "in_review"
  | "done";

export interface Workspace {
  id: string;
  name: string;
  created_at: string;
}

export interface User {
  id: string;
  workspace_id: string;
  email: string;
  name: string;
  role: Role;
  created_at: string;
}

export interface Client {
  id: string;
  workspace_id: string;
  name: string;
  notes: string | null;
  created_at: string;
}

export interface Site {
  id: string;
  workspace_id: string;
  client_id: string;
  domain: string;
  connector_kind: ConnectorKind;
  preset: string | null;
  ymyl: boolean;
  rule_set_version: string;
  cadence_cap: number | null;
  autonomy_state: AutonomyState;
  created_at: string;
}

export interface UserSiteAccess {
  user_id: string;
  site_id: string;
  role: Role;
  can_publish: boolean;
}

export interface Task {
  id: string;
  workspace_id: string;
  site_id: string;
  type: string;
  keyword: string | null;
  profile: string | null;
  rules_version: string;
  acceptance_criteria: string | null;
  assignee: string | null;
  draft_id: string | null;
  state: TaskState;
  created_at: string;
}

// --- SEO checker contract (deterministic, runs in code — no LLM) ---

export type CheckStatus = "PASS" | "FIX" | "CONDITIONAL";

export interface CheckItem {
  area: string;
  rule: string;
  status: CheckStatus;
  detail: string;
  /** rule id from the markdown library, e.g. "on-page-deterministic" */
  source: string;
}

export interface SeoCheckResult {
  outcome: CheckStatus; // worst status across items; FIX blocks publish
  score: number; // 0-100, informational
  items: CheckItem[];
  rule_set_version: string;
  checked_at: string;
}
