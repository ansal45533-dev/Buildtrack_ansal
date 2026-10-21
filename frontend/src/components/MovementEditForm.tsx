import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { StockItem } from "../api/inventoryTypes";
import type { MovementItem } from "../api/movementTypes";
import { MOVEMENT_LABEL, type MovementType } from "../api/types";
import { isoDay, todayLocal } from "../lib/dates";
import { movementError } from "../lib/errors";

const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];
const QTY_PATTERN = /^\d+(\.\d{1,3})?$/;

interface Props {
  movement: MovementItem;
  unit: string;
  onSaved: (stock: StockItem) => void;
  onCancel: () => void;
}

export function MovementEditForm({ movement, unit, onSaved, onCancel }: Props) {
  const [type, setType] = useState<MovementType>(movement.type);
  const [quantity, setQuantity] = useState(String(movement.quantity));
  const [date, setDate] = useState(isoDay(movement.date));
  const [reference, setReference] = useState(movement.reference ?? "");
  const [note, setNote] = useState(movement.note ?? "");
  const [errors, setErrors] = useState<{ quantity?: string; date?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const next: { quantity?: string; date?: string } = {};
    const q = quantity.trim();
    if (!QTY_PATTERN.test(q)) {
      next.quantity = "Enter a number greater than 0 with up to 3 decimals.";
    } else if (Number(q) < 0.001) {
      next.quantity = "The quantity must be at least 0.001.";
    } else if (Number(q) > 1_000_000) {
      next.quantity = "The quantity is too large.";
    }
    if (!date) next.date = "Pick a date.";
    else if (date > todayLocal()) next.date = "The date cannot be in the future.";

    setErrors(next);
    if (next.quantity || next.date) return;

    // Send only what actually changed, so untouched fields stay exactly as stored.
    const body: Record<string, unknown> = {};
    if (type !== movement.type) body["type"] = type;
    if (Number(q) !== movement.quantity) body["quantity"] = Number(q);
    if (date !== isoDay(movement.date)) body["date"] = date;
    const ref = reference.trim() === "" ? null : reference.trim();
    if (ref !== movement.reference) body["reference"] = ref;
    const nt = note.trim() === "" ? null : note.trim();
    if (nt !== movement.note) body["note"] = nt;

    if (Object.keys(body).length === 0) {
      setServerError("Nothing was changed.");
      return;
    }

    setBusy(true);
    try {
      const res = await api<{ stock: StockItem }>(`/movements/${movement.id}`, {
        method: "PUT",
        body,
      });
      onSaved(res.stock);
    } catch (err) {
      setServerError(movementError(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <p className="hint">
        The whole history is checked again after every correction. A change that would make the stock
        negative on any day is rejected.
      </p>

      <div className="field">
        <label htmlFor="ed-type">Type</label>
        <select
          id="ed-type"
          className="input"
          value={type}
          onChange={(e) => setType(e.target.value as MovementType)}
        >
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {MOVEMENT_LABEL[t]}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="ed-qty">Quantity</label>
        <div className="qty-wrap">
          <input
            id="ed-qty"
            className="input"
            inputMode="decimal"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
          <span className="unit-suffix">{unit}</span>
        </div>
        {errors.quantity && <span className="field-error">{errors.quantity}</span>}
      </div>

      <div className="field">
        <label htmlFor="ed-date">Date</label>
        <input
          id="ed-date"
          className="input"
          type="date"
          max={todayLocal()}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        {errors.date && <span className="field-error">{errors.date}</span>}
      </div>

      <div className="field">
        <label htmlFor="ed-ref">Reference</label>
        <input
          id="ed-ref"
          className="input"
          maxLength={100}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="ed-note">Note</label>
        <input
          id="ed-note"
          className="input"
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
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
          {busy ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}