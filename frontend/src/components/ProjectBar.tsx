import { useProject } from "../project/context";

export function ProjectBar() {
  const { projects, error, selected, select } = useProject();

  if (error) {
    return (
      <div className="projectbar">
        <span className="field-error">{error}</span>
      </div>
    );
  }
  if (projects === null) {
    return <div className="projectbar muted small">Loading projects...</div>;
  }
  if (projects.length === 0) {
    return <div className="projectbar muted">No projects are assigned to you yet.</div>;
  }

  return (
    <div className="projectbar">
      <label htmlFor="project-select" className="projectbar-label">
        Project
      </label>
      <select
        id="project-select"
        className="input select"
        value={selected?.id ?? ""}
        onChange={(e) => select(Number(e.target.value))}
      >
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.status === "ARCHIVED" ? " (archived)" : ""}
          </option>
        ))}
      </select>
      {selected && (
        <span className={selected.status === "ACTIVE" ? "badge badge-ok" : "badge badge-muted"}>
          {selected.status}
        </span>
      )}
      {selected?.location && <span className="muted small">{selected.location}</span>}
    </div>
  );
}