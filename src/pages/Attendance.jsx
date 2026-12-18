import { useEffect, useState } from "react";
import { api } from "../api";
import { EmptyState, StatCard, StatusBadge } from "../components/ui";
import { formatDate, formatHours, formatTime, hoursSince, sessionHours, startOfWeek, toISODate } from "../utils";

function formatClock(ms) {
  const total = Math.floor(ms / 1000);
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export default function Attendance({ ctx }) {
  const { attendance, loadAttendance, notify, handleError } = ctx;
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);

  const active = attendance.find((r) => !r.clock_out);

  // Ora e gjalle kur punetori eshte i kycur
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  async function clock(action) {
    setBusy(true);
    try {
      const data = await api(`/api/attendance/${action}`, { method: "POST" });
      await loadAttendance();
      setNow(Date.now());
      notify(data.message);
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(false);
    }
  }

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <section className="page">
      <div className="clock-card">
        <div>
          <span className="clock-label">{active ? "Current session" : "Not clocked in"}</span>
          <div className="clock-time">{active ? formatClock(now - new Date(active.clock_in).getTime()) : "00:00:00"}</div>
          <span className="clock-sub">
            {active ? `Started at ${formatTime(active.clock_in)}` : today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </span>
        </div>
        {active ? (
          <button className="btn btn-light btn-large" disabled={busy} onClick={() => clock("clock-out")}>
            Clock Out
          </button>
        ) : (
          <button className="btn btn-light btn-large" disabled={busy} onClick={() => clock("clock-in")}>
            Clock In
          </button>
        )}
      </div>

      <div className="stats-grid">
        <StatCard label="Today" value={formatHours(hoursSince(attendance, todayStart))} icon="attendance" />
        <StatCard label="This week" value={formatHours(hoursSince(attendance, startOfWeek()))} icon="schedule" />
        <StatCard label="This month" value={formatHours(hoursSince(attendance, monthStart))} icon="payslip" />
      </div>

      <div className="content-card">
        <h2>Attendance history</h2>
        {attendance.length === 0 ? (
          <EmptyState title="No sessions yet" text="Clock in to start recording your hours." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Clock in</th>
                  <th>Clock out</th>
                  <th>Duration</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {attendance.slice(0, 30).map((r) => (
                  <tr key={r.id}>
                    <td>{formatDate(toISODate(new Date(r.clock_in)))}</td>
                    <td>{formatTime(r.clock_in)}</td>
                    <td>{formatTime(r.clock_out)}</td>
                    <td>{formatHours(sessionHours(r, now))}</td>
                    <td>
                      <StatusBadge status={r.clock_out ? "Completed" : "Active"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
