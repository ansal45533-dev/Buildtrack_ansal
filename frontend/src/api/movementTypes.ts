import type { MovementType, ProjectStatus } from "./types";
import type { StockItem } from "./inventoryTypes";

export interface MaterialDetailResponse {
  material: {
    id: number;
    projectId: number;
    name: string;
    unit: string;
    reorderLevel: number;
    supplierId: number | null;
    supplier: { id: number; name: string } | null;
  };
  project: { id: number; name: string; status: ProjectStatus };
  stock: StockItem;
}

export interface MovementItem {
  id: number;
  materialId: number;
  type: MovementType;
  quantity: number;
  date: string;
  reference: string | null;
  note: string | null;
  createdById: number;
  updatedById: number | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: number; name: string };
  updatedBy: { id: number; name: string } | null;
}

export interface MovementsResponse {
  material: { id: number; name: string; unit: string };
  total: number;
  limit: number;
  offset: number;
  items: MovementItem[];
}