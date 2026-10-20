import { useEffect, useState } from "react";
import { api, ApiError } from "../api/client";
import type { Project } from "../api/types";
import { useAuth } from "../auth/context";

export function DashboardPage() {
  const { user } = useAuth();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Project[]>("/projects")
      .then((list) => {
        if (!cancelled) setProjects(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load projects.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section>
      <div className="page-header">
        <h1>Welcome, {user?.name}</h1>
      </div>

      <div className="card">
        <h2>Your projects</h2>
        {error && <div className="alert alert-error">{error}</div>}
        {!error && projects === null && <p className="muted">Loading...</p>}
        {projects && projects.length === 0 && <p className="muted">No projects yet.</p>}
        {projects && projects.length > 0 && (
          <ul className="plain-list">
            {projects.map((p) => (
              <li key={p.id}>
                <strong>{p.name}</strong>{" "}
                <span className={p.status === "ACTIVE" ? "badge badge-ok" : "badge badge-muted"}>
                  {p.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}