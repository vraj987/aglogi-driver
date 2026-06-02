import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { AuthShell } from "./auth.login";
import { loginWithMobile, saveUser } from "@/lib/auth-store";

interface OtpSearch { type?: "login" | "register"; mobile?: string; first?: string; last?: string }

export const Route = createFileRoute("/auth/otp")({
  validateSearch: (s: Record<string, unknown>): OtpSearch => ({
    type: s.type === "register" ? "register" : "login",
    mobile: typeof s.mobile === "string" ? s.mobile : "",
    first: typeof s.first === "string" ? s.first : undefined,
    last: typeof s.last === "string" ? s.last : undefined,
  }),
  component: OTP,
});

function OTP() {
  const { type, mobile, first, last } = Route.useSearch();
  const nav = useNavigate();
  const [digits, setDigits] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [timer, setTimer] = useState(30);
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  const set = (i: number, v: string) => {
    const c = v.replace(/\D/g, "").slice(-1);
    const next = [...digits]; next[i] = c; setDigits(next);
    if (c && i < 5) refs.current[i + 1]?.focus();
  };

  const handleKey = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
  };

  const verify = () => {
    if (digits.some(d => !d)) return;
    setLoading(true);
    setTimeout(() => {
      if (type === "register" && first && last) {
        saveUser({ firstName: first, lastName: last, mobile: mobile || "" });
      } else {
        loginWithMobile(mobile || "");
      }
      nav({ to: "/", replace: true });
    }, 1200);
  };

  const allFilled = digits.every(d => d);
  useEffect(() => { if (allFilled && !loading) verify(); /* eslint-disable-next-line */ }, [allFilled]);

  const last4 = (mobile || "").slice(-4);

  return (
    <AuthShell>
      <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>Verify OTP</h1>
      <p style={{ fontSize: 14, color: "var(--text-secondary)", marginBottom: 24 }}>We sent a 6-digit code to +91 XXXXXX{last4}</p>
      <div style={{ display: "flex", gap: 8, justifyContent: "space-between", marginBottom: 20 }}>
        {digits.map((d, i) => (
          <input
            key={i} ref={el => { refs.current[i] = el; }}
            value={d} onChange={e => set(i, e.target.value)} onKeyDown={e => handleKey(i, e)}
            inputMode="numeric" maxLength={1}
            style={{
              width: 48, height: 56, textAlign: "center", fontSize: 22, fontWeight: 700,
              border: `2px solid ${d ? "var(--brand-primary)" : "var(--border-soft)"}`,
              borderRadius: 10, background: d ? "#fff" : "var(--surface-2)",
              outline: "none", fontFamily: "inherit",
            }}
          />
        ))}
      </div>
      <button disabled={!allFilled || loading} onClick={verify} className="ag-btn-primary" style={{ height: 52, opacity: allFilled ? 1 : 0.5 }}>
        {loading ? <><span className="ag-spinner" /> Verifying...</> : "Verify OTP"}
      </button>
      <p style={{ textAlign: "center", marginTop: 18, fontSize: 13, color: "var(--text-secondary)" }}>
        {timer > 0 ? `Resend OTP in ${timer}s` : (
          <button onClick={() => setTimer(30)} style={{ background: "none", border: "none", color: "var(--brand-primary)", fontWeight: 700, cursor: "pointer" }}>Resend OTP</button>
        )}
      </p>
    </AuthShell>
  );
}