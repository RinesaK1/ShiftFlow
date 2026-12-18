import { StatCard, StatusBadge, EmptyState } from "../components/ui";
import { formatDate, formatHours, hoursSince, startOfWeek, timeAgo, todayISO } from "../utils";

export default function Dashboard({ ctx }) {
  const { user, attendance, mySchedule, timeOff, exchangeRequests, notifications, goTo } = ctx;

  const weekHours = hoursSince(attendance, startOfWeek());
  const today = todayISO();
  const upcoming = mySchedule.filter((s) => s.date >= today && s.kind !== "timeoff");
  const nextShift = upcoming[0];
  const activeSession = attendance.find((r) => !r.clock_out);

  const isManager = user.role === "manager";
  const pendingForMe = isManager
    ? exchangeRequests.filter((r) => r.status === "Pending").length +
      timeOff.requests.filter((t) => t.status === "Pending").length
    : exchangeRequests.filter((r) => r.employee_id === user.id && r.status === "Pending").length +
      timeOff.requests.filter((t) => t.employee_id === user.id && t.status === "Pending").length;

  return (
    <section className="page">
      <div className="stats-grid four">
        <StatCard label="Hours this week" value={formatHours(weekHours)} hint="From your attendance" icon="attendance" />
        <StatCard label="Upcoming shifts" value={upcoming.length} hint="Remaining this week" icon="schedule" />
        <StatCard label="Time off left" value={`${timeOff.remaining} days`} hint={`${timeOff.used} of ${timeOff.allowance} used this year`} icon="timeoff" />
        <StatCard
          label={isManager ? "Waiting for approval" : "Pending requests"}
          value={pendingForMe}
          hint={isManager ? "Exchanges and time off" : "Your open requests"}
          icon="swap"
        />
      </div>

      <div className="two-column">
        <div className="content-card">
          <div className="card-header">
            <h2>Next shift</h2>
            <button className="btn btn-link" onClick={() => goTo("My Schedule")}>
              View schedule →
            </button>
          </div>
          {nextShift ? (
            <div className="next-shift">
              <div>
                <span className="next-shift-day">{nextShift.day}</span>
                <span className="next-shift-date">{formatDate(nextShift.date, { month: "long", day: "numeric" })}</span>
              </div>
              <strong>{nextShift.time}</strong>
            </div>
          ) : (
            <EmptyState title="No more shifts this week" text="Enjoy your time off." />
          )}

          <div className="session-strip">
            {activeSession ? (
              <>
                <StatusBadge status="Active" />
                <span>You have been clocked in since {new Date(activeSession.clock_in).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.</span>
              </>
            ) : (
              <>
                <span>You are not clocked in.</span>
                <button className="btn btn-primary btn-small" onClick={() => goTo("Attendance")}>
                  Go to attendance
                </button>
              </>
            )}
          </div>
        </div>

        <div className="content-card">
          <div className="card-header">
            <h2>Recent activity</h2>
            <button className="btn btn-link" onClick={() => goTo("Notifications")}>
              See all →
            </button>
          </div>
          {notifications.length === 0 ? (
            <EmptyState title="Nothing new" text="Updates about your requests will appear here." />
          ) : (
            <ul className="activity-list">
              {notifications.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <span className={`activity-dot tone-${n.tone}`} />
                  <div>
                    <p>{n.text}</p>
                    <small>{timeAgo(n.date)}</small>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
