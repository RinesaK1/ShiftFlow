import { useMemo, useState } from "react";
import { EmptyState, StatCard } from "../components/ui";
import { formatDate, formatHours, formatMoney, formatTime, sessionHours, toISODate } from "../utils";

// Lista e 6 muajve te fundit per zgjedhje
function lastMonths(count = 6) {
  const months = [];
  const now = new Date();
  for (let i = 0; i < count; i++) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
      label: date.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    });
  }
  return months;
}

export default function Payslip({ ctx }) {
  const { user, attendance } = ctx;
  const months = useMemo(() => lastMonths(), []);
  const [month, setMonth] = useState(months[0].key);

  const rate = user.hourly_rate ?? 6;
  const sessions = attendance
    .filter((r) => r.clock_out && toISODate(new Date(r.clock_in)).startsWith(month))
    .sort((a, b) => a.clock_in.localeCompare(b.clock_in));

  const totalHours = sessions.reduce((sum, r) => sum + sessionHours(r), 0);
  const gross = totalHours * rate;
  const monthLabel = months.find((m) => m.key === month)?.label;

  return (
    <section className="page">
      <div className="toolbar">
        <label className="toolbar-field">
          Pay period
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            {months.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-ghost" onClick={() => window.print()}>
          Print / save as PDF
        </button>
      </div>

      <div className="stats-grid">
        <StatCard label="Hours worked" value={formatHours(totalHours)} hint={`${sessions.length} completed session(s)`} icon="attendance" />
        <StatCard label="Hourly rate" value={formatMoney(rate)} hint="Set by your employer" icon="payslip" />
        <StatCard label="Gross pay" value={formatMoney(gross)} hint="Before tax and contributions" icon="wallet" />
      </div>

      <div className="content-card payslip-sheet">
        <div className="payslip-head">
          <div>
            <h2>Payslip · {monthLabel}</h2>
            <p>
              {user.name} · {user.email}
            </p>
          </div>
          <span className="logo-mark large">S</span>
        </div>

        {sessions.length === 0 ? (
          <EmptyState title="No completed sessions in this period" text="Hours appear here after you clock out." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Clock in</th>
                  <th>Clock out</th>
                  <th>Hours</th>
                  <th className="align-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {sessions.map((r) => {
                  const hours = sessionHours(r);
                  return (
                    <tr key={r.id}>
                      <td>{formatDate(toISODate(new Date(r.clock_in)))}</td>
                      <td>{formatTime(r.clock_in)}</td>
                      <td>{formatTime(r.clock_out)}</td>
                      <td>{formatHours(hours)}</td>
                      <td className="align-right">{formatMoney(hours * rate)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total</td>
                  <td>{formatHours(totalHours)}</td>
                  <td className="align-right">{formatMoney(gross)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
        <p className="form-hint">
          This is an estimate based on recorded attendance. Taxes and pension contributions are calculated by payroll.
        </p>
      </div>
    </section>
  );
}
