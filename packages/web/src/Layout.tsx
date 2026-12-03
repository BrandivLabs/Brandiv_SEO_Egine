import { Outlet, NavLink, Navigate } from "react-router-dom";
import { useAuth } from "./auth";

export default function Layout() {
  const { isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) return <Navigate to="/login" replace />;

  return (
    <div style={{ display: "flex", minHeight: "100vh", fontFamily: "system-ui" }}>
      {/* Sidebar */}
      <nav style={sidebarStyle}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 32, letterSpacing: -0.5 }}>
          Brandiv SEO
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: 1 }}>
          <SidebarLink to="/">Sites</SidebarLink>
          <SidebarLink to="/approvals">Approvals</SidebarLink>
          <SidebarLink to="/activity">Activity</SidebarLink>
        </div>

        <button onClick={logout} style={logoutStyle}>Sign out</button>
      </nav>

      {/* Main content */}
      <main style={{ flex: 1, padding: "32px 40px", maxWidth: 960 }}>
        <Outlet />
      </main>
    </div>
  );
}

function SidebarLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      end
      style={({ isActive }) => ({
        display: "block",
        padding: "8px 12px",
        borderRadius: 6,
        fontSize: 14,
        textDecoration: "none",
        color: isActive ? "#111" : "#555",
        background: isActive ? "#f0f0f0" : "transparent",
        fontWeight: isActive ? 600 : 400,
      })}
    >
      {children}
    </NavLink>
  );
}

const sidebarStyle: React.CSSProperties = {
  width: 200,
  padding: "24px 16px",
  borderRight: "1px solid #e0e0e0",
  display: "flex",
  flexDirection: "column",
  background: "#fafafa",
};

const logoutStyle: React.CSSProperties = {
  background: "none",
  border: "none",
  fontSize: 13,
  color: "#888",
  cursor: "pointer",
  padding: "8px 12px",
  textAlign: "left",
};
