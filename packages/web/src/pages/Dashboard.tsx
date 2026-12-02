import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface Site {
  id: string;
  domain: string;
  connector_kind: string;
  ymyl: boolean;
  rule_set_version: string;
  autonomy_state: string;
  client_name: string;
  created_at: string;
}

export default function Dashboard() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Site[]>("/sites")
      .then(setSites)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading sites...</p>;
  if (error) return <p style={{ color: "#c00" }}>{error}</p>;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
        <h2 style={{ margin: 0 }}>Sites</h2>
        <span style={{ color: "#666", fontSize: 14 }}>{sites.length} site{sites.length !== 1 ? "s" : ""}</span>
      </div>

      {sites.length === 0 ? (
        <p style={{ color: "#666" }}>No sites yet. Create a client and add a site to get started.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {sites.map((site) => (
            <Link
              key={site.id}
              to={`/sites/${site.id}`}
              style={{ textDecoration: "none", color: "inherit" }}
            >
              <div style={cardStyle}>
                <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 4 }}>{site.domain}</div>
                <div style={{ fontSize: 13, color: "#666", marginBottom: 8 }}>{site.client_name}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <Tag>{site.connector_kind}</Tag>
                  <Tag>rules {site.rule_set_version}</Tag>
                  {site.ymyl && <Tag color="#c00">YMYL</Tag>}
                  <Tag color="#555">{site.autonomy_state}</Tag>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Tag({ children, color = "#0066cc" }: { children: React.ReactNode; color?: string }) {
  return (
    <span style={{
      display: "inline-block",
      fontSize: 11,
      fontWeight: 500,
      padding: "2px 8px",
      borderRadius: 12,
      border: `1px solid ${color}33`,
      color,
      background: `${color}0a`,
    }}>
      {children}
    </span>
  );
}

const cardStyle: React.CSSProperties = {
  padding: 16,
  border: "1px solid #e0e0e0",
  borderRadius: 8,
  transition: "box-shadow 0.15s",
  cursor: "pointer",
};
