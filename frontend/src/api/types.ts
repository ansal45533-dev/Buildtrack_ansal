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

export type MovementType =
  | "RECEIPT"
  | "USAGE"
  | "RETURN_TO_STORE"
  | "RETURN_TO_SUPPLIER"
  | "DAMAGED";

export const MOVEMENT_LABEL: Record<MovementType, string> = {
  RECEIPT: "Receipt",
  USAGE: "Usage",
  RETURN_TO_STORE: "Return to store",
  RETURN_TO_SUPPLIER: "Return to supplier",
  DAMAGED: "Damaged / discarded",
};

// +1 adds to stock, -1 subtracts (same rule as the backend).
export const MOVEMENT_SIGN: Record<MovementType, 1 | -1> = {
  RECEIPT: 1,
  RETURN_TO_STORE: 1,
  USAGE: -1,
  DAMAGED: -1,
  RETURN_TO_SUPPLIER: -1,
};

export type ReorderStatus = "LOW" | "NORMAL";

export interface DashboardResponse {
  project: Project;
  cards: {
    total_materials: number;
    low_stock_count: number;
    normal_count: number;
    total_movements: number;
  };
  low_stock: Array<{
    material_id: number;
    name: string;
    unit: string;
    current_stock: number;
    reorder_level: number;
    shortfall: number;
  }>;
  recent_movements: Array<{
    id: number;
    type: MovementType;
    quantity: number;
    unit: string;
    date: string;
    material: { id: number; name: string };
    created_by: { id: number; name: string };
    note: string | null;
  }>;
  charts: {
    stock_vs_reorder: Array<{
      name: string;
      unit: string;
      current_stock: number;
      reorder_level: number;
      reorder_status: ReorderStatus;
    }>;
    consumption_vs_waste: null | {
      range: { from: string | null; to: string | null; days: number | null };
      items: Array<{
        name: string;
        unit: string;
        consumption_qty: number;
        waste_qty: number;
        waste_pct: number | null;
      }>;
    };
  };
}