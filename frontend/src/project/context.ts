import { createContext, useContext } from "react";
import type { Project } from "../api/types";

export interface ProjectState {
  projects: Project[] | null;
  error: string | null;
  selected: Project | null;
  select: (id: number) => void;
  reload: () => void;
}

export const ProjectContext = createContext<ProjectState | null>(null);

export function useProject(): ProjectState {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error("useProject must be used inside ProjectProvider");
  return ctx;
}