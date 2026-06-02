import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";

export const Route = createFileRoute("/auth/login")({ component: Login });

function Login() {
  const nav = useNavigate();
  const [mobile, setMobile] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{10}$/.test(mobile)) { setErr("Enter a valid 10-digit mobile number"); return; }
    setErr(""); setLoading(true);
    setTimeout(() => nav({ to: "/auth/otp", search: { type: "login", mobile } }), 1200);
  };

  return (
    <AuthShell>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Welcome back 👋</h1>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 24 }}>Login to your account</p>
      <form onSubmit={submit}>
        <label className="ag-label">Mobile Number</label>
        <div style={{ display: "flex", border: "1px solid var(--border-soft)", borderRadius: 10, overflow: "hidden", marginBottom: err ? 4 : 16 }}>
          <span style={{ padding: "14px 12px", background: "var(--surface-2)", borderRight: "1px solid var(--border-soft)", fontSize: 15, fontWeight: 600 }}>🇮🇳 +91</span>
          <input
            type="tel" inputMode="numeric" maxLength={10}
            placeholder="Enter mobile number"
            value={mobile}
            onChange={e => setMobile(e.target.value.replace(/\D/g, ""))}
            style={{ flex: 1, border: "none", padding: 14, fontSize: 15, outline: "none", fontFamily: "inherit" }}
          />
        </div>
        {err && <div style={{ color: "var(--error)", fontSize: 12, marginBottom: 12 }}>{err}</div>}
        <button type="submit" disabled={loading} className="ag-btn-primary" style={{ height: 52 }}>
          {loading ? <><span className="ag-spinner" /> Sending OTP...</> : "Send OTP"}
        </button>
      </form>
      <p style={{ textAlign: "center", marginTop: 20, fontSize: 14, color: "var(--text-secondary)" }}>
        Don't have an account? <Link to="/auth/register" style={{ color: "var(--brand-primary)", fontWeight: 700 }}>Register</Link>
      </p>
    </AuthShell>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ textAlign: "center", marginBottom: 24 }}>
        <div style={{ fontSize: 32, fontWeight: 800, color: "var(--brand-primary)", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          🚚 Aglogi
        </div>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 4 }}>Move anything, anywhere.</p>
      </div>
      <div style={{ width: "100%", maxWidth: 420, padding: 28, background: "#fff", borderRadius: 16, boxShadow: "0 8px 24px rgba(0,0,0,0.06)" }}>
        {children}
      </div>
    </div>
  );
}