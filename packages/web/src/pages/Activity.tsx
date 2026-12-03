import { useEffect, useState } from "react";
import { api } from "../api";

interface ActivityEntry {
  id: number;
  action: string;
  object: string | null;
  rule_version: string | null;
  detail: Record<string, unknown> | null;
  at: string;
  actor_name: string | null;
  actor_email: string | null;
}

export default function Activity() {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<ActivityEntry[]>("/activity?limit=100")
      .then(setEntries)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p style={{ color: "#888" }}>Loading activity...</p>;

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 600, marginBottom: 24 }}>Activity Feed</h1>

      {entries.length === 0 ? (
        <p style={{ color: "#888" }}>No activity yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
          {entries.map((e) => (
            <div
              key={e.id}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 12,
                padding: "12px 0",
                borderBottom: "1px solid #f0f0f0",
              }}
            >
              <div
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: actionColor(e.action),
                  marginTop: 6,
                  flexShrink: 0,
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14 }}>
                  <strong>{e.actor_name || e.actor_email || "System"}</strong>{" "}
                  <span style={{ color: "#555" }}>{formatAction(e.action)}</span>
                  {e.object && (
                    <span style={{ color: "#888", fontSize: 12, marginLeft: 4 }}>
                      ({e.object.slice(0, 8)}...)
                    </span>
                  )}
                </div>
                {e.rule_version && (
                  <div style={{ fontSize: 12, color: "#888", marginTop: 2 }}>
                    Rules: {e.rule_version}
                  </div>
                )}
                <div style={{ fontSize: 12, color: "#aaa", marginTop: 2 }}>
                  {new Date(e.at).toLocaleString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function actionColor(action: string): string {
  if (action.includes("publish")) return "#22c55e";
  if (action.includes("approve")) return "#3b82f6";
  if (action.includes("reject") || action.includes("failed")) return "#ef4444";
  if (action.includes("check") || action.includes("verify")) return "#f59e0b";
  return "#94a3b8";
}

function formatAction(action: string): string {
  return action.replace(/_/g, " ");
}
