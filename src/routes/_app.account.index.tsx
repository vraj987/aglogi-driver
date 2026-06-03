import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
  FiChevronRight,
  FiPlus,
  FiHome,
  FiHelpCircle,
  FiFileText,
  FiLogOut,
  FiTrash2,
  FiFacebook,
  FiInstagram,
  FiTwitter,
  FiLinkedin,
  FiShield,
  FiTruck,
  FiCreditCard,
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";
import { resetBooking } from "@/lib/booking-store";

export const Route = createFileRoute("/_app/account/")({ component: Account });

const TAB_PATHS = ["/", "/orders", "/transactions", "/account"];

function Account() {
  const nav = useNavigate();
  const user = useUser();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const go = (to: string) => () => nav({ to: to as never });

  const handleLogout = async () => {
    try {
      // Clear all localStorage data
      localStorage.clear();

      // Clear all sessionStorage data
      sessionStorage.clear();

      // Clear booking store
      resetBooking();

      // Clear any cookies if needed
      document.cookie.split(";").forEach(function (c) {
        document.cookie = c.replace(/^ +/, "").replace(/=.*/, "=;expires=" + new Date().toUTCString() + ";path=/");
      });

      // Redirect to login/blank page
      window.location.href = "/logout";
    } catch (error) {
      console.error("Logout error:", error);
      window.location.href = "/logout";
    }
  };

  const handleDeleteAccount = async () => {
    try {
      // API call to delete account
      const response = await fetch(`${import.meta.env.VITE_API_URL}delete_account.php`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user_id: user?.id,
          company_id: import.meta.env.VITE_COMPANY_ID,
        }),
      });

      const result = await response.json();

      if (result.status === "1") {
        // Clear all data
        localStorage.clear();
        sessionStorage.clear();
        resetBooking();

        // Redirect to signup page
        window.location.href = "/signup";
      } else {
        alert(result.error || "Failed to delete account");
      }
    } catch (error) {
      console.error("Delete account error:", error);
      alert("Failed to delete account. Please try again.");
    }
  };

  // Modal Component
  const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message }: any) => {
    if (!isOpen) return null;

    return (
      <div style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(0,0,0,0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}>
        <div style={{
          background: "#fff",
          borderRadius: 20,
          padding: 24,
          width: "90%",
          maxWidth: 320,
          textAlign: "center",
        }}>
          <div style={{ fontSize: 20, fontWeight: 800, marginBottom: 12 }}>{title}</div>
          <div style={{ fontSize: 14, color: "#6b7280", marginBottom: 20 }}>{message}</div>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={onClose}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 10,
                border: "1px solid #e5e7eb",
                background: "#fff",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 10,
                border: "none",
                background: title === "Logout" ? "#2F50FF" : "#DC2626",
                color: "#fff",
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              Yes
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <ConfirmModal
        isOpen={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
        title="Logout"
        message="Are you sure you want to logout?"
      />

      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={handleDeleteAccount}
        title="Delete Account"
        message="Are you sure you want to delete your account? This action cannot be undone."
      />

      <div className="ag-fade-in" style={{ padding: "0 0 24px" }}>
        <div style={{ background: "#fff", padding: 20, position: "relative" }}>
          {/* <button onClick={() => nav({ to: "/account/profile" })} style={{ position: "absolute", top: 16, right: 16, color: "var(--brand-primary)", background: "transparent", border: "none", fontWeight: 700, cursor: "pointer" }}>View ›</button> */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            <div style={{ width: 60, height: 60, borderRadius: "50%", background: "var(--surface-2)", display: "grid", placeItems: "center", fontSize: 20, fontWeight: 800, color: "var(--brand-primary)" }}>
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </div>
            <div style={{ fontWeight: 800, fontSize: 20 }}>{user?.firstName} {user?.lastName}</div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              {user?.mobile}
              {/* {!user?.emailVerified && <span style={{ color: "var(--brand-primary)", fontWeight: 700, marginLeft: 4 }}>Verify</span>} */}
            </div>
            {/* <button className="ag-btn-outline" style={{ padding: "8px 18px", borderRadius: 20, marginTop: 4 }}>+ Add GST Details</button> */}
          </div>
        </div>

        {/* <Section>
          <Item icon={<FiHeart fill="currentColor" />} label="Saved Addresses" onClick={go("/account/addresses")} />
          <Item icon={<FiFileText />} label="GST Details" right={<button className="ag-btn-outline" style={{ padding: "4px 10px", borderRadius: 16, fontSize: 12 }}>+ Add GSTIN</button>} />
        </Section> */}

        {/* <Section>
          <Item icon={<FiGift />} label="Refer and earn ₹200" right={<button onClick={go("/account/refer")} className="ag-btn-outline" style={{ padding: "4px 10px", borderRadius: 16, fontSize: 12 }}>Invite</button>} onClick={go("/account/refer")} />
        </Section> */}

        <Section>
          <Item
            icon={<FiHome />}
            label="Home"
            onClick={() => window.location.href = "/"}
          />

          <Item
            icon={<FiTruck />}
            label="My Orders"
            onClick={() => window.location.href = "/orders"}
          />

          <Item
            icon={<FiPlus  />}
            label="Add Withdrawal Request"
            onClick={() => window.location.href = "/booking/step1"}
          />
          
          <Item
            icon={<FiCreditCard />}
            label="Transactions"
            onClick={() => window.location.href = "/transactions"}
          />


        </Section>

        <Section>
          <Item
            icon={<FiHelpCircle />}
            label="Help & Support"
            onClick={go("/account/support")}
          />

          <Item
            icon={<FiFileText />}
            label="Terms & Conditions"
            onClick={() => window.location.href = "/account/terms"}
          />

          <Item
            icon={<FiShield />}
            label="Privacy Policy"
            onClick={() => window.location.href = "/account/privacy"}
          />
        </Section>

        <Section>
          <Item
            icon={<FiLogOut />}
            label="Logout"
            onClick={() => setShowLogoutConfirm(true)}
          />

          {/* <Item
            icon={<FiTrash2 />}
            label="Delete Account"
            onClick={() => setShowDeleteConfirm(true)}
            style={{ color: "#DC2626" }}
          /> */}
        </Section>


        {/* Footer Section */}
        <div style={{ marginTop: 32, padding: "20px 16px", textAlign: "center", borderTop: "1px solid var(--border-soft)" }}>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 16 }}>
            App version 1.0.0.1
          </div>

          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginBottom: 12 }}>
            Developed by{' '}
            <a
              href="https://bitsinfotech.in/"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                color: "var(--brand-primary)",
                textDecoration: "none",
                fontWeight: 600
              }}
            >
              Bits Infotech
            </a>
          </div>

          <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 16 }}>
            <a
              href="https://facebook.com/bitsinfotech"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#1877F2", fontSize: 20, textDecoration: "none" }}
            >
              <FiFacebook />
            </a>
            <a
              href="https://instagram.com/bitsinfotech"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#E4405F", fontSize: 20, textDecoration: "none" }}
            >
              <FiInstagram />
            </a>
            <a
              href="https://twitter.com/bitsinfotech"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#1DA1F2", fontSize: 20, textDecoration: "none" }}
            >
              <FiTwitter />
            </a>
            <a
              href="https://linkedin.com/company/bitsinfotech"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "#0077B5", fontSize: 20, textDecoration: "none" }}
            >
              <FiLinkedin />
            </a>
          </div>
        </div>
      </div>
    </>
  );
}

function Section({ children }: { children: React.ReactNode }) {
  return <div className="ag-card" style={{ margin: "12px 16px 0", padding: 0, overflow: "hidden" }}>{children}</div>;
}

function Item({ icon, label, sublabel, right, onClick, style }: { icon: React.ReactNode; label: string; sublabel?: string; right?: React.ReactNode; onClick?: () => void; style?: React.CSSProperties }) {
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "14px 16px",
        background: "transparent",
        border: "none",
        borderBottom: "1px solid var(--border-soft)",
        cursor: "pointer",
        textAlign: "left",
        ...style
      }}
    >
      <div style={{ width: 40, height: 40, borderRadius: 10, background: "var(--surface-2)", display: "grid", placeItems: "center", color: style?.color ? style.color : "inherit" }}>
        {icon}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700, fontSize: 15, color: style?.color ? style.color : "inherit" }}>{label}</div>
        {sublabel && <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{sublabel}</div>}
      </div>
      {right}
      <FiChevronRight color="var(--text-light)" />
    </button>
  );
}