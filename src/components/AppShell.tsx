import { Link, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import {
  FiHome,
  FiList,
  FiUser,
  FiPlus,
  FiArrowLeft,
  FiLogOut,
  FiCreditCard,
  FiPackage,
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";
import { MOCK_NOTIFICATIONS } from "@/data/mockData";
import { createContext, useContext, useState, ReactNode } from "react";

// ---------- Context for dynamic title ----------
interface TitleContextType {
  title: string;
  setTitle: (title: string) => void;
}

const TitleContext = createContext<TitleContextType | undefined>(undefined);

export const useTitle = () => {
  const context = useContext(TitleContext);
  if (!context) throw new Error("useTitle must be used within TitleProvider");
  return context;
};

function TitleProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState("");
  return (
    <TitleContext.Provider value={{ title, setTitle }}>
      {children}
    </TitleContext.Provider>
  );
}
// ----------------------------------------------

const TAB_PATHS = ["/", "/orders", "/booking/step1", "/account", "/logout"];
const HIDE_FOOTER_PATHS = ["/booking/step2"];
// Paths that should show only the title (no back button, no logo)
const TITLE_ONLY_PATHS = ["/transactions", "/orders", "/booking/step1"];

function getStaticPageTitle(path: string): string {
  if (path === "/") return "Home";
  if (path === "/orders") return "My Deliveries";
  if (path.startsWith("/orders/") && path.endsWith("/track")) return "Track Order";
  if (path.startsWith("/orders/")) return "Order Details";
  if (path === "/notifications") return "Notifications";
  if (path === "/transactions") return "My Transactions List";
  if (path === "/account") return "Account";
  if (path === "/account/profile") return "Profile Details";
  if (path === "/account/addresses") return "Saved Addresses";
  if (path === "/account/refer") return "Refer & Earn";
  if (path === "/booking/step1") return "Add Withdrawal Request";
  if (path === "/booking/step2") return "Choose Vehicle";
  if (path === "/account/privacy") return "Privacy Policy";
  if (path === "/account/terms") return "Terms & Conditions";
  return "";
}

function isTabPath(path: string): boolean {
  return TAB_PATHS.includes(path);
}

function shouldHideFooter(path: string): boolean {
  // Hide footer for booking step2 OR any order detail/track page (but not the main /orders list)
  if (HIDE_FOOTER_PATHS.includes(path)) return true;
  if (path.startsWith("/orders/") && path !== "/orders") return true;
  return false;
}

function isTitleOnlyPath(path: string): boolean {
  return TITLE_ONLY_PATHS.includes(path);
}

// Determine where the back button should go (instead of history.back)
function getBackTarget(path: string): string | null {
  // For order detail or track pages, go to orders list
  if (path.startsWith("/orders/") && path !== "/orders") {
    return "/orders";
  }
  // For other pages, use normal history back
  return null;
}

// Inner component that uses the title context
function AppShellContent({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const nav = useNavigate();
  const router = useRouter();
  const { title: dynamicTitle } = useTitle();
  const path = loc.pathname;
  const isTab = isTabPath(path);
  const hideFooter = shouldHideFooter(path);
  const isTitleOnly = isTitleOnlyPath(path);
  const staticTitle = getStaticPageTitle(path);
  const displayTitle = dynamicTitle || staticTitle;

  const showBackButton = !isTitleOnly && !isTab;
  const showLogo = !isTitleOnly && isTab;

  const handleBack = () => {
    const target = getBackTarget(path);
    if (target) {
      nav({ to: target });
    } else {
      try {
        router.history.back();
      } catch {
        nav({ to: "/" });
      }
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-app)" }}>
      <header
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          height: 56,
          background: "#fff",
          display: "flex",
          alignItems: "center",
          justifyContent: isTab && !isTitleOnly ? "center" : "space-between",
          padding: "0 16px",
          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
          zIndex: 50,
        }}
      >
        {/* Left side: logo, back button, or empty spacer */}
        {showLogo && (
          <Link
            to="/"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none" }}
          >
            <img style={{ height: "38px" }} src="https://aghomedecor.in/fmcg_upload/logo/aglogi.png" />
          </Link>
        )}
        {showBackButton && (
          <button
            onClick={handleBack}
            style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-2)", border: "none", display: "grid", placeItems: "center", cursor: "pointer" }}
          >
            <FiArrowLeft size={20} />
          </button>
        )}
        {isTitleOnly && <div style={{ width: 40 }} />} {/* keep symmetry */}

        {/* Centered title (only when appropriate) */}
        {displayTitle && (isTitleOnly || !isTab) && (
          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              textAlign: "center",
              pointerEvents: "none",
              fontSize: 16,
              fontWeight: 800,
              color: "var(--text-main)",
            }}
          >
            {displayTitle}
          </div>
        )}
      </header>

      <main style={{ paddingTop: 56, paddingBottom: hideFooter ? 56 : 96, minHeight: "100vh" }}>
        {children}
      </main>

      {!hideFooter && (
        <nav
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            height: 64,
            background: "#fff",
            borderTop: "1px solid var(--border-soft)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-around",
            zIndex: 50,
            padding: "0 8px",
          }}
        >
          <TabBtn icon={<FiHome size={22} />} label="Home" active={path === "/"} onClick={() => nav({ to: "/" })} />
          <TabBtn icon={<FiPackage size={22} />} label="Orders" active={path.startsWith("/orders")} onClick={() => nav({ to: "/orders" })} />
          <button
            onClick={() => nav({ to: "/booking/step1" })}
            style={{
              width: 56,
              height: 56,
              borderRadius: "50%",
              background: "var(--brand-primary)",
              color: "#fff",
              border: "none",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 4px 12px rgba(47,80,255,0.4)",
              marginBottom: 30,
              cursor: "pointer",
            }}
          >
            <FiPlus size={28} />
          </button>
          <TabBtn icon={<FiCreditCard size={22} />} label="Transaction" active={path.startsWith("/transactions")} onClick={() => nav({ to: "/transactions" })} />
          <TabBtn icon={<FiUser size={22} />} label="Profile" active={path.startsWith("account")} onClick={() => nav({ to: "/account" })} />
        </nav>
      )}
    </div>
  );
}

function TabBtn({ icon, label, active, onClick, badge }: {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "transparent",
        border: "none",
        cursor: "pointer",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 2,
        color: active ? "var(--brand-primary)" : "var(--text-secondary)",
        flex: 1,
        padding: 4,
        position: "relative",
      }}
    >
      <span style={{ position: "relative" }}>
        {icon}
        {badge && badge > 0 && (
          <span
            style={{
              position: "absolute",
              top: -4,
              right: -8,
              background: "var(--accent-orange)",
              color: "#fff",
              fontSize: 9,
              fontWeight: 700,
              minWidth: 14,
              height: 14,
              borderRadius: 7,
              display: "grid",
              placeItems: "center",
              padding: "0 3px",
            }}
          >
            {badge}
          </span>
        )}
      </span>
      <span style={{ fontSize: 10, fontWeight: 600 }}>{label}</span>
    </button>
  );
}

// Main AppShell – provides the TitleProvider and renders the content
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <TitleProvider>
      <AppShellContent>{children}</AppShellContent>
    </TitleProvider>
  );
}