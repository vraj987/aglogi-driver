import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { saveUser, clearUser } from "@/lib/auth-store";

export const Route = createFileRoute("/Checkuserlogin/$mobile/$dealerid")({
    component: CheckUserLogin,
});

const API_URL = import.meta.env.VITE_API_URL;

function CheckUserLogin() {
    const { mobile, dealerId } = Route.useParams();
    const nav = useNavigate();
    const [status, setStatus] = useState<"loading" | "error">("loading");
    const [errorMsg, setErrorMsg] = useState("");

    useEffect(() => {
        verifyDealer();
    }, [mobile, dealerId]);

    const verifyDealer = async () => {
        try {
            const response = await fetch(`${API_URL}logi_check_user.php`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    dealer_id: parseInt(dealerId),
                    dealer_login_mobile: mobile,
                }),
            });

            const data = await response.json();

            if (data.status === 1 && data.data?.dealer) {
                const dealer = data.data.dealer;
                const company = data.data.company_settings;

                // Save user to auth store (and localStorage for persistence)
                saveUser({
                    id: String(dealer.dealer_id),
                    firstName: dealer.dealer_owner_name?.split(" ")[0] || dealer.dealer_firm_name || "",
                    lastName: dealer.dealer_owner_name?.split(" ").slice(1).join(" ") || "",
                    mobile: dealer.dealer_login_mobile,
                    email: dealer.dealer_email || "",
                    address: dealer.dealer_address || "",
                    gstNumber: dealer.dealer_gst_number || "",
                    companyName: dealer.dealer_firm_name || "",
                    dealerId: String(dealer.dealer_id),
                    companyId: String(dealer.company_id),
                    // Store company settings for app-wide use
                    companySettings: company
                        ? {
                            storeName: company.company_store_name,
                            logo: company.company_header_logo,
                            mobile: company.company_mobile,
                            email: company.company_email,
                            termsAndCondition: company.company_terms_and_condition,
                            privacyPolicy: company.company_privacy_policy,
                            aboutUs: company.company_about_us,
                        }
                        : null,
                });
                

                // Redirect to home
                nav({ to: "/" });
            } else {
                // Dealer not found or inactive — clear any stale session and show error
                clearUser();
                setErrorMsg(
                    data.message || "Your account could not be verified. Please contact support."
                );
                setStatus("error");
            }
        } catch (err) {
            console.error("Auto-login error:", err);
            clearUser();
            setErrorMsg("Network error. Please check your connection and try again.");
            setStatus("error");
        }
    };

    if (status === "loading") {
        return <SplashLoader />;
    }

    return <LogoutPage message={errorMsg} />;
}

// ─── Splash loader shown while verifying ─────────────────────────────────────

function SplashLoader() {
    return (
        <div style={styles.splashWrap}>
            <div style={styles.logoWrap}>
                <div style={styles.logoIcon}>🚚</div>
                <div style={styles.logoText}>Verifying your account…</div>
            </div>
            <div style={styles.spinnerWrap}>
                <div style={styles.spinner} />
            </div>
            <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
        </div>
    );
}

// ─── Error / Logout page shown when dealer not found ─────────────────────────

function LogoutPage({ message }: { message: string }) {
    return (
        <div style={styles.logoutWrap}>
            <div style={styles.logoutCard}>
                <div style={styles.errorIcon}>⚠️</div>
                <h1 style={styles.errorTitle}>Access Denied</h1>
                <p style={styles.errorMsg}>{message}</p>
                <div style={styles.errorHint}>
                    Please close this window and reopen the app, or contact support if the
                    problem persists.
                </div>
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

// ─── Inline styles ────────────────────────────────────────────────────────────

const styles: Record<string, React.CSSProperties> = {
    splashWrap: {
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--surface-1, #f8fafc)",
        gap: 32,
        animation: "fadeUp 0.4s ease",
    },
    logoWrap: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 12,
    },
    logoIcon: {
        fontSize: 56,
    },
    logoText: {
        fontSize: 16,
        fontWeight: 600,
        color: "var(--text-secondary, #64748b)",
    },
    spinnerWrap: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
    },
    spinner: {
        width: 36,
        height: 36,
        borderRadius: "50%",
        border: "3px solid #e2e8f0",
        borderTopColor: "var(--brand-primary, #2F50FF)",
        animation: "spin 0.8s linear infinite",
    },
    logoutWrap: {
        minHeight: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--surface-1, #f8fafc)",
        padding: 24,
        animation: "fadeUp 0.4s ease",
    },
    logoutCard: {
        background: "#fff",
        borderRadius: 20,
        padding: "32px 24px",
        textAlign: "center",
        maxWidth: 340,
        width: "100%",
        boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
    },
    errorIcon: {
        fontSize: 52,
        marginBottom: 16,
    },
    errorTitle: {
        fontSize: 22,
        fontWeight: 800,
        color: "#111",
        marginBottom: 12,
    },
    errorMsg: {
        fontSize: 14,
        color: "#DC2626",
        fontWeight: 600,
        marginBottom: 12,
        lineHeight: 1.5,
    },
    errorHint: {
        fontSize: 13,
        color: "#6b7280",
        lineHeight: 1.6,
    },
};