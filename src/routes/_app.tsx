// src/routes/_app.tsx
import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { getUser, saveUser } from "@/lib/auth-store";
import { DEFAULT_USER } from "@/data/mockData";
import { useDriverLocationTracking } from "@/hooks/useDriverLocationTracking";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app")({
  component: AppLayout,
});

function AppLayout() {
  const [ready, setReady] = useState(false);
  const user = useUser();
  const isDriver = !!user?.driverId;
  const isDriverOnline = isDriver && user?.driver_status === "Online";

  // Global location tracking – runs only for online drivers, on every page
  const { lastSent, error } = useDriverLocationTracking();

  useEffect(() => {
    const u = getUser();
    if (!u) {
      // Ensure DEFAULT_USER has driver_status field
      const defaultUser = { ...DEFAULT_USER, driver_status: "Offline" };
      setTimeout(() => { saveUser(defaultUser); setReady(true); }, 300);
    } else {
      // Ensure existing user has driver_status (fallback)
      if (u.driver_status === undefined) {
        saveUser({ ...u, driver_status: "Offline" });
      }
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

  return (
    <>
      {/* Global status bar for driver location (optional) */}
      {isDriverOnline && (
        <div style={{
          position: "fixed", bottom: 0, left: 0, right: 0,
          background: error ? "#EF4444" : "#10B981",
          color: "#fff", fontSize: 12, textAlign: "center",
          padding: "4px", zIndex: 9999, pointerEvents: "none"
        }}>
          {error ? error : `📍 Location active – last sent ${lastSent?.toLocaleTimeString() || "waiting…"}`}
        </div>
      )}
      <AppShell>
        <Outlet />
      </AppShell>
    </>
  );
}