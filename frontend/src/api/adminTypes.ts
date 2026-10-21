import type { ProjectStatus, Role } from "./types";

export interface AdminUser {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  updatedAt: string;
  projects_count: number;
}

export interface MembersResponse {
  project: { id: number; name: string; status: ProjectStatus };
  members: Array<{ user_id: number; name: string; role: Role; is_creator: boolean }>;
  candidates: Array<{ id: number; name: string; role: Role }>;
}