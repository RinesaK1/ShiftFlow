import "./App.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, getToken, setToken } from "./api";
import { baseWeekShifts, formatDate, parseISODate, toISODate } from "./utils";
import Icon from "./components/Icon";
import { ConfirmDialog, Toast } from "./components/ui";
import AuthPage from "./pages/AuthPage";
import Dashboard from "./pages/Dashboard";
import Schedule from "./pages/Schedule";
import Attendance from "./pages/Attendance";
import TimeOff from "./pages/TimeOff";
import Payslip from "./pages/Payslip";
import Notifications from "./pages/Notifications";
import Profile from "./pages/Profile";

const MENU = [
  { name: "Dashboard", icon: "dashboard" },
  { name: "My Schedule", icon: "schedule" },
  { name: "Attendance", icon: "attendance" },
  { name: "Time Off", icon: "timeoff" },
  { name: "My Payslip", icon: "payslip" },
  { name: "Notifications", icon: "notifications" },
  { name: "My Profile", icon: "profile" },
];

const EMPTY_TIME_OFF = { requests: [], allowance: 20, used: 0, remaining: 20 };

function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(Boolean(getToken()));
  const [backendOnline, setBackendOnline] = useState(null);
  const [activeMenu, setActiveMenu] = useState("Dashboard");

  const [attendance, setAttendance] = useState([]);
  const [exchangeRequests, setExchangeRequests] = useState([]);
  const [dropRequests, setDropRequests] = useState([]);
  const [timeOff, setTimeOff] = useState(EMPTY_TIME_OFF);

  const [toast, setToast] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [seenAt, setSeenAt] = useState(null);

  /* ---------- Njoftimet e vogla (toast) ---------- */

  const notify = useCallback((text, type = "success") => {
    setToast({ text, type, key: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  const confirm = useCallback((options) => {
    setDialog({
      ...options,
      onConfirm: async () => {
        setDialog(null);
        await options.onConfirm();
      },
    });
  }, []);

  /* ---------- Sesioni ---------- */

  const handleSignOut = useCallback(async (silent = false) => {
    try {
      if (!silent) await api("/api/auth/logout", { method: "POST" });
    } catch {
      // edhe nese serveri nuk pergjigjet, dalim lokalisht
    }
    setToken(null);
    setUser(null);
    setActiveMenu("Dashboard");
    setAttendance([]);
    setExchangeRequests([]);
    setDropRequests([]);
    setTimeOff(EMPTY_TIME_OFF);
  }, []);

  // Kur sesioni skadon, kthehemi te faqja e hyrjes
  const handleError = useCallback(
    (error) => {
      if (error.status === 401) {
        handleSignOut(true);
        notify("Your session has expired. Please sign in again.", "error");
        return;
      }
      notify(error.message, "error");
    },
    [handleSignOut, notify]
  );

  useEffect(() => {
    api("/api/status")
      .then(() => setBackendOnline(true))
      .catch(() => setBackendOnline(false));

    if (!getToken()) return;
    api("/api/auth/me")
      .then((data) => setUser(data.user))
      .catch(() => setToken(null))
      .finally(() => setCheckingSession(false));
  }, []);

  function handleAuthenticated({ token, user: signedInUser }) {
    setToken(token);
    setUser(signedInUser);
    setBackendOnline(true);
  }

  /* ---------- Te dhenat ---------- */

  const loadAttendance = useCallback(async () => {
    setAttendance(await api("/api/attendance"));
  }, []);
  const loadExchange = useCallback(async () => {
    setExchangeRequests(await api("/api/shifts/exchange"));
  }, []);
  const loadDrops = useCallback(async () => {
    setDropRequests(await api("/api/shifts/drop"));
  }, []);
  const loadTimeOff = useCallback(async () => {
    setTimeOff(await api("/api/time-off"));
  }, []);

  const loadAll = useCallback(async () => {
    try {
      await Promise.all([loadAttendance(), loadExchange(), loadDrops(), loadTimeOff()]);
    } catch (error) {
      handleError(error);
    }
  }, [loadAttendance, loadExchange, loadDrops, loadTimeOff, handleError]);

  useEffect(() => {
    if (!user) return;
    setSeenAt(localStorage.getItem(`shiftflowSeen:${user.id}`));
    loadAll();
    // rifreskim i lehte cdo 30 sekonda qe te shihen kerkesat e reja
    const timer = setInterval(loadAll, 30_000);
    return () => clearInterval(timer);
  }, [user, loadAll]);

  /* ---------- Orari im ---------- */

  const mySchedule = useMemo(() => {
    if (!user) return [];
    const base = baseWeekShifts();
    const weekDates = new Set(base.map((s) => s.date));

    const shifts = base
      .filter((shift) => !dropRequests.some((d) => d.employee_id === user.id && d.shift_date === shift.date))
      .map((shift) => {
        const exchange = exchangeRequests.find(
          (r) => r.employee_id === user.id && r.shift_date === shift.date && r.status === "Approved"
        );
        const onLeave = timeOff.requests.some(
          (t) =>
            t.employee_id === user.id &&
            t.status === "Approved" &&
            t.start_date <= shift.date &&
            t.end_date >= shift.date
        );
        return {
          ...shift,
          time: exchange ? exchange.requested_shift : shift.time,
          originalTime: exchange ? exchange.current_shift : null,
          kind: onLeave ? "timeoff" : exchange ? "exchanged" : "regular",
        };
      });

    // Turnet qe i kam marre nga koleget
    dropRequests
      .filter((d) => d.claimed_by_id === user.id && weekDates.has(d.shift_date))
      .forEach((d) =>
        shifts.push({
          date: d.shift_date,
          day: parseISODate(d.shift_date).toLocaleDateString("en-US", { weekday: "long" }),
          time: d.current_shift,
          kind: "claimed",
          from: d.employee_name,
        })
      );

    return shifts.sort((a, b) => a.date.localeCompare(b.date));
  }, [user, dropRequests, exchangeRequests, timeOff.requests]);

  /* ---------- Njoftimet ---------- */

  const notifications = useMemo(() => {
    if (!user) return [];
    const items = [];
    const isManager = user.role === "manager";
    const today = toISODate(new Date());

    exchangeRequests.forEach((r) => {
      if (r.employee_id === user.id && r.status !== "Pending") {
        items.push({
          id: `ex-${r.id}`,
          date: r.reviewed_at || r.created_at,
          tone: r.status === "Approved" ? "success" : "danger",
          text: `Your shift exchange for ${formatDate(r.shift_date)} was ${r.status.toLowerCase()}${r.reviewed_by ? ` by ${r.reviewed_by}` : ""}.`,
          target: "My Schedule",
        });
      }
      if (isManager && r.status === "Pending" && r.employee_id !== user.id) {
        items.push({
          id: `ex-p-${r.id}`,
          date: r.created_at,
          tone: "warning",
          text: `${r.employee_name} requested a shift exchange for ${formatDate(r.shift_date)}.`,
          target: "My Schedule",
        });
      }
    });

    timeOff.requests.forEach((t) => {
      if (t.employee_id === user.id && t.status !== "Pending") {
        items.push({
          id: `to-${t.id}`,
          date: t.reviewed_at || t.created_at,
          tone: t.status === "Approved" ? "success" : "danger",
          text: `Your ${t.type.toLowerCase()} request (${formatDate(t.start_date)} – ${formatDate(t.end_date)}) was ${t.status.toLowerCase()}.`,
          target: "Time Off",
        });
      }
      if (isManager && t.status === "Pending" && t.employee_id !== user.id) {
        items.push({
          id: `to-p-${t.id}`,
          date: t.created_at,
          tone: "warning",
          text: `${t.employee_name} requested ${t.days} day(s) of ${t.type.toLowerCase()}.`,
          target: "Time Off",
        });
      }
    });

    dropRequests.forEach((d) => {
      if (d.employee_id === user.id && d.claimed_by_name) {
        items.push({
          id: `dr-c-${d.id}`,
          date: d.claimed_at || d.created_at,
          tone: "success",
          text: `${d.claimed_by_name} took your shift on ${formatDate(d.shift_date)}.`,
          target: "My Schedule",
        });
      }
      if (d.employee_id !== user.id && !d.claimed_by_id && d.shift_date >= today) {
        items.push({
          id: `dr-o-${d.id}`,
          date: d.created_at,
          tone: "info",
          text: `${d.employee_name} is offering their shift on ${formatDate(d.shift_date)} (${d.current_shift}).`,
          target: "My Schedule",
        });
      }
    });

    return items
      .filter((n) => n.date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((n) => ({ ...n, unread: !seenAt || n.date > seenAt }));
  }, [user, exchangeRequests, timeOff.requests, dropRequests, seenAt]);

  const unreadCount = notifications.filter((n) => n.unread).length;

  function markNotificationsRead() {
    const stamp = new Date().toISOString();
    localStorage.setItem(`shiftflowSeen:${user.id}`, stamp);
    setSeenAt(stamp);
  }

  /* ---------- Pamja ---------- */

  if (checkingSession) {
    return <div className="loading-screen">Loading ShiftFlow…</div>;
  }

  if (!user) {
    return (
      <>
        <AuthPage onAuthenticated={handleAuthenticated} backendOnline={backendOnline} />
        <Toast toast={toast} onClose={() => setToast(null)} />
      </>
    );
  }

  const ctx = {
    user,
    setUser,
    attendance,
    exchangeRequests,
    dropRequests,
    timeOff,
    mySchedule,
    notifications,
    loadAttendance,
    loadExchange,
    loadDrops,
    loadTimeOff,
    notify,
    handleError,
    confirm,
    goTo: setActiveMenu,
    markNotificationsRead,
  };

  const subtitle = {
    Dashboard: `Welcome back, ${user.name.split(" ")[0]}!`,
    "My Schedule": "Your shifts for this week, exchanges and open shifts.",
    Attendance: "Clock in and out and review your work sessions.",
    "Time Off": "Request leave and track your remaining days.",
    "My Payslip": "Your estimated earnings based on recorded hours.",
    Notifications: "Updates about your requests and your team.",
    "My Profile": "Your account and blockchain wallet.",
  }[activeMenu];

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <h2 className="logo">
          <span className="logo-mark">S</span> ShiftFlow
        </h2>
        <p className="sidebar-label">MENU</p>

        <nav>
          {MENU.map((item) => (
            <button
              key={item.name}
              className={`menu-item ${activeMenu === item.name ? "active" : ""}`}
              onClick={() => setActiveMenu(item.name)}
            >
              <Icon name={item.icon} />
              <span>{item.name}</span>
              {item.name === "Notifications" && unreadCount > 0 && (
                <span className="menu-count">{unreadCount}</span>
              )}
            </button>
          ))}
        </nav>

        <button className="logout-button" onClick={() => handleSignOut()}>
          <Icon name="logout" /> Sign Out
        </button>
      </aside>

      <main className="main-content">
        <header className="top-header">
          <div>
            <h1>{activeMenu}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="user-info">
            <span className={`status-dot ${backendOnline ? "online" : "offline"}`} title={backendOnline ? "Server connected" : "Server offline"} />
            <div className="user-avatar">{user.name.charAt(0).toUpperCase()}</div>
            <div className="user-meta">
              <span>{user.name}</span>
              <small>{user.role === "manager" ? "Manager" : "Employee"}</small>
            </div>
          </div>
        </header>

        {activeMenu === "Dashboard" && <Dashboard ctx={ctx} />}
        {activeMenu === "My Schedule" && <Schedule ctx={ctx} />}
        {activeMenu === "Attendance" && <Attendance ctx={ctx} />}
        {activeMenu === "Time Off" && <TimeOff ctx={ctx} />}
        {activeMenu === "My Payslip" && <Payslip ctx={ctx} />}
        {activeMenu === "Notifications" && <Notifications ctx={ctx} />}
        {activeMenu === "My Profile" && <Profile ctx={ctx} />}
      </main>

      <Toast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDialog dialog={dialog} onCancel={() => setDialog(null)} />
    </div>
  );
}

export default App;
