import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, ApiError } from "../api/client";
import type { Project } from "../api/types";
import { ProjectContext, type ProjectState } from "./context";

const KEY = "buildtrack_project";

function readStored(): number | null {
  try {
    const raw = localStorage.getItem(KEY);
    const n = raw === null ? NaN : Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

function store(id: number): void {
  try {
    localStorage.setItem(KEY, String(id));
  } catch {
    // Storage can be blocked; the choice then lasts only for this tab.
  }
}

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [chosenId, setChosenId] = useState<number | null>(readStored);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api<Project[]>("/projects")
      .then((list) => {
        if (!cancelled) {
          setProjects(list);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : "Could not load projects.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  // The saved choice wins if the user still has that project; otherwise the
  // first active project (or the first one) is used.
  const selected = useMemo<Project | null>(() => {
    if (!projects || projects.length === 0) return null;
    return (
      projects.find((p) => p.id === chosenId) ??
      projects.find((p) => p.status === "ACTIVE") ??
      projects[0] ??
      null
    );
  }, [projects, chosenId]);

  const select = useCallback((id: number) => {
    setChosenId(id);
    store(id);
  }, []);

  const reload = useCallback(() => setReloadCount((c) => c + 1), []);

  const value = useMemo<ProjectState>(
    () => ({ projects, error, selected, select, reload }),
    [projects, error, selected, select, reload]
  );

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>;
}