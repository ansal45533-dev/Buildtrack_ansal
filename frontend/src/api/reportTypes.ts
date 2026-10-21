export interface AnalyticsItem {
  material_id: number;
  name: string;
  unit: string;
  consumption_qty: number;
  waste_qty: number;
  waste_pct: number | null;
  consumption_rate_per_day: number | null;
}

export interface AnalyticsResponse {
  project_id: number;
  range: { from: string | null; to: string | null; days: number | null };
  summary: { materials_with_usage: number; materials_with_waste: number };
  notes: string[];
  items: AnalyticsItem[];
}

export interface BackupResult {
  filename: string;
  size_bytes: number;
  created_at: string;
  integrity_check: string;
}

export interface HealthResponse {
  status: string;
  service: string;
}