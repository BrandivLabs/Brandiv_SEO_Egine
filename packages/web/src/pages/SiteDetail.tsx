import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { api } from "../api";

interface SiteData {
  id: string;
  domain: string;
  connector_kind: string;
  preset: string | null;
  ymyl: boolean;
  rule_set_id: string | null;
  rule_set_version: string;
  cadence_cap: number | null;
  autonomy_state: string;
  client_name: string;
  created_at: string;
}

interface PageRow {
  id: string;
  title: string;
  slug: string;
  state: string;
  created_at: string;
}

export default function SiteDetail() {
  const { id } = useParams<{ id: string }>();
  const [site, setSite] = useState<SiteData | null>(null);
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      api<SiteData>(`/sites/${id}`),
      api<PageRow[]>(`/sites/${id}/pages`).catch(() => []),
    ])
      .then(([s, p]) => {
        setSite(s);
        setPages(p);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <p>Loading...</p>;
  if (error) return <p style={{ color: "#c00" }}>{error}</p>;
  if (!site) return <p>Site not found</p>;

  return (
    <div>
      <Link to="/" style={{ fontSize: 14, color: "#0066cc" }}>&larr; All sites</Link>

      <h2 style={{ marginTop: 12, marginBottom: 4 }}>{site.domain}</h2>
      <p style={{ color: "#666", marginTop: 0 }}>{site.client_name}</p>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 32 }}>
        <InfoCard label="Connector" value={site.connector_kind} />
        <InfoCard label="Rules version" value={site.rule_set_version} />
        <InfoCard label="Autonomy" value={site.autonomy_state} />
        <InfoCard label="YMYL" value={site.ymyl ? "Yes" : "No"} />
        {site.cadence_cap && <InfoCard label="Cadence cap" value={`${site.cadence_cap} articles/month`} />}
        {site.preset && <InfoCard label="Preset" value={site.preset} />}
      </div>

      <h3>Drafts & articles</h3>
      {pages.length === 0 ? (
        <p style={{ color: "#666", fontSize: 14 }}>No drafts yet. Use Claude with the MCP server to create one.</p>
      ) : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ borderBottom: "2px solid #e0e0e0", textAlign: "left" }}>
              <th style={{ padding: "8px 12px" }}>Title</th>
              <th style={{ padding: "8px 12px" }}>Slug</th>
              <th style={{ padding: "8px 12px" }}>State</th>
              <th style={{ padding: "8px 12px" }}>Created</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.id} style={{ borderBottom: "1px solid #eee" }}>
                <td style={{ padding: "8px 12px" }}>{p.title}</td>
                <td style={{ padding: "8px 12px", fontFamily: "monospace", fontSize: 13 }}>{p.slug}</td>
                <td style={{ padding: "8px 12px" }}>
                  <StateBadge state={p.state} />
                </td>
                <td style={{ padding: "8px 12px", color: "#666" }}>
                  {new Date(p.created_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function InfoCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ padding: 12, border: "1px solid #e0e0e0", borderRadius: 6 }}>
      <div style={{ fontSize: 12, color: "#888", marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 15, fontWeight: 500 }}>{value}</div>
    </div>
  );
}

const STATE_COLORS: Record<string, string> = {
  drafted: "#2196f3",
  gate_fix: "#ff9800",
  blocked: "#c00",
  awaiting_approval: "#9c27b0",
  scheduled: "#00897b",
  published: "#4caf50",
  monitoring: "#666",
};

function StateBadge({ state }: { state: string }) {
  const color = STATE_COLORS[state] ?? "#888";
  return (
    <span style={{
      display: "inline-block",
      fontSize: 12,
      fontWeight: 500,
      padding: "2px 8px",
      borderRadius: 12,
      background: `${color}15`,
      color,
    }}>
      {state.replace(/_/g, " ")}
    </span>
  );
}
