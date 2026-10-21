import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { Supplier } from "../api/inventoryTypes";

interface Props {
  supplier: Supplier | null; // null means "add a new supplier"
  onSaved: (supplier: Supplier) => void;
  onCancel: () => void;
}

export function SupplierForm({ supplier, onSaved, onCancel }: Props) {
  const [name, setName] = useState(supplier?.name ?? "");
  const [contact, setContact] = useState(supplier?.contact ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter a supplier name.");
      return;
    }
    setNameError(null);

    const c = contact.trim();
    setBusy(true);
    try {
      const saved = supplier
        ? await api<Supplier>(`/suppliers/${supplier.id}`, {
            method: "PUT",
            body: { name: trimmed, contact: c },
          })
        : await api<Supplier>("/suppliers", {
            method: "POST",
            body: { name: trimmed, ...(c ? { contact: c } : {}) },
          });
      onSaved(saved);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Could not save the supplier.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="su-name">Supplier name</label>
        <input
          id="su-name"
          className="input"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {nameError && <span className="field-error">{nameError}</span>}
      </div>
      <div className="field">
        <label htmlFor="su-contact">Contact or reference (optional)</label>
        <input
          id="su-contact"
          className="input"
          maxLength={200}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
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
          {busy ? "Saving..." : supplier ? "Save changes" : "Add supplier"}
        </button>
      </div>
    </form>
  );
}