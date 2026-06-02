import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { getUser, saveUser } from "@/lib/auth-store";
import { DEFAULT_USER } from "@/data/mockData";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Auto "login" via mock API - simulate a single GET that returns the user
    const u = getUser();
    if (!u) {
      // simulate api delay
      setTimeout(() => { saveUser(DEFAULT_USER); setReady(true); }, 300);
    } else {
      setReady(true);
    }
  }, []);
  if (!ready) {
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "var(--bg-app)" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 32, fontWeight: 800, color: "var(--brand-primary)" }}>🚚 Aglogi</div>
          <div style={{ marginTop: 12, color: "var(--text-secondary)", fontSize: 13 }}>Loading...</div>
        </div>
      </div>
    );
  }
  return <AppShell><Outlet /></AppShell>;
}