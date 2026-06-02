import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { FiUser, FiX, FiFileText } from "react-icons/fi";
import { saveUser, useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/account/profile")({ component: Profile });

function Profile() {
  const user = useUser();
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({
    first: user?.firstName || "", last: user?.lastName || "", email: user?.email || "",
    gst: user?.gstNumber || "", company: user?.companyName || "",
  });
  const [loading, setLoading] = useState(false);

  const save = () => {
    setLoading(true);
    setTimeout(() => {
      saveUser({ firstName: f.first, lastName: f.last, email: f.email, gstNumber: f.gst, companyName: f.company });
      setLoading(false); setEdit(false);
    }, 800);
  };

  return (
    <div className="ag-fade-in">
      <div style={{ padding: 16, opacity: edit ? 0.5 : 1, transition: "opacity 0.2s" }}>
        <div className="ag-card">
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-2)", display: "grid", placeItems: "center" }}><FiUser /></div>
            <span style={{ fontWeight: 800, flex: 1 }}>Personal Details</span>
            {/* <button onClick={() => setEdit(true)} style={{ background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, cursor: "pointer" }}>Edit</button> */}
          </div>
          <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-soft)" }}>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{user?.firstName} {user?.lastName}</div>
            <div style={{ color: "var(--text-secondary)", fontSize: 14, margin: "4px 0 12px" }}>{user?.email}</div>
            <span style={{ display: "inline-block", padding: "8px 14px", background: "var(--surface-2)", border: "1px solid var(--border-soft)", borderRadius: 8, fontFamily: "monospace", fontWeight: 700 }}>{user?.mobile}</span>
          </div>
        </div>

        <div className="ag-card" style={{ marginTop: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-2)", display: "grid", placeItems: "center" }}><FiFileText /></div>
            <span style={{ fontWeight: 800, flex: 1 }}>GST Details</span>
            {/* <button onClick={() => setEdit(true)} style={{ background: "transparent", border: "none", color: "var(--brand-primary)", fontWeight: 700, cursor: "pointer" }}>Edit</button> */}
          </div>
          <div style={{ paddingTop: 12, borderTop: "1px solid var(--border-soft)" }}>
            {user?.gstNumber ? (
              <>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Company</div>
                <div style={{ fontWeight: 700, marginBottom: 8 }}>{user?.companyName || "—"}</div>
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>GSTIN</div>
                <div style={{ fontWeight: 700, fontFamily: "monospace" }}>{user.gstNumber}</div>
              </>
            ) : (
              <div style={{ color: "var(--text-secondary)", fontSize: 14 }}>No GST details added yet.</div>
            )}
          </div>
        </div>
      </div>

      {edit && (
        <>
          <div onClick={() => setEdit(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 60 }} />
          <button onClick={() => setEdit(false)} style={{ position: "fixed", right: 16, bottom: 16, width: 40, height: 40, borderRadius: "50%", background: "#fff", border: "none", display: "grid", placeItems: "center", boxShadow: "0 2px 8px rgba(0,0,0,0.2)", zIndex: 70, cursor: "pointer" }}><FiX /></button>
          <div className="ag-sheet" style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#fff", borderRadius: "20px 20px 0 0", padding: 24, zIndex: 65, maxHeight: "85vh", overflowY: "auto" }}>
            <h2 style={{ fontWeight: 800, fontSize: 18, marginBottom: 16 }}>Edit Profile</h2>
            <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
              <div style={{ flex: 1 }}>
                <label className="ag-label">First Name</label>
                <input className="ag-input" value={f.first} onChange={e => setF({ ...f, first: e.target.value })} />
              </div>
              <div style={{ flex: 1 }}>
                <label className="ag-label">Last Name</label>
                <input className="ag-input" value={f.last} onChange={e => setF({ ...f, last: e.target.value })} />
              </div>
            </div>
            <div style={{ marginBottom: 4 }}>
              <label className="ag-label">Mobile number</label>
              <input className="ag-input" value={user?.mobile} disabled style={{ background: "var(--surface-2)", color: "var(--text-secondary)" }} />
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)", marginBottom: 12 }}>Cannot be changed.</div>
            <div style={{ marginBottom: 16 }}>
              <label className="ag-label">Email Address</label>
              <input className="ag-input" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
            </div>
            <div style={{ borderTop: "1px solid var(--border-soft)", paddingTop: 16, marginBottom: 12 }}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 8 }}>GST Details (optional)</div>
              <div style={{ marginBottom: 12 }}>
                <label className="ag-label">Company Name</label>
                <input className="ag-input" value={f.company} onChange={e => setF({ ...f, company: e.target.value })} placeholder="e.g. Acme Pvt Ltd" />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label className="ag-label">GSTIN</label>
                <input className="ag-input" value={f.gst} onChange={e => setF({ ...f, gst: e.target.value.toUpperCase() })} placeholder="15-digit GSTIN" maxLength={15} style={{ fontFamily: "monospace" }} />
              </div>
            </div>
            <button onClick={save} disabled={loading} className="ag-btn-primary" style={{ height: 52 }}>{loading ? <><span className="ag-spinner" /> Saving...</> : "Confirm"}</button>
          </div>
        </>
      )}
    </div>
  );
}