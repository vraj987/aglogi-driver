/**
 * logout.tsx
 */

import { createFileRoute } from "@tanstack/react-router";
import { clearUser } from "@/lib/auth-store";
import { useEffect } from "react";

export const Route = createFileRoute("/logout")({ component: LogoutPage });

function LogoutPage() {
  useEffect(() => {
    clearUser();
  }, []);

  const handleLogin = () => {
    // add your login action here
    console.log("Login clicked");
  };

  return (
    <div style={styles.wrap}>
      <div style={styles.card}>
        {/* Icon */}
        <div style={styles.iconCircle}>
          <svg
            width="32"
            height="32"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#DC2626"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>

        <h1 style={styles.title}>Session Expired</h1>

        <p style={styles.body}>
          Your session is no longer active. Please close this window and reopen
          the app to continue.
        </p>

        {/* Login Button */}
        <button style={styles.button} onClick={handleLogin}>
          Click Here To Login
        </button>

        <div style={styles.divider} />

        <p style={styles.hint}>
          If this keeps happening, please contact support.
        </p>
      </div>

      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  wrap: {
    minHeight: "100dvh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#f8fafc",
    padding: 24,
    animation: "fadeUp 0.35s ease",
  },
  card: {
    background: "#fff",
    borderRadius: 24,
    padding: "36px 28px",
    textAlign: "center",
    maxWidth: 340,
    width: "100%",
    boxShadow: "0 4px 32px rgba(0,0,0,0.08)",
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: "50%",
    background: "#FEF2F2",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 20px",
  },
  title: {
    fontSize: 22,
    fontWeight: 800,
    color: "#111827",
    marginBottom: 12,
  },
  body: {
    fontSize: 14,
    color: "#374151",
    lineHeight: 1.65,
    marginBottom: 20,
  },
  button: {
    width: "100%",
    padding: "12px 16px",
    borderRadius: 12,
    border: "none",
    background: "#2563EB",
    color: "#fff",
    fontSize: 14,
    fontWeight: 600,
    cursor: "pointer",
    marginBottom: 20,
  },
  divider: {
    height: 1,
    background: "#f1f5f9",
    margin: "0 0 16px",
  },
  hint: {
    fontSize: 13,
    color: "#9ca3af",
    lineHeight: 1.5,
  },
};