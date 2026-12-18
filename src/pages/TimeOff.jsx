import { useState } from "react";
import { api } from "../api";
import { EmptyState, StatCard, StatusBadge } from "../components/ui";
import { formatDate, parseISODate, todayISO } from "../utils";

const TYPES = ["Vacation", "Sick leave", "Personal"];

// I njejti numerim si ne server: vetem e hene - e premte
function workingDays(start, end) {
  if (!start || !end || end < start) return 0;
  let days = 0;
  const current = parseISODate(start);
  const last = parseISODate(end);
  while (current <= last) {
    const day = current.getDay();
    if (day !== 0 && day !== 6) days++;
    current.setDate(current.getDate() + 1);
  }
  return days;
}

const EMPTY_FORM = { type: "Vacation", start_date: "", end_date: "", reason: "" };

export default function TimeOff({ ctx }) {
  const { user, timeOff, loadTimeOff, notify, handleError, confirm } = ctx;
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(null);

  const isManager = user.role === "manager";
  const mine = timeOff.requests.filter((t) => t.employee_id === user.id);
  const team = timeOff.requests.filter((t) => t.employee_id !== user.id);
  const days = workingDays(form.start_date, form.end_date);
  const pendingDays = mine.filter((t) => t.status === "Pending").reduce((sum, t) => sum + t.days, 0);

  function update(field, value) {
    const next = { ...form, [field]: value };
    if (field === "start_date" && (!next.end_date || next.end_date < value)) next.end_date = value;
    setForm(next);
  }

  async function submit(event) {
    event.preventDefault();
    if (days > timeOff.remaining && form.type === "Vacation") {
      notify(`You only have ${timeOff.remaining} vacation days left.`, "error");
      return;
    }
    setSaving(true);
    try {
      const data = await api("/api/time-off", { method: "POST", body: form });
      await loadTimeOff();
      setForm(EMPTY_FORM);
      notify(data.message);
    } catch (error) {
      handleError(error);
    } finally {
      setSaving(false);
    }
  }

  function cancel(request) {
    confirm({
      title: "Cancel this request?",
      text: `Your ${request.type.toLowerCase()} request for ${formatDate(request.start_date)} – ${formatDate(request.end_date)} will be removed.`,
      confirmLabel: "Cancel request",
      danger: true,
      onConfirm: async () => {
        try {
          const data = await api(`/api/time-off/${request.id}`, { method: "DELETE" });
          await loadTimeOff();
          notify(data.message);
        } catch (error) {
          handleError(error);
        }
      },
    });
  }

  async function review(request, status) {
    setBusy(request.id);
    try {
      const data = await api(`/api/time-off/${request.id}`, { method: "PATCH", body: { status } });
      await loadTimeOff();
      notify(data.message);
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="page">
      <div className="stats-grid">
        <StatCard label="Annual allowance" value={`${timeOff.allowance} days`} hint={String(new Date().getFullYear())} icon="timeoff" />
        <StatCard label="Used" value={`${timeOff.used} days`} hint="Approved this year" icon="check" />
        <StatCard label="Remaining" value={`${timeOff.remaining} days`} hint={pendingDays ? `${pendingDays} day(s) awaiting approval` : "Available to request"} icon="schedule" />
      </div>

      <div className="two-column wide-left">
        <div className="content-card">
          <h2>My requests</h2>
          {mine.length === 0 ? (
            <EmptyState title="No time off requests yet" text="Use the form to request a day off." />
          ) : (
            <ul className="list">
              {mine.map((t) => (
                <li key={t.id} className="list-row">
                  <div>
                    <strong>
                      {t.type} · {t.days} day{t.days === 1 ? "" : "s"}
                    </strong>
                    <span>
                      {formatDate(t.start_date)} – {formatDate(t.end_date)}
                      {t.reviewed_by && ` · reviewed by ${t.reviewed_by}`}
                    </span>
                  </div>
                  <div className="row-actions">
                    <StatusBadge status={t.status} />
                    {t.status === "Pending" && (
                      <button className="btn btn-ghost btn-small" onClick={() => cancel(t)}>
                        Cancel
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form className="content-card form-card" onSubmit={submit}>
          <h2>Request time off</h2>
          <label>
            Type
            <select value={form.type} onChange={(e) => update("type", e.target.value)}>
              {TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <div className="form-row">
            <label>
              From
              <input type="date" min={todayISO()} value={form.start_date} onChange={(e) => update("start_date", e.target.value)} required />
            </label>
            <label>
              To
              <input type="date" min={form.start_date || todayISO()} value={form.end_date} onChange={(e) => update("end_date", e.target.value)} required />
            </label>
          </div>
          <label>
            Reason (optional)
            <textarea rows={3} maxLength={300} value={form.reason} onChange={(e) => update("reason", e.target.value)} placeholder="Anything your manager should know" />
          </label>
          <p className="form-hint">
            {days > 0 ? `${days} working day${days === 1 ? "" : "s"} will be requested.` : "Weekends are not counted."}
          </p>
          <button type="submit" className="btn btn-primary btn-block" disabled={saving || days === 0}>
            {saving ? "Submitting…" : "Submit request"}
          </button>
        </form>
      </div>

      {isManager && (
        <div className="content-card">
          <h2>Team requests</h2>
          {team.length === 0 ? (
            <EmptyState title="No requests from your team" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Type</th>
                    <th>Dates</th>
                    <th>Days</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {team.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.employee_name}</strong>
                        {t.reason && <div className="muted-text small">{t.reason}</div>}
                      </td>
                      <td>{t.type}</td>
                      <td>
                        {formatDate(t.start_date)} – {formatDate(t.end_date)}
                      </td>
                      <td>{t.days}</td>
                      <td>
                        <StatusBadge status={t.status} />
                      </td>
                      <td>
                        <div className="row-actions">
                        {t.status === "Pending" && (
                          <>
                            <button className="btn btn-primary btn-small" disabled={busy === t.id} onClick={() => review(t, "Approved")}>
                              Approve
                            </button>
                            <button className="btn btn-ghost btn-small" disabled={busy === t.id} onClick={() => review(t, "Rejected")}>
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
