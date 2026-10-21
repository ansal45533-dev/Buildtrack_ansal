export const UNITS = ["kg", "bag", "piece", "m", "m2", "L"] as const;

export interface Supplier {
  id: number;
  name: string;
  contact: string | null;
}

export interface Material {
  id: number;
  projectId: number;
  name: string;
  unit: string;
  reorderLevel: number;
  supplierId: number | null;
  supplier: { id: number; name: string } | null;
}

export interface StockItem {
  material_id: number;
  name: string;
  unit: string;
  current_stock: number;
  reorder_level: number;
  reorder_status: "LOW" | "NORMAL";
  last_updated: string;
}

export interface StockResponse {
  project_id: number;
  summary: { total_materials: number; low_stock_count: number };
  items: StockItem[];
}