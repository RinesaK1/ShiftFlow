import { useState } from "react";
import { api } from "../api";

export default function AuthPage({ onAuthenticated, backendOnline }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function switchMode(next) {
    setMode(next);
    setError("");
  }

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (mode === "signup" && form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setLoading(true);
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const body =
        mode === "login" ? { email: form.email, password: form.password } : form;
      const data = await api(path, { method: "POST", body });
      onAuthenticated(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-showcase">
        <h1>
          <span className="logo-mark">S</span> ShiftFlow
        </h1>
        <p className="auth-tagline">
          Workforce scheduling with every approved shift exchange recorded on the Polygon blockchain.
        </p>
        <ul>
          <li>Weekly schedule, drop &amp; exchange shifts</li>
          <li>Clock in / out with full attendance history</li>
          <li>Time off requests and manager approvals</li>
          <li>Tamper-proof exchange log on Polygon Amoy</li>
        </ul>
      </div>

      <div className="auth-card">
        <h2 className="auth-logo">{mode === "login" ? "Welcome back" : "Create your account"}</h2>
        <p className="auth-subtitle">
          {mode === "login" ? "Sign in to continue to ShiftFlow" : "The first account becomes the manager"}
        </p>

        <div className="auth-tabs">
          <button className={mode === "login" ? "tab active-tab" : "tab"} onClick={() => switchMode("login")}>
            Sign In
          </button>
          <button className={mode === "signup" ? "tab active-tab" : "tab"} onClick={() => switchMode("signup")}>
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <>
              <label htmlFor="name">Full name</label>
              <input id="name" name="name" placeholder="e.g. Arta Krasniqi" value={form.name} onChange={handleChange} required />
            </>
          )}

          <label htmlFor="email">Email</label>
          <input id="email" type="email" name="email" placeholder="you@company.com" value={form.email} onChange={handleChange} required autoComplete="email" />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            name="password"
            placeholder={mode === "login" ? "Your password" : "At least 6 characters"}
            value={form.password}
            onChange={handleChange}
            required
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="auth-submit" disabled={loading}>
            {loading ? "Please wait…" : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>

        {backendOnline === false && (
          <p className="form-error">The server is not reachable. Start the backend with <code>npm start</code> in the server folder.</p>
        )}
      </div>
    </div>
  );
}
