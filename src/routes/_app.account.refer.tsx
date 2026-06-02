import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FiArrowLeft, FiCopy, FiShare2 } from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/account/refer")({ component: Refer });

function Refer() {
  const nav = useNavigate();
  const user = useUser();
  const copy = () => navigator.clipboard?.writeText(user?.referralCode || "");

  return (
    <div className="ag-fade-in" style={{ background: "var(--brand-primary)", minHeight: "100vh", color: "#fff" }}>
      <div style={{ display: "flex", padding: 16, justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={() => nav({ to: "/account" })} style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}><FiArrowLeft size={22} /></button>
        <button style={{ background: "transparent", border: "1px solid rgba(255,255,255,0.4)", color: "#fff", padding: "8px 16px", borderRadius: 8, fontWeight: 700, cursor: "pointer" }}>Learn More</button>
      </div>

      <div style={{ textAlign: "center", padding: "20px 24px" }}>
        <h1 style={{ fontSize: 32, fontWeight: 800, lineHeight: 1.2 }}>Invite your friends &<br />Earn upto ₹200</h1>
        <div style={{ fontSize: 100, margin: "24px 0" }}>🧑‍💼💸</div>
        <div style={{ background: "rgba(0,0,0,0.4)", borderRadius: 16, padding: 20, display: "flex", justifyContent: "space-around" }}>
          <div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>{user?.referralCount ?? 0}</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>Referrals</div>
          </div>
          <div style={{ width: 1, background: "rgba(255,255,255,0.3)" }} />
          <div>
            <div style={{ fontSize: 28, fontWeight: 800 }}>₹{user?.referralEarnings ?? 0}</div>
            <div style={{ fontSize: 13, opacity: 0.85 }}>Earnings</div>
          </div>
        </div>
      </div>

      <div style={{ background: "#fff", color: "var(--text-main)", borderRadius: "20px 20px 0 0", padding: 20, marginTop: 12 }}>
        <h2 style={{ color: "var(--text-secondary)", fontWeight: 700, marginBottom: 16 }}>How it works?</h2>
        <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
          <div style={{ width: 32, height: 32, borderRadius: "50%", background: "var(--accent-orange)", color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, flexShrink: 0 }}>1</div>
          <div>
            <div style={{ fontWeight: 800 }}>Your friend gets 2 coupons worth 20.0% off upto ₹100.0</div>
            <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>On their 1st and 2nd order</div>
          </div>
        </div>
        <div style={{ background: "var(--surface-2)", padding: 14, borderRadius: 10, display: "flex", alignItems: "center", marginBottom: 16 }}>
          <div style={{ flex: 1, fontWeight: 700 }}>Referral Code : <span style={{ fontFamily: "monospace" }}>{user?.referralCode}</span></div>
          <button onClick={copy} style={{ background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}><FiCopy /> Copy</button>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <button className="ag-btn-outline" style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}><FiShare2 /> Share Code</button>
          <button style={{ flex: 1, background: "#16A34A", color: "#fff", border: "none", borderRadius: 12, padding: 14, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, cursor: "pointer" }}>📱 WhatsApp</button>
        </div>
      </div>
    </div>
  );
}