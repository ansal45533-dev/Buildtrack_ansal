import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import { UNITS, type Material, type Supplier } from "../api/inventoryTypes";

interface Props {
  projectId: number;
  suppliers: Supplier[];
  material: Material | null; // null means "add a new material"
  onSaved: (material: Material) => void;
  onCancel: () => void;
}

function friendly(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.code === "DUPLICATE_MATERIAL") return "A material with this name already exists in this project.";
    if (err.code === "UNIT_LOCKED") {
      return "The unit cannot be changed because movements are already recorded for this material.";
    }
    if (err.code === "PROJECT_ARCHIVED") return "This project is archived and read-only.";
    return err.message;
  }
  return "Could not save the material. Please try again.";
}

export function MaterialForm({ projectId, suppliers, material, onSaved, onCancel }: Props) {
  const [name, setName] = useState(material?.name ?? "");
  const [unit, setUnit] = useState<string>(material?.unit ?? "kg");
  const [reorder, setReorder] = useState(material ? String(material.reorderLevel) : "0");
  const [supplierId, setSupplierId] = useState<string>(
    material?.supplierId ? String(material.supplierId) : ""
  );
  const [errors, setErrors] = useState<{ name?: string; reorder?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const next: { name?: string; reorder?: string } = {};
    const trimmed = name.trim();
    if (!trimmed) next.name = "Enter a name.";
    else if (trimmed.length > 100) next.name = "Use at most 100 characters.";

    const level = Number(reorder);
    if (reorder.trim() === "" || !Number.isFinite(level) || level < 0) {
      next.reorder = "Enter a number that is 0 or more.";
    } else if (level > 1_000_000) {
      next.reorder = "The reorder level is too large.";
    }

    setErrors(next);
    if (next.name || next.reorder) return;

    const body = {
      name: trimmed,
      unit,
      reorderLevel: level,
      supplierId: supplierId === "" ? null : Number(supplierId),
    };

    setBusy(true);
    try {
      const saved = material
        ? await api<Material>(`/materials/${material.id}`, { method: "PUT", body })
        : await api<Material>(`/projects/${projectId}/materials`, { method: "POST", body });
      onSaved(saved);
    } catch (err) {
      setServerError(friendly(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="mat-name">Name</label>
        <input
          id="mat-name"
          className="input"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {errors.name && <span className="field-error">{errors.name}</span>}
      </div>

      <div className="field">
        <label htmlFor="mat-unit">Unit</label>
        <select id="mat-unit" className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
        <span className="hint">
          Every quantity of this material is recorded in this one unit. It cannot be changed after
          movements exist.
        </span>
      </div>

      <div className="field">
        <label htmlFor="mat-reorder">Reorder level</label>
        <input
          id="mat-reorder"
          className="input"
          inputMode="decimal"
          value={reorder}
          onChange={(e) => setReorder(e.target.value)}
        />
        {errors.reorder && <span className="field-error">{errors.reorder}</span>}
        <span className="hint">The material is marked LOW when stock is at or below this level.</span>
      </div>

      <div className="field">
        <label htmlFor="mat-supplier">Supplier (optional)</label>
        <select
          id="mat-supplier"
          className="input"
          value={supplierId}
          onChange={(e) => setSupplierId(e.target.value)}
        >
          <option value="">No supplier</option>
          {suppliers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Saving..." : material ? "Save changes" : "Add material"}
        </button>
      </div>
    </form>
  );
}