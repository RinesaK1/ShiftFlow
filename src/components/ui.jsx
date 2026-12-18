import Icon from "./Icon";

// Etiketa e statusit: Pending / Approved / Rejected ...
export function StatusBadge({ status }) {
  const tone = {
    Pending: "badge-warning",
    Approved: "badge-success",
    Rejected: "badge-danger",
    Open: "badge-info",
    Taken: "badge-success",
    Active: "badge-success",
    Completed: "badge-muted",
  }[status] || "badge-muted";
  return <span className={`badge ${tone}`}>{status}</span>;
}

export function StatCard({ label, value, hint, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <h3>{label}</h3>
        {icon && (
          <span className="stat-icon">
            <Icon name={icon} />
          </span>
        )}
      </div>
      <h2>{value}</h2>
      {hint && <p>{hint}</p>}
    </div>
  );
}

export function EmptyState({ title, text }) {
  return (
    <div className="empty-state">
      <strong>{title}</strong>
      {text && <p>{text}</p>}
    </div>
  );
}

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className={`toast toast-${toast.type}`} role="status">
      <Icon name={toast.type === "error" ? "close" : "check"} />
      <span>{toast.text}</span>
      <button className="toast-close" onClick={onClose} aria-label="Close">
        ×
      </button>
    </div>
  );
}

// Dritare konfirmimi (zevendeson window.confirm)
export function ConfirmDialog({ dialog, onCancel }) {
  if (!dialog) return null;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <h3>{dialog.title}</h3>
        <p>{dialog.text}</p>
        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>
            Cancel
          </button>
          <button
            className={`btn ${dialog.danger ? "btn-danger" : "btn-primary"}`}
            onClick={dialog.onConfirm}
          >
            {dialog.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}
