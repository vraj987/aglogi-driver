import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AuthShell } from "./auth.login";

export const Route = createFileRoute("/auth/register")({ component: Register });

function Register() {
  const nav = useNavigate();
  const [f, setF] = useState({ first: "", last: "", mobile: "", address: "", pincode: "" });
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!f.first.trim()) errs.first = "Required";
    if (!f.last.trim()) errs.last = "Required";
    if (!/^\d{10}$/.test(f.mobile)) errs.mobile = "10-digit mobile required";
    if (!f.address.trim()) errs.address = "Required";
    if (!/^\d{6}$/.test(f.pincode)) errs.pincode = "6-digit pincode required";
    setErr(errs);
    if (Object.keys(errs).length || !agree) return;
    setLoading(true);
    setTimeout(() => nav({ to: "/auth/otp", search: { type: "register", mobile: f.mobile, first: f.first, last: f.last } }), 1200);
  };

  const fld = (k: keyof typeof f, label: string, opts: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div style={{ marginBottom: 14 }}>
      <label className="ag-label">{label}</label>
      <input className="ag-input" value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...opts} />
      {err[k] && <div style={{ color: "var(--error)", fontSize: 12, marginTop: 4 }}>{err[k]}</div>}
    </div>
  );

  return (
    <AuthShell>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Create Account</h1>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 20 }}>Join Aglogi today</p>
      <form onSubmit={submit}>
        {fld("first", "First Name", { placeholder: "First name" })}
        {fld("last", "Last Name", { placeholder: "Last name" })}
        <div style={{ marginBottom: 14 }}>
          <label className="ag-label">Mobile Number</label>
          <div style={{ display: "flex", border: "1px solid var(--border-soft)", borderRadius: 10, overflow: "hidden" }}>
            <span style={{ padding: "14px 12px", background: "var(--surface-2)", borderRight: "1px solid var(--border-soft)", fontSize: 15, fontWeight: 600 }}>🇮🇳 +91</span>
            <input type="tel" inputMode="numeric" maxLength={10} value={f.mobile}
              onChange={e => setF({ ...f, mobile: e.target.value.replace(/\D/g, "") })}
              placeholder="10-digit mobile" style={{ flex: 1, border: "none", padding: 14, fontSize: 15, outline: "none", fontFamily: "inherit" }} />
          </div>
          {err.mobile && <div style={{ color: "var(--error)", fontSize: 12, marginTop: 4 }}>{err.mobile}</div>}
        </div>
        <div style={{ marginBottom: 14 }}>
          <label className="ag-label">Full Address</label>
          <textarea className="ag-input" rows={3} value={f.address} onChange={e => setF({ ...f, address: e.target.value })} placeholder="Your full address" />
          {err.address && <div style={{ color: "var(--error)", fontSize: 12, marginTop: 4 }}>{err.address}</div>}
        </div>
        {fld("pincode", "Pincode", { placeholder: "6-digit pincode", inputMode: "numeric", maxLength: 6 })}
        <label style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13, color: "var(--text-secondary)", margin: "12px 0 18px", cursor: "pointer" }}>
          <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} style={{ marginTop: 3 }} />
          <span>I agree to Terms & Conditions and Privacy Policy</span>
        </label>
        <button type="submit" disabled={!agree || loading} className="ag-btn-primary" style={{ height: 52, background: agree ? "var(--brand-primary)" : "#cbd5e1" }}>
          {loading ? <><span className="ag-spinner" /> Sending...</> : "Send OTP"}
        </button>
      </form>
      <p style={{ textAlign: "center", marginTop: 20, fontSize: 14, color: "var(--text-secondary)" }}>
        Already have account? <Link to="/auth/login" style={{ color: "var(--brand-primary)", fontWeight: 700 }}>Login</Link>
      </p>
    </AuthShell>
  );
}