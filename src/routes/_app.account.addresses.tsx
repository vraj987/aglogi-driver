import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { FiArrowLeft, FiEdit2, FiTrash2, FiHeart } from "react-icons/fi";
import { MOCK_ADDRESSES, type SavedAddress } from "@/data/mockData";

export const Route = createFileRoute("/_app/account/addresses")({ component: Addresses });

function Addresses() {
  const nav = useNavigate();
  const [list, setList] = useState<SavedAddress[]>(MOCK_ADDRESSES);

  return (
    <div className="ag-fade-in">
      <div style={{ background: "#fff", padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <button onClick={() => nav({ to: "/account" })} style={{ background: "transparent", border: "none", cursor: "pointer" }}><FiArrowLeft size={22} /></button>
          <h1 style={{ fontSize: 20, fontWeight: 800 }}>Saved Addresses</h1>
        </div>
        <button className="ag-btn-outline" style={{ padding: "8px 14px", borderRadius: 8 }}>+ Add</button>
      </div>
      <div style={{ padding: 16 }}>
        {list.length === 0 ? (
          <div style={{ textAlign: "center", padding: 40, color: "var(--text-secondary)" }}>📍 No saved addresses</div>
        ) : list.map(a => (
          <div key={a.id} className="ag-card" style={{ marginBottom: 12 }}>
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-2)", display: "grid", placeItems: "center" }}>
                <FiHeart fill="black" color="black" />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{a.label}</div>
                <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>{a.personName} · {a.personPhone}</div>
              </div>
            </div>
            <div style={{ background: "var(--surface-2)", padding: 12, borderRadius: 10, margin: "12px 0", fontSize: 13 }}>
              {a.houseApt && <div style={{ color: "var(--text-secondary)" }}>House/Apartment: {a.houseApt}</div>}
              <div style={{ color: "var(--text-secondary)" }}>{a.fullAddress}</div>
            </div>
            <div style={{ display: "flex", borderTop: "1px solid var(--border-soft)", paddingTop: 8 }}>
              <button style={{ flex: 1, background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, padding: 8, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><FiEdit2 /> Edit</button>
              <div style={{ width: 1, background: "var(--border-soft)" }} />
              <button onClick={() => setList(l => l.filter(x => x.id !== a.id))} style={{ flex: 1, background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, padding: 8, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><FiTrash2 /> Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}