import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth/context";
import { ROLE_LABEL } from "../api/types";

// More links are added here as we build more pages.
const NAV = [{ to: "/", label: "Dashboard", end: true }];

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <span className="brand">BuildTrack</span>
          <nav className="nav" aria-label="Main">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="user-box">
            <span className="user-name">{user?.name}</span>
            {user && <span className="role-badge">{ROLE_LABEL[user.role]}</span>}
            <button type="button" className="btn btn-ghost" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </div>
  );
}