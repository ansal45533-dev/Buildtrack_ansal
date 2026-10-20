export type Role = "SITE_USER" | "SUPERVISOR" | "ADMIN";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

export type ProjectStatus = "ACTIVE" | "ARCHIVED";

export interface Project {
  id: number;
  name: string;
  location: string | null;
  status: ProjectStatus;
}

export const ROLE_LABEL: Record<Role, string> = {
  SITE_USER: "Site User",
  SUPERVISOR: "Supervisor",
  ADMIN: "Administrator",
};