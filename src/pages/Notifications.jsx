import { EmptyState } from "../components/ui";
import { timeAgo } from "../utils";

export default function Notifications({ ctx }) {
  const { notifications, markNotificationsRead, goTo } = ctx;
  const unread = notifications.filter((n) => n.unread).length;

  return (
    <section className="page">
      <div className="content-card">
        <div className="card-header">
          <h2>
            All notifications {unread > 0 && <span className="menu-count inline">{unread} new</span>}
          </h2>
          {unread > 0 && (
            <button className="btn btn-ghost btn-small" onClick={markNotificationsRead}>
              Mark all as read
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <EmptyState title="You're all caught up" text="Updates about shifts, exchanges and time off will appear here." />
        ) : (
          <ul className="notification-list">
            {notifications.map((n) => (
              <li key={n.id} className={n.unread ? "unread" : ""}>
                <span className={`activity-dot tone-${n.tone}`} />
                <div className="notification-body">
                  <p>{n.text}</p>
                  <small>{timeAgo(n.date)}</small>
                </div>
                <button className="btn btn-link" onClick={() => goTo(n.target)}>
                  Open →
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
