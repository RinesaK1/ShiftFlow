import "./App.css";
import { useEffect, useState } from "react";
import { recordExchangeOnChain } from "./blockchain";

function App() {
  const [backendStatus, setBackendStatus] = useState("Duke u lidhur...");

  useEffect(() => {
    fetch("http://localhost:3000/api/status")
      .then((response) => response.json())
      .then((data) => setBackendStatus(data.message))
      .catch((error) => {
        console.error("Backend connection error:", error);
        setBackendStatus("Backend nuk është i lidhur");
      });
  }, []);

  const [page, setPage] = useState("login");
  const [activeMenu, setActiveMenu] = useState("Dashboard");
  const [message, setMessage] = useState("");

  const [form, setForm] = useState({ name: "", email: "", password: "" });

  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("shiftflowUser");
    return savedUser ? JSON.parse(savedUser) : null;
  });

  const [selectedShift, setSelectedShift] = useState(null);
  const [shiftRequests, setShiftRequests] = useState([]);
  const [txHashes, setTxHashes] = useState({});
  const [chainLoading, setChainLoading] = useState(null);
  const [dropRequests, setDropRequests] = useState([]);
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [notice, setNotice] = useState("");

  function showNotice(text) {
    setNotice(text);
    setTimeout(() => setNotice(""), 3000);
  }

  async function loadDropRequests() {
    try {
      const response = await fetch("http://localhost:3000/api/shifts/drop");
      if (response.ok) setDropRequests(await response.json());
    } catch (error) {
      console.log("Could not load drop requests:", error);
    }
  }

  async function loadShiftRequests() {
    try {
      const response = await fetch("http://localhost:3000/api/shifts/exchange");
      if (response.ok) setShiftRequests(await response.json());
    } catch (error) {
      console.log("Could not load shift requests:", error);
    }
  }

  useEffect(() => {
    loadDropRequests();
    loadShiftRequests();
  }, []);

  const [shifts] = useState([
    { id: 1, day: "Monday", date: "November 30", time: "08:00 - 16:00" },
    { id: 2, day: "Tuesday", date: "December 1", time: "08:00 - 16:00" },
    { id: 3, day: "Wednesday", date: "December 2", time: "10:00 - 18:00" },
    { id: 4, day: "Thursday", date: "December 3", time: "08:00 - 16:00" },
    { id: 5, day: "Friday", date: "December 4", time: "08:00 - 16:00" },
  ]);

  const myName = user ? user.name || user.email || "Employee" : "";

  // Turnet qe i kam hequr (Drop) nuk shfaqen me ne orar
  const visibleShifts = shifts.filter(
    (shift) =>
      !dropRequests.some(
        (d) =>
          d.employee_name === myName &&
          d.shift_date === shift.date &&
          d.current_shift === shift.time
      )
  );

  // ATTENDANCE
  const [clockIn, setClockIn] = useState(null);
  const [clockOut, setClockOut] = useState(null);

  const menuItems = [
    "Dashboard",
    "My Schedule",
    "Attendance",
    "Time Off",
    "My Payslip",
    "Notifications",
    "My Profile",
  ];

  function getCurrentTime() {
    return new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  async function handleClockIn() {
    if (clockIn && !clockOut) return;
    try {
      const response = await fetch("http://localhost:3000/api/attendance/clock-in", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Clock In failed");
      setClockIn(getCurrentTime());
      setClockOut(null);
    } catch (error) {
      console.error(error);
      alert("Clock In nuk u ruajt në backend!");
    }
  }

  async function handleClockOut() {
    if (!clockIn || clockOut) return;
    try {
      const response = await fetch("http://localhost:3000/api/attendance/clock-out", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Clock Out failed");
      setClockOut(getCurrentTime());
    } catch (error) {
      console.error(error);
      alert("Clock Out nuk u ruajt në backend!");
    }
  }

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function handleSignUp(event) {
    event.preventDefault();
    if (!form.name || !form.email || !form.password) {
      setMessage("Please fill in all fields.");
      return;
    }
    const account = { name: form.name, email: form.email, password: form.password };
    localStorage.setItem("shiftflowAccount", JSON.stringify(account));
    setMessage("Account created successfully! You can now sign in.");
    setPage("login");
  }

  function handleLogin(event) {
    event.preventDefault();
    const savedAccount = localStorage.getItem("shiftflowAccount");
    if (!savedAccount) {
      setMessage("Please create an account first.");
      return;
    }
    const account = JSON.parse(savedAccount);
    if (form.email === account.email && form.password === account.password) {
      localStorage.setItem("shiftflowUser", JSON.stringify(account));
      setUser(account);
      setMessage("");
    } else {
      setMessage("Incorrect email or password.");
    }
  }

  function handleLogout() {
    localStorage.removeItem("shiftflowUser");
    setUser(null);
    setPage("login");
    setActiveMenu("Dashboard");
    setSelectedShift(null);
    setForm({ name: "", email: "", password: "" });
  }

  // DROP SHIFT - ruhet ne databaze
  async function handleDropShift() {
    if (!selectedShift) return;
    try {
      const response = await fetch("http://localhost:3000/api/shifts/drop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_name: myName,
          shift_date: selectedShift.date,
          current_shift: selectedShift.time,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(data.message);
        return;
      }
      await loadDropRequests();
      setSelectedShift(null);
      setConfirmDrop(false);
      showNotice("Your shift has been offered to coworkers!");
    } catch (error) {
      alert("Could not connect to the server!");
    }
  }

  // UNDO - e kthen turnin ne orar
  async function handleUndoDrop(request) {
    try {
      const response = await fetch(
        `http://localhost:3000/api/shifts/drop/${request.id}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const data = await response.json();
        alert(data.message);
        return;
      }
      await loadDropRequests();
      showNotice("The shift is back in your schedule.");
    } catch (error) {
      alert("Could not connect to the server!");
    }
  }

  // SHIFT EXCHANGE - krijon kerkesen
  async function handleExchangeShift() {
    try {
      const response = await fetch("http://localhost:3000/api/shifts/exchange", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_name: myName,
          shift_date: selectedShift.date,
          current_shift: selectedShift.time,
          requested_shift: "To be arranged",
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        alert(data.message);
        return;
      }
      await loadShiftRequests();
      setSelectedShift(null);
      showNotice("Your shift exchange request has been created!");
    } catch (error) {
      alert("Could not connect to the server!");
    }
  }

  // APPROVE / REJECT - Approve ruhet edhe ne blockchain
  async function updateRequestStatus(request, status) {
    try {
      if (status === "Approved") {
        setChainLoading(request.id);
        const hash = await recordExchangeOnChain(request.id, request.employee_name, myName);
        setTxHashes((prev) => ({ ...prev, [request.id]: hash }));
      }
      const response = await fetch(
        `http://localhost:3000/api/shifts/exchange/${request.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      if (response.ok) await loadShiftRequests();
    } catch (error) {
      console.error(error);
      alert("Gabim: " + (error.shortMessage || error.message));
    } finally {
      setChainLoading(null);
    }
  }

  if (user) {
    return (
      <div className="dashboard-layout">
        <aside className="sidebar">
          <h2 className="logo">ShiftFlow</h2>
          <p className="sidebar-label">MENU</p>

          <nav>
            {menuItems.map((item) => (
              <button
                key={item}
                className={`menu-item ${activeMenu === item ? "active" : ""}`}
                onClick={() => {
                  setActiveMenu(item);
                  setSelectedShift(null);
                }}
              >
                {item}
              </button>
            ))}
          </nav>

          <button className="logout-button" onClick={handleLogout}>
            Sign Out
          </button>
        </aside>

        <main className="main-content">
          <header className="top-header">
            <div>
              <h1>{activeMenu}</h1>
              <p>Welcome back to ShiftFlow!</p>
            </div>
            <div className="user-info">
              <div className="user-avatar">
                {user.name ? user.name.charAt(0).toUpperCase() : "U"}
              </div>
              <span>{user.name}</span>
            </div>
          </header>

          {activeMenu === "Dashboard" && (
            <section className="dashboard-section">
              <h2 className="text-3xl font-bold text-indigo-600">Dashboard Overview</h2>
              <p>Here is your work summary.</p>
            
              <span className="inline-block mt-2 px-4 py-1 rounded-full bg-indigo-100 text-indigo-700 text-sm font-semibold">Powered by Tailwind ✨</span>
              <p>{backendStatus}</p>

              <div className="stats-grid">
                <div className="stat-card">
                  <h3>Working Hours</h3>
                  <h2>32 hrs</h2>
                  <p>This week</p>
                </div>
                <div className="stat-card">
                  <h3>Upcoming Shifts</h3>
                  <h2>{visibleShifts.length}</h2>
                  <p>Scheduled shifts</p>
                </div>
                <div className="stat-card">
                  <h3>Time Off</h3>
                  <h2>2 days</h2>
                  <p>Available</p>
                </div>
              </div>

              <div className="welcome-card">
                <h2>Hello, {user.name}!</h2>
                <p>
                  Manage your schedule, attendance and work information easily
                  with ShiftFlow.
                </p>
              </div>
            </section>
          )}

          {activeMenu === "My Schedule" && (
            <section className="schedule-section">
              <div className="schedule-heading">
                <div>
                  <h2>My Weekly Schedule</h2>
                  <p>View and manage your upcoming work shifts.</p>
                </div>
              </div>

              {notice && <p className="message notice">{notice}</p>}

              <div className="shift-list">
                {visibleShifts.length === 0 && <p>You have no scheduled shifts.</p>}
                {visibleShifts.map((shift) => (
                  <div
                    className="shift-card"
                    key={shift.id}
                    onClick={() => {
                      setSelectedShift(shift);
                      setConfirmDrop(false);
                    }}
                  >
                    <div>
                      <h3>{shift.day}</h3>
                      <p>{shift.date}</p>
                    </div>
                    <div className="shift-time">
                      <span>Working hours</span>
                      <strong>{shift.time}</strong>
                    </div>
                    <span className="shift-arrow">›</span>
                  </div>
                ))}
              </div>

              {selectedShift && (
                <div className="shift-details">
                  <h2>Shift Details</h2>
                  <p><strong>Day:</strong> {selectedShift.day}</p>
                  <p><strong>Date:</strong> {selectedShift.date}</p>
                  <p><strong>Time:</strong> {selectedShift.time}</p>

                  {confirmDrop ? (
                    <div className="confirm-box">
                      <p>
                        A je i sigurt qe deshiron ta heqesh turnin e{" "}
                        <strong>{selectedShift.day}</strong>?
                      </p>
                      <div className="shift-actions">
                        <button className="drop-button" onClick={handleDropShift}>
                          Po, hiqe
                        </button>
                        <button className="close-button" onClick={() => setConfirmDrop(false)}>
                          Anulo
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="shift-actions">
                      <button className="drop-button" onClick={() => setConfirmDrop(true)}>
                        Drop Shift
                      </button>
                      <button className="exchange-button" onClick={handleExchangeShift}>
                        Shift Exchange
                      </button>
                      <button className="close-button" onClick={() => setSelectedShift(null)}>
                        Close
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="content-card">
                <h2>Dropped Shifts</h2>
                <p>Shifts offered to coworkers.</p>

                {dropRequests.length === 0 ? (
                  <p>No dropped shifts yet.</p>
                ) : (
                  dropRequests.map((request) => (
                    <div className="stat-card" key={request.id}>
                      <h3>{request.employee_name}</h3>
                      <p><strong>Date:</strong> {request.shift_date}</p>
                      <p><strong>Shift:</strong> {request.current_shift}</p>
                      <p><strong>Status:</strong> Offered to coworkers</p>

                      {request.employee_name === myName && (
                        <div className="shift-actions">
                          <button className="close-button" onClick={() => handleUndoDrop(request)}>
                            Undo
                          </button>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="content-card">
                <h2>Shift Exchange Requests</h2>

                {shiftRequests.length === 0 ? (
                  <p>No shift exchange requests yet.</p>
                ) : (
                  shiftRequests.map((request) => (
                    <div className="stat-card" key={request.id}>
                      <h3>{request.employee_name}</h3>
                      <p><strong>Date:</strong> {request.shift_date}</p>
                      <p><strong>Current Shift:</strong> {request.current_shift}</p>
                      <p><strong>Requested Shift:</strong> {request.requested_shift}</p>
                      <p><strong>Status:</strong> {request.status}</p>

                      {request.status === "Pending" && (
                        <div className="shift-actions">
                          <button
                            className="drop-button"
                            disabled={chainLoading === request.id}
                            onClick={() => updateRequestStatus(request, "Approved")}
                          >
                            {chainLoading === request.id ? "Duke u ruajtur..." : "Approve"}
                          </button>
                          <button
                            className="exchange-button"
                            disabled={chainLoading === request.id}
                            onClick={() => updateRequestStatus(request, "Rejected")}
                          >
                            Reject
                          </button>
                        </div>
                      )}

                      {txHashes[request.id] && (
                        <p>
                          <strong>Blockchain:</strong>{" "}
                          <a
                            href={`https://amoy.polygonscan.com/tx/${txHashes[request.id]}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Shiko transaksionin
                          </a>
                        </p>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          )}

          {activeMenu === "Attendance" && (
            <section className="content-card">
              <h2>Attendance Tracking</h2>
              <p>Record your working hours using the buttons below.</p>

              <div className="stats-grid">
                <div className="stat-card">
                  <h3>Clock In</h3>
                  <h2>{clockIn || "--:--"}</h2>
                  <p>Work starting time</p>
                </div>
                <div className="stat-card">
                  <h3>Clock Out</h3>
                  <h2>{clockOut || "--:--"}</h2>
                  <p>Work finishing time</p>
                </div>
              </div>

              <div className="shift-actions">
                <button
                  className="drop-button"
                  onClick={handleClockIn}
                  disabled={!!clockIn && !clockOut}
                >
                  Clock In
                </button>
                <button
                  className="exchange-button"
                  onClick={handleClockOut}
                  disabled={!clockIn || !!clockOut}
                >
                  Clock Out
                </button>
              </div>

              {clockIn && !clockOut && (
                <p className="message">You are currently clocked in. Have a productive day!</p>
              )}
              {clockIn && clockOut && (
                <p className="message">Your attendance for this session has been completed.</p>
              )}
              {!clockIn && (
                <p className="message">You have not started your work session yet.</p>
              )}
            </section>
          )}

          {activeMenu === "Time Off" && (
            <section className="content-card">
              <h2>Time Off</h2>
              <p>Manage your vacation and leave requests.</p>
              <button onClick={() => alert("Your time off request has been created!")}>
                Request Time Off
              </button>
            </section>
          )}

          {activeMenu === "My Payslip" && (
            <section className="content-card">
              <h2>My Payslip</h2>
              <p>View your salary and payment information.</p>
              <div className="stat-card">
                <h3>Monthly Salary</h3>
                <h2>€1,000</h2>
                <p>Example salary information</p>
              </div>
            </section>
          )}

          {activeMenu === "Notifications" && (
            <section className="content-card">
              <h2>Notifications</h2>
              <p>You have no new notifications.</p>
            </section>
          )}

          {activeMenu === "My Profile" && (
            <section className="content-card">
              <h2>My Profile</h2>
              <p><strong>Name:</strong> {user.name}</p>
              <p><strong>Email:</strong> {user.email}</p>
            </section>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h1 className="auth-logo">ShiftFlow</h1>
        <p className="auth-subtitle">Workforce Management System</p>

        <div className="auth-tabs">
          <button
            className={page === "login" ? "tab active-tab" : "tab"}
            onClick={() => {
              setPage("login");
              setMessage("");
            }}
          >
            Sign In
          </button>
          <button
            className={page === "signup" ? "tab active-tab" : "tab"}
            onClick={() => {
              setPage("signup");
              setMessage("");
            }}
          >
            Sign Up
          </button>
        </div>

        {page === "login" ? (
          <form onSubmit={handleLogin}>
            <h2>Welcome Back</h2>
            <p>Sign in to your account</p>

            <label>Email</label>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={form.email}
              onChange={handleChange}
            />

            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
            />

            <button type="submit" className="auth-submit">
              Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignUp}>
            <h2>Create Account</h2>
            <p>Register to get started</p>

            <label>Full Name</label>
            <input
              type="text"
              name="name"
              placeholder="Enter your full name"
              value={form.name}
              onChange={handleChange}
            />

            <label>Email</label>
            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={form.email}
              onChange={handleChange}
            />

            <label>Password</label>
            <input
              type="password"
              name="password"
              placeholder="Create a password"
              value={form.password}
              onChange={handleChange}
            />

            <button type="submit" className="auth-submit">
              Create Account
            </button>
          </form>
        )}

        {message && <p className="message">{message}</p>}
      </div>
    </div>
  );
}

export default App;
