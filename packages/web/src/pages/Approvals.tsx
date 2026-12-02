import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

interface PendingPage {
  id: string;
  title: string;
  slug: string;
  state: string;
  site_domain: string;
  site_id: string;
  created_at: string;
  outcome: string | null;
}

export default function Approvals() {
  const [pages, setPages] = useState<PendingPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api<PendingPage[]>("/pages/pending")
      .then(setPages)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function handleApprove(pageId: string) {
    try {
      await api(`/pages/${pageId}/approve`, { method: "POST" });
      setPages((prev) => prev.filter((p) => p.id !== pageId));
    } catch (e: any) {
      setError(e.message);
    }
  }

  async function handleReject(pageId: string) {
    try {
      await api(`/pages/${pageId}/reject`, { method: "POST" });
      setPages((prev) => prev.filter((p) => p.id !== pageId));
    } catch (e: any) {
      setError(e.message);
    }
  }

  if (loading) return <p>Loading...</p>;
  if (error) return <p style={{ color: "#c00" }}>{error}</p>;

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Approval queue</h2>

      {pages.length === 0 ? (
        <p style={{ color: "#666" }}>No articles awaiting approval.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {pages.map((page) => (
            <div key={page.id} style={cardStyle}>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>{page.title}</div>
                <div style={{ fontSize: 13, color: "#666" }}>
                  <Link to={`/sites/${page.site_id}`} style={{ color: "#0066cc" }}>
                    {page.site_domain}
                  </Link>
                  {" / "}
                  <span style={{ fontFamily: "monospace" }}>{page.slug}</span>
                </div>
                {page.outcome && (
                  <div style={{ fontSize: 12, marginTop: 4 }}>
                    Gate: <strong>{page.outcome}</strong>
                  </div>
                )}
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={() => handleApprove(page.id)} style={approveBtn}>
                  Approve
                </button>
                <button onClick={() => handleReject(page.id)} style={rejectBtn}>
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const cardStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  padding: 16,
  border: "1px solid #e0e0e0",
  borderRadius: 8,
  gap: 16,
};

const approveBtn: React.CSSProperties = {
  padding: "6px 16px",
  fontSize: 13,
  fontWeight: 600,
  background: "#4caf50",
  color: "#fff",
  border: "none",
  borderRadius: 4,
  cursor: "pointer",
};

const rejectBtn: React.CSSProperties = {
  padding: "6px 16px",
  fontSize: 13,
  fontWeight: 600,
  background: "#fff",
  color: "#c00",
  border: "1px solid #c00",
  borderRadius: 4,
  cursor: "pointer",
};
