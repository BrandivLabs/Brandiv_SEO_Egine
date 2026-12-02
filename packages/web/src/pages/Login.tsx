import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth";

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [workspace, setWorkspace] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
      } else {
        await register(email, password, name, workspace);
      }
      navigate("/");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ maxWidth: 400, margin: "80px auto", fontFamily: "system-ui" }}>
      <h1 style={{ fontSize: 24, marginBottom: 4 }}>Brandiv SEO Engine</h1>
      <p style={{ color: "#666", marginBottom: 24 }}>
        {mode === "login" ? "Sign in to your workspace" : "Create a new workspace"}
      </p>

      <form onSubmit={handleSubmit}>
        {mode === "register" && (
          <>
            <label style={labelStyle}>Name</label>
            <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} required />

            <label style={labelStyle}>Workspace name</label>
            <input style={inputStyle} value={workspace} onChange={(e) => setWorkspace(e.target.value)} required />
          </>
        )}

        <label style={labelStyle}>Email</label>
        <input style={inputStyle} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />

        <label style={labelStyle}>Password</label>
        <input style={inputStyle} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />

        {error && <p style={{ color: "#c00", fontSize: 14 }}>{error}</p>}

        <button type="submit" disabled={loading} style={buttonStyle}>
          {loading ? "..." : mode === "login" ? "Sign in" : "Create workspace"}
        </button>
      </form>

      <p style={{ marginTop: 16, fontSize: 14, color: "#666" }}>
        {mode === "login" ? (
          <>No account? <button onClick={() => setMode("register")} style={linkStyle}>Create workspace</button></>
        ) : (
          <>Have an account? <button onClick={() => setMode("login")} style={linkStyle}>Sign in</button></>
        )}
      </p>
    </div>
  );
}

const labelStyle: React.CSSProperties = { display: "block", fontSize: 14, fontWeight: 500, marginBottom: 4, marginTop: 12 };
const inputStyle: React.CSSProperties = { display: "block", width: "100%", padding: "8px 10px", fontSize: 14, border: "1px solid #ccc", borderRadius: 4, boxSizing: "border-box" };
const buttonStyle: React.CSSProperties = { marginTop: 20, width: "100%", padding: "10px", fontSize: 15, fontWeight: 600, background: "#111", color: "#fff", border: "none", borderRadius: 4, cursor: "pointer" };
const linkStyle: React.CSSProperties = { background: "none", border: "none", color: "#0066cc", cursor: "pointer", padding: 0, fontSize: 14 };
