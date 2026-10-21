import { useState, type FormEvent } from "react";
import { api } from "../api/client";
import type { StockItem } from "../api/inventoryTypes";
import { MOVEMENT_LABEL, MOVEMENT_SIGN, type MovementType } from "../api/types";
import { todayLocal } from "../lib/dates";
import { movementError } from "../lib/errors";
import { formatQty } from "../lib/format";

const TYPES = Object.keys(MOVEMENT_LABEL) as MovementType[];
const QTY_PATTERN = /^\d+(\.\d{1,3})?$/;

interface Props {
  materialId: number;
  unit: string;
  currentStock: number;
  onSaved: (stock: StockItem) => void;
}

export function MovementForm({ materialId, unit, currentStock, onSaved }: Props) {
  const [type, setType] = useState<MovementType>("RECEIPT");
  const [quantity, setQuantity] = useState("");
  const [date, setDate] = useState(todayLocal);
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ quantity?: string; date?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sign = MOVEMENT_SIGN[type];

  // Only a convenience preview. The server decides whether the entry is allowed.
  const parsed = QTY_PATTERN.test(quantity.trim()) ? Number(quantity.trim()) : null;
  const after = parsed === null ? null : Math.round((currentStock + sign * parsed) * 1000) / 1000;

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

    const body = {
      type,
      quantity: Number(q),
      date,
      ...(reference.trim() ? { reference: reference.trim() } : {}),
      ...(note.trim() ? { note: note.trim() } : {}),
    };

    setBusy(true);
    try {
      const res = await api<{ stock: StockItem }>(`/materials/${materialId}/movements`, {
        method: "POST",
        body,
      });
      setQuantity("");
      setReference("");
      setNote("");
      onSaved(res.stock);
    } catch (err) {
      setServerError(movementError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="mv-type">Type</label>
          <select
            id="mv-type"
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
          <span className="hint">{sign === 1 ? "Adds to stock" : "Subtracts from stock"}</span>
        </div>

        <div className="field">
          <label htmlFor="mv-qty">Quantity</label>
          <div className="qty-wrap">
            <input
              id="mv-qty"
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
          <label htmlFor="mv-date">Date</label>
          <input
            id="mv-date"
            className="input"
            type="date"
            max={todayLocal()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {errors.date && <span className="field-error">{errors.date}</span>}
        </div>

        <div className="field">
          <label htmlFor="mv-ref">Reference (optional)</label>
          <input
            id="mv-ref"
            className="input"
            maxLength={100}
            placeholder="Challan or bill number"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="mv-note">Note (optional)</label>
        <input
          id="mv-note"
          className="input"
          maxLength={200}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {after !== null && (
        <p className={after < 0 ? "preview preview-bad" : "preview"}>
          {after < 0
            ? `This would make the stock negative (${formatQty(after)} ${unit}), so the server will reject it.`
            : `Stock after this entry: ${formatQty(after)} ${unit}`}
        </p>
      )}

      {serverError && (
        <div className="alert alert-error" role="alert">
          {serverError}
        </div>
      )}

      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? "Saving..." : "Record movement"}
      </button>
    </form>
  );
}