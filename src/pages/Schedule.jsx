import { useState } from "react";
import { api } from "../api";
import { recordExchangeOnChain } from "../blockchain";
import Icon from "../components/Icon";
import { EmptyState, StatusBadge } from "../components/ui";
import { SHIFT_OPTIONS, formatDate, todayISO } from "../utils";

const KIND_LABEL = {
  exchanged: "Exchanged",
  claimed: "Taken from coworker",
  timeoff: "Time off",
};

export default function Schedule({ ctx }) {
  const { user, mySchedule, dropRequests, exchangeRequests, loadDrops, loadExchange, notify, handleError, confirm } = ctx;

  const [selected, setSelected] = useState(null);
  const [exchangeForm, setExchangeForm] = useState(null);
  const [busy, setBusy] = useState(null);

  const today = todayISO();
  const isManager = user.role === "manager";
  const openShifts = dropRequests.filter((d) => d.employee_id !== user.id && !d.claimed_by_id && d.shift_date >= today);
  const myDrops = dropRequests.filter((d) => d.employee_id === user.id);
  const pendingFor = (date) =>
    exchangeRequests.some((r) => r.employee_id === user.id && r.shift_date === date && r.status === "Pending");

  function selectShift(shift) {
    setSelected(shift);
    setExchangeForm(null);
  }

  /* ---------- Drop ---------- */

  function askDrop(shift) {
    confirm({
      title: "Drop this shift?",
      text: `Your ${shift.day} shift (${shift.time}) will be offered to your coworkers. You can undo this until someone takes it.`,
      confirmLabel: "Drop shift",
      danger: true,
      onConfirm: async () => {
        try {
          const data = await api("/api/shifts/drop", {
            method: "POST",
            body: { shift_date: shift.date, current_shift: shift.time },
          });
          await loadDrops();
          setSelected(null);
          notify(data.message);
        } catch (error) {
          handleError(error);
        }
      },
    });
  }

  async function undoDrop(request) {
    try {
      const data = await api(`/api/shifts/drop/${request.id}`, { method: "DELETE" });
      await loadDrops();
      notify(data.message);
    } catch (error) {
      handleError(error);
    }
  }

  async function claimShift(request) {
    setBusy(request.id);
    try {
      const data = await api(`/api/shifts/drop/${request.id}/claim`, { method: "POST" });
      await loadDrops();
      notify(data.message);
    } catch (error) {
      handleError(error);
    } finally {
      setBusy(null);
    }
  }

  /* ---------- Exchange ---------- */

  function openExchange(shift) {
    const firstOther = SHIFT_OPTIONS.find((option) => option !== shift.time);
    setExchangeForm({ requested_shift: firstOther, note: "" });
  }

  async function submitExchange(event) {
    event.preventDefault();
    try {
      const data = await api("/api/shifts/exchange", {
        method: "POST",
        body: {
          shift_date: selected.date,
          current_shift: selected.time,
          requested_shift: exchangeForm.requested_shift,
          note: exchangeForm.note,
        },
      });
      await loadExchange();
      setSelected(null);
      setExchangeForm(null);
      notify(data.message);
    } catch (error) {
      handleError(error);
    }
  }

  // Approve: se pari regjistrohet ne blockchain, pastaj ruhet ne databaze
  async function review(request, status) {
    setBusy(request.id);
    try {
      let txHash = null;
      if (status === "Approved") {
        notify("Confirm the transaction in MetaMask…", "info");
        txHash = await recordExchangeOnChain(request.id, request.employee_name, user.name);
      }
      await api(`/api/shifts/exchange/${request.id}`, {
        method: "PATCH",
        body: { status, tx_hash: txHash },
      });
      await loadExchange();
      notify(status === "Approved" ? "Approved and recorded on Polygon Amoy." : "Request rejected.");
    } catch (error) {
      if (error.code === "ACTION_REJECTED" || error.code === 4001) {
        notify("The transaction was cancelled in MetaMask.", "error");
      } else {
        handleError({ message: error.shortMessage || error.message, status: error.status });
      }
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="page">
      <div className="shift-list">
        {mySchedule.length === 0 && <EmptyState title="No shifts this week" />}
        {mySchedule.map((shift) => (
          <button
            type="button"
            className={`shift-card ${selected?.date === shift.date ? "selected" : ""} ${shift.kind === "timeoff" || shift.date < today ? "muted" : ""}`}
            key={shift.date + shift.kind}
            onClick={() => shift.kind !== "timeoff" && selectShift(shift)}
          >
            <div>
              <h3>{shift.day}</h3>
              <p>{formatDate(shift.date, { month: "long", day: "numeric" })}</p>
              {KIND_LABEL[shift.kind] && <span className={`tag tag-${shift.kind}`}>{KIND_LABEL[shift.kind]}</span>}
              {pendingFor(shift.date) && <span className="tag tag-pending">Exchange pending</span>}
              {shift.date < today && <span className="tag tag-pending">Completed</span>}
            </div>
            <div className="shift-time">
              <span>{shift.kind === "timeoff" ? "Status" : "Working hours"}</span>
              <strong>{shift.kind === "timeoff" ? "Day off" : shift.time}</strong>
            </div>
          </button>
        ))}
      </div>

      {selected && (
        <div className="shift-details">
          <div className="card-header">
            <h2>
              {selected.day}, {formatDate(selected.date, { month: "long", day: "numeric" })}
            </h2>
            <button className="icon-button" onClick={() => setSelected(null)} aria-label="Close">
              <Icon name="close" />
            </button>
          </div>
          <p>
            <strong>Time:</strong> {selected.time}
            {selected.originalTime && <span className="muted-text"> (originally {selected.originalTime})</span>}
          </p>
          {selected.from && (
            <p>
              <strong>Taken from:</strong> {selected.from}
            </p>
          )}

          {selected.date < today ? (
            <p className="muted-text">This shift is in the past.</p>
          ) : selected.kind === "claimed" ? (
            <p className="muted-text">You picked up this shift from a coworker.</p>
          ) : exchangeForm ? (
            <form className="inline-form" onSubmit={submitExchange}>
              <label>
                Requested shift
                <select
                  value={exchangeForm.requested_shift}
                  onChange={(e) => setExchangeForm({ ...exchangeForm, requested_shift: e.target.value })}
                >
                  {SHIFT_OPTIONS.filter((o) => o !== selected.time).map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
              <label>
                Note for the manager (optional)
                <input
                  value={exchangeForm.note}
                  maxLength={300}
                  placeholder="e.g. University exam in the morning"
                  onChange={(e) => setExchangeForm({ ...exchangeForm, note: e.target.value })}
                />
              </label>
              <div className="shift-actions">
                <button type="submit" className="btn btn-primary">
                  Send request
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setExchangeForm(null)}>
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <div className="shift-actions">
              <button className="btn btn-primary" onClick={() => openExchange(selected)} disabled={pendingFor(selected.date)}>
                <Icon name="swap" /> Request exchange
              </button>
              <button className="btn btn-danger-outline" onClick={() => askDrop(selected)}>
                Drop shift
              </button>
            </div>
          )}
        </div>
      )}

      <div className="two-column">
        <div className="content-card">
          <h2>Open shifts</h2>
          <p>Shifts your coworkers are offering. Take one to add it to your schedule.</p>
          {openShifts.length === 0 ? (
            <EmptyState title="No open shifts right now" />
          ) : (
            <ul className="list">
              {openShifts.map((d) => (
                <li key={d.id} className="list-row">
                  <div>
                    <strong>{formatDate(d.shift_date)}</strong>
                    <span>
                      {d.current_shift} · offered by {d.employee_name}
                    </span>
                  </div>
                  <button className="btn btn-primary btn-small" disabled={busy === d.id} onClick={() => claimShift(d)}>
                    Take shift
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="content-card">
          <h2>My dropped shifts</h2>
          <p>Shifts you offered to coworkers.</p>
          {myDrops.length === 0 ? (
            <EmptyState title="You haven't dropped any shifts" />
          ) : (
            <ul className="list">
              {myDrops.map((d) => (
                <li key={d.id} className="list-row">
                  <div>
                    <strong>{formatDate(d.shift_date)}</strong>
                    <span>{d.claimed_by_name ? `${d.current_shift} · taken by ${d.claimed_by_name}` : d.current_shift}</span>
                  </div>
                  {d.claimed_by_id ? (
                    <StatusBadge status="Taken" />
                  ) : d.shift_date < today ? (
                    <StatusBadge status="Completed" />
                  ) : (
                    <button className="btn btn-ghost btn-small" onClick={() => undoDrop(d)}>
                      Undo
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="content-card">
        <div className="card-header">
          <h2>{isManager ? "Shift exchange requests" : "My exchange requests"}</h2>
          <span className="chain-pill">
            <Icon name="chain" size={14} /> Approvals recorded on Polygon Amoy
          </span>
        </div>

        {exchangeRequests.length === 0 ? (
          <EmptyState title="No exchange requests yet" text="Select a shift above to request a different time." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {isManager && <th>Employee</th>}
                  <th>Date</th>
                  <th>Current</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th>Blockchain</th>
                  {isManager && <th></th>}
                </tr>
              </thead>
              <tbody>
                {exchangeRequests.map((r) => (
                  <tr key={r.id}>
                    {isManager && (
                      <td>
                        <strong>{r.employee_name}</strong>
                        {r.note && <div className="muted-text small">{r.note}</div>}
                      </td>
                    )}
                    <td>{formatDate(r.shift_date)}</td>
                    <td>{r.current_shift}</td>
                    <td>{r.requested_shift}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      {r.tx_hash ? (
                        <a href={`https://amoy.polygonscan.com/tx/${r.tx_hash}`} target="_blank" rel="noreferrer">
                          View transaction ↗
                        </a>
                      ) : (
                        <span className="muted-text">—</span>
                      )}
                    </td>
                    {isManager && (
                      <td>
                        <div className="row-actions">
                        {r.status === "Pending" && (
                          <>
                            <button className="btn btn-primary btn-small" disabled={busy === r.id} onClick={() => review(r, "Approved")}>
                              {busy === r.id ? "Recording…" : "Approve"}
                            </button>
                            <button className="btn btn-ghost btn-small" disabled={busy === r.id} onClick={() => review(r, "Rejected")}>
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                      </td>
                    )}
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
