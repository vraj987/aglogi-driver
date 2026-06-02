import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FiArrowLeft, FiBell, FiPackage, FiCreditCard, FiGift, FiSettings, FiSearch } from "react-icons/fi";
import { MOCK_NOTIFICATIONS, type Notification } from "@/data/mockData";

export const Route = createFileRoute("/_app/notifications")({ component: Notifs });

function Notifs() {
  const nav = useNavigate();
  const [list, setList] = useState<Notification[]>(MOCK_NOTIFICATIONS);
  const [q, setQ] = useState("");
  const filtered = list.filter(n => n.title.toLowerCase().includes(q.toLowerCase()) || n.message.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="ag-fade-in">
      <div style={{ background: "#fff", padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button onClick={() => nav({ to: "/" })} style={{ background: "transparent", border: "none", cursor: "pointer" }}><FiArrowLeft size={22} /></button>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Notifications</h1>
        </div>
        <button onClick={() => setList(l => l.map(n => ({ ...n, read: true })))} style={{ background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, cursor: "pointer" }}>Mark all read</button>
      </div>
      <div style={{ padding: 12, background: "#fff", borderBottom: "1px solid var(--border-soft)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, background: "var(--surface-2)", borderRadius: 12, padding: "10px 14px" }}>
          <FiSearch color="var(--text-light)" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search notifications..." style={{ flex: 1, border: "none", background: "transparent", outline: "none", fontFamily: "inherit", fontSize: 14 }} />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 60, textAlign: "center", color: "var(--text-secondary)" }}>
          <FiBell size={48} /><div style={{ marginTop: 8 }}>No notifications yet</div>
        </div>
      ) : filtered.map(n => {
        const icons: Record<string, { c: string; i: React.ReactNode }> = {
          order: { c: "var(--brand-primary)", i: <FiPackage color="#fff" /> },
          payment: { c: "var(--success)", i: <FiCreditCard color="#fff" /> },
          promo: { c: "var(--accent-orange)", i: <FiGift color="#fff" /> },
          system: { c: "var(--text-secondary)", i: <FiSettings color="#fff" /> },
        };
        return (
          <button key={n.id} onClick={() => setList(l => l.map(x => x.id === n.id ? { ...x, read: true } : x))}
            style={{
              width: "100%", textAlign: "left", background: n.read ? "#fff" : "var(--brand-primary-light)",
              borderLeft: n.read ? "4px solid transparent" : "4px solid var(--brand-primary)",
              borderTop: "none", borderRight: "none", borderBottom: "1px solid var(--border-soft)",
              padding: 14, display: "flex", gap: 12, cursor: "pointer",
            }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: icons[n.type].c, display: "grid", placeItems: "center" }}>{icons[n.type].i}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: n.read ? 600 : 800, fontSize: 14, color: n.read ? "var(--text-secondary)" : "var(--text-main)" }}>{n.title}</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 2 }}>{n.message}</div>
              <div style={{ fontSize: 11, color: "var(--text-light)", marginTop: 4 }}>{n.time}</div>
            </div>
            {!n.read && <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent-orange)", marginTop: 8 }} />}
          </button>
        );
      })}
    </div>
  );
}