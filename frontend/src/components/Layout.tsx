import { NavLink, Outlet } from "react-router";
import { useAuth } from "../auth/context";
import { ROLE_LABEL, type Role } from "../api/types";
import { ProjectProvider } from "../project/ProjectProvider";
import { ProjectBar } from "./ProjectBar";
import "../extra.css";

interface NavItem {
  to: string;
  label: string;
  end: boolean;
  roles?: Role[];
}

const MANAGERS: Role[] = ["SUPERVISOR", "ADMIN"];

const NAV: NavItem[] = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/materials", label: "Materials", end: false },
  { to: "/projects", label: "Projects", end: false, roles: MANAGERS },
  { to: "/suppliers", label: "Suppliers", end: false, roles: MANAGERS },
  { to: "/reports", label: "Reports", end: false, roles: MANAGERS },
  { to: "/users", label: "Users", end: false, roles: ["ADMIN"] },
  { to: "/admin", label: "Admin", end: false, roles: ["ADMIN"] },
];

export function Layout() {
  const { user, logout } = useAuth();
  const items = NAV.filter((i) => !i.roles || (user !== null && i.roles.includes(user.role)));

  return (
    <ProjectProvider>
      <div className="shell">
        <header className="topbar">
          <div className="topbar-inner">
            <span className="brand">BuildTrack</span>
            <nav className="nav" aria-label="Main">
              {items.map((item) => (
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
        <ProjectBar />
        <main className="content">
          <Outlet />
        </main>
      </div>
    </ProjectProvider>
  );
}