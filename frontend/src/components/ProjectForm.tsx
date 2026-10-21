import { useState, type FormEvent } from "react";
import { api, ApiError } from "../api/client";
import type { Project } from "../api/types";

interface Props {
  project: Project | null; // null means "create a new project"
  onSaved: (project: Project) => void;
  onCancel: () => void;
}

export function ProjectForm({ project, onSaved, onCancel }: Props) {
  const [name, setName] = useState(project?.name ?? "");
  const [location, setLocation] = useState(project?.location ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setServerError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Enter a project name.");
      return;
    }
    setNameError(null);

    const loc = location.trim();
    setBusy(true);
    try {
      const saved = project
        ? await api<Project>(`/projects/${project.id}`, {
            method: "PUT",
            body: { name: trimmed, location: loc },
          })
        : await api<Project>("/projects", {
            method: "POST",
            body: { name: trimmed, ...(loc ? { location: loc } : {}) },
          });
      onSaved(saved);
    } catch (err) {
      setServerError(err instanceof ApiError ? err.message : "Could not save the project.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor="pr-name">Project name</label>
        <input
          id="pr-name"
          className="input"
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        {nameError && <span className="field-error">{nameError}</span>}
      </div>
      <div className="field">
        <label htmlFor="pr-loc">Location (optional)</label>
        <input
          id="pr-loc"
          className="input"
          maxLength={200}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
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
          {busy ? "Saving..." : project ? "Save changes" : "Create project"}
        </button>
      </div>
    </form>
  );
}