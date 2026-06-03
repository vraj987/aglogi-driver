import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { FiCheck, FiAlertCircle, FiClock, FiX } from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/booking/step1")({ component: WithdrawalPage });

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;

// ─── Types ────────────────────────────────────────────────────────────────────

type WithdrawalStatus = "pending" | "approved" | "rejected";

interface WithdrawalRequest {
  id: string;
  amount: number;
  upi_id: string;
  status: WithdrawalStatus;
  requested_at: string;
  processed_at?: string;
  remark?: string;
}

interface BalanceData {
  current_balance: number;
  min_withdrawal: number;
  max_withdrawal: number;
}

// ─── Quick Amount Pills ───────────────────────────────────────────────────────

const QUICK_AMOUNTS = [200, 500, 1000, 2000];

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: WithdrawalStatus }) {
  const cfg = {
    pending:  { bg: "#FEF3C7", color: "#92400E", icon: <FiClock size={11} />,     label: "Pending"  },
    approved: { bg: "#D1FAE5", color: "#065F46", icon: <FiCheck size={11} />,     label: "Approved" },
    rejected: { bg: "#FEE2E2", color: "#991B1B", icon: <FiX size={11} />,         label: "Rejected" },
  }[status];

  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      background: cfg.bg, color: cfg.color,
      padding: "3px 10px", borderRadius: 20,
      fontSize: 11, fontWeight: 700,
    }}>
      {cfg.icon}{cfg.label}
    </span>
  );
}

// ─── History Item ─────────────────────────────────────────────────────────────

function HistoryItem({ req }: { req: WithdrawalRequest }) {
  const date = new Date(req.requested_at);
  const dateStr = date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <div style={{
      padding: "14px 16px",
      borderBottom: "1px solid #F1F5F9",
      display: "flex", alignItems: "flex-start", gap: 14,
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: "50%", flexShrink: 0,
        background: req.status === "approved" ? "#ECFDF5" : req.status === "rejected" ? "#FEF2F2" : "#FFFBEB",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {req.status === "approved"
          ? <FiCheck color="#10B981" size={18} />
          : req.status === "rejected"
          ? <FiX color="#EF4444" size={18} />
          : <FiClock color="#F59E0B" size={18} />}
      </div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 4 }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: "#0F172A" }}>
              ₹{req.amount.toLocaleString("en-IN")}
            </div>
            <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>
              {req.upi_id}
            </div>
          </div>
          <StatusBadge status={req.status} />
        </div>
        <div style={{ fontSize: 12, color: "#94A3B8" }}>
          {dateStr} · {timeStr}
        </div>
        {req.remark && (
          <div style={{
            fontSize: 12, color: "#64748B", marginTop: 6,
            background: "#F8FAFC", borderRadius: 8, padding: "6px 10px",
            borderLeft: `3px solid ${req.status === "rejected" ? "#EF4444" : "#10B981"}`,
          }}>
            {req.remark}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

function WithdrawalPage() {
  const nav = useNavigate();
  const user = useUser();
  const driverId = user?.driverId;
  const companyId = user?.companyId || COMPANY_ID;

  const [balance, setBalance] = useState<BalanceData>({
    current_balance: 0,
    min_withdrawal: 100,
    max_withdrawal: 10000,
  });
  const [history, setHistory] = useState<WithdrawalRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorToast, setErrorToast] = useState("");

  const [amount, setAmount] = useState("");
  const [upiId, setUpiId] = useState("");
  const [upiError, setUpiError] = useState("");
  const [amountError, setAmountError] = useState("");

  // ── Fetch balance from transaction API (compute from full list) & withdrawal history ──

  const fetchData = useCallback(async () => {
    if (!driverId || !companyId) return;
    try {
      // 1. Get ALL transactions to compute actual balance (ignore the API's available_balance)
      const balanceFd = new FormData();
      balanceFd.append("company_id", companyId);
      balanceFd.append("driver_id", driverId);
      balanceFd.append("from_date", "1970-01-01");
      balanceFd.append("to_date", "2099-12-31");
      const balanceRes = await fetch(`${API_URL}get_transactions.php`, {
        method: "POST",
        body: balanceFd,
      });
      const balanceData = await balanceRes.json();

      let currentBalance = 0;
      if (balanceData.status === 1) {
        const transactions = balanceData.transactions || [];
        // Sum credits (type "1") and subtract debits (type "2") – adjust if your type values differ
        for (const t of transactions) {
          const amount = parseFloat(t.total_fare) || 0;
          if (t.type === "1") {
            currentBalance += amount; // credit
          } else {
            currentBalance -= amount; // debit
          }
        }
        // Fallback: if computed balance is 0 but API returns a positive available_balance, use that
        if (currentBalance === 0 && balanceData.available_balance && parseFloat(balanceData.available_balance) > 0) {
          currentBalance = parseFloat(balanceData.available_balance);
        }
      } else {
        console.warn("Balance API error:", balanceData.error);
      }

      // 2. Get withdrawal history
      const histFd = new FormData();
      histFd.append("driver_id", driverId);
      const histRes = await fetch(`${API_URL}logi_withdrawal_history.php`, {
        method: "POST",
        body: histFd,
      });
      const histData = await histRes.json();
      let requests: WithdrawalRequest[] = [];
      if (histData.status === 1 && histData.result) {
        requests = histData.result;
      }

      setBalance(prev => ({
        ...prev,
        current_balance: currentBalance,
      }));
      setHistory(requests);
    } catch (err) {
      console.error("Withdrawal fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [driverId, companyId]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Validation ───────────────────────────────────────────────────────────────

  const validateUpi = (val: string) => {
    if (!val.trim()) return "UPI ID is required";
    if (!/^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/.test(val.trim())) return "Enter a valid UPI ID (e.g. name@upi)";
    return "";
  };

  const validateAmount = (val: string) => {
    const num = parseFloat(val);
    if (!val || isNaN(num)) return "Enter a valid amount";
    if (num < balance.min_withdrawal) return `Minimum withdrawal is ₹${balance.min_withdrawal}`;
    if (num > balance.max_withdrawal) return `Maximum withdrawal is ₹${balance.max_withdrawal.toLocaleString("en-IN")}`;
    if (num > balance.current_balance) return "Insufficient balance";
    return "";
  };

  // ── Submit ───────────────────────────────────────────────────────────────────

  const handleSubmit = async () => {
    const aErr = validateAmount(amount);
    const uErr = validateUpi(upiId);
    setAmountError(aErr);
    setUpiError(uErr);
    if (aErr || uErr) return;

    setSubmitting(true);
    setErrorToast("");
    try {
      const fd = new FormData();
      fd.append("driver_id", driverId!);
      fd.append("amount", amount);
      fd.append("upi_id", upiId.trim());
      const res = await fetch(`${API_URL}add_withdrawal.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 1 || data.status === "1") {
        setSubmitted(true);
        setAmount("");
        setUpiId("");
        await fetchData(); // refresh balance + history
        setTimeout(() => setSubmitted(false), 3000);
      } else {
        setErrorToast(data.message || data.error || "Failed to submit request. Please try again.");
      }
    } catch {
      setErrorToast("Network error. Please check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  const numAmount = parseFloat(amount) || 0;
  const maxAllowed = Math.min(balance.current_balance, balance.max_withdrawal);
  const isFormValid =
    numAmount >= balance.min_withdrawal &&
    numAmount <= balance.current_balance &&
    numAmount <= balance.max_withdrawal &&
    upiId.trim() &&
    !validateUpi(upiId);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div style={{ minHeight: "100vh", background: "#F7F8FA", fontFamily: "'DM Sans', sans-serif", paddingBottom: 40 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap');
        @keyframes slideUp { from { transform: translateY(16px); opacity: 0 } to { transform: translateY(0); opacity: 1 } }
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes pulse { 0%,100% { box-shadow: 0 0 0 0 rgba(16,185,129,0.4) } 50% { box-shadow: 0 0 0 10px rgba(16,185,129,0) } }
        .pill-btn:active { transform: scale(0.96); }
        .submit-btn:not(:disabled):active { transform: scale(0.98); }
        .input-field:focus { border-color: #6366F1 !important; box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
      `}</style>

      {loading ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", paddingTop: 80, gap: 12 }}>
          <div style={{ width: 36, height: 36, border: "3px solid #E2E8F0", borderTopColor: "#6366F1", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
          <p style={{ color: "#94A3B8", fontSize: 14 }}>Loading…</p>
        </div>
      ) : (
        <div style={{ padding: "16px", maxWidth: 520, margin: "0 auto" }}>

          {/* ── Success Toast ── */}
          {submitted && (
            <div style={{
              background: "#ECFDF5", border: "1px solid #A7F3D0",
              borderRadius: 16, padding: "14px 16px", marginBottom: 16,
              display: "flex", alignItems: "center", gap: 12,
              animation: "slideUp 0.3s ease",
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: "50%", background: "#10B981",
                display: "flex", alignItems: "center", justifyContent: "center",
                animation: "pulse 1s ease-in-out",
                flexShrink: 0,
              }}>
                <FiCheck color="#fff" size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: "#065F46" }}>Request Submitted!</div>
                <div style={{ fontSize: 12, color: "#6EE7B7", marginTop: 2 }}>Your withdrawal is being processed.</div>
              </div>
              <button
                onClick={() => setSubmitted(false)}
                style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "#065F46" }}
              >
                <FiX size={18} />
              </button>
            </div>
          )}

          {/* ── Error Toast ── */}
          {errorToast && (
            <div style={{
              background: "#FEF2F2", border: "1px solid #FEE2E2",
              borderRadius: 16, padding: "14px 16px", marginBottom: 16,
              display: "flex", alignItems: "center", gap: 12,
              animation: "slideUp 0.3s ease",
            }}>
              <div style={{
                width: 36, height: 36, borderRadius: "50%", background: "#EF4444",
                display: "flex", alignItems: "center", justifyContent: "center",
                flexShrink: 0,
              }}>
                <FiAlertCircle color="#fff" size={18} />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14, color: "#991B1B" }}>Error</div>
                <div style={{ fontSize: 12, color: "#DC2626", marginTop: 2 }}>{errorToast}</div>
              </div>
              <button
                onClick={() => setErrorToast("")}
                style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "#991B1B" }}
              >
                <FiX size={18} />
              </button>
            </div>
          )}

          {/* ── Balance Card ── */}
          <div style={{
            background: "linear-gradient(135deg, #1E1B4B 0%, #312E81 60%, #4338CA 100%)",
            borderRadius: 24, padding: "24px", marginBottom: 16,
            animation: "slideUp 0.3s ease",
          }}>
            <div style={{ fontSize: 11, letterSpacing: 2, opacity: 0.6, color: "#fff", fontWeight: 600, marginBottom: 6 }}>
              AVAILABLE BALANCE
            </div>
            <div style={{ fontSize: 42, fontWeight: 900, color: "#fff", letterSpacing: "-1px", lineHeight: 1, marginBottom: 16 }}>
              ₹{balance.current_balance.toLocaleString("en-IN")}
            </div>
            <div style={{ display: "flex", gap: 16, opacity: 0.75 }}>
              <div style={{ fontSize: 12, color: "#C7D2FE" }}>
                Min: ₹{balance.min_withdrawal}
              </div>
              <div style={{ width: 1, background: "rgba(255,255,255,0.2)" }} />
              <div style={{ fontSize: 12, color: "#C7D2FE" }}>
                Max: ₹{balance.max_withdrawal.toLocaleString("en-IN")}
              </div>
            </div>
          </div>

          {/* ── Request Form ── */}
          <div style={{
            background: "#fff", borderRadius: 20,
            boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
            padding: "20px", marginBottom: 16,
            animation: "slideUp 0.35s ease",
          }}>
            <div style={{ fontWeight: 800, fontSize: 15, color: "#0F172A", marginBottom: 18 }}>
              New Withdrawal Request
            </div>

            {/* Amount input */}
            <div style={{ marginBottom: 16 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#6B7280", letterSpacing: "0.05em", display: "block", marginBottom: 8 }}>
                AMOUNT (₹)
              </label>
              <div style={{ position: "relative" }}>
                <span style={{
                  position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)",
                  fontSize: 20, fontWeight: 700, color: amountError ? "#EF4444" : "#374151",
                }}>₹</span>
                <input
                  className="input-field"
                  type="number"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (amountError) setAmountError(validateAmount(e.target.value));
                  }}
                  onBlur={() => setAmountError(validateAmount(amount))}
                  placeholder="0"
                  style={{
                    width: "100%", padding: "14px 16px 14px 36px",
                    border: `2px solid ${amountError ? "#FCA5A5" : "#E5E7EB"}`,
                    borderRadius: 14, fontSize: 22, fontWeight: 700,
                    color: "#0F172A", outline: "none", background: "#FAFAFA",
                    boxSizing: "border-box", fontFamily: "inherit",
                    transition: "border-color 0.15s, box-shadow 0.15s",
                  }}
                />
              </div>
              {amountError && (
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, color: "#EF4444", fontSize: 12 }}>
                  <FiAlertCircle size={13} />{amountError}
                </div>
              )}

              {/* Quick select pills */}
              <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
                {QUICK_AMOUNTS.filter(a => a <= balance.current_balance).map(a => (
                  <button
                    key={a}
                    className="pill-btn"
                    onClick={() => { setAmount(String(a)); setAmountError(""); }}
                    style={{
                      padding: "6px 14px",
                      border: `1.5px solid ${amount === String(a) ? "#6366F1" : "#E5E7EB"}`,
                      borderRadius: 20, fontSize: 13, fontWeight: 600,
                      background: amount === String(a) ? "#EEF2FF" : "#fff",
                      color: amount === String(a) ? "#4F46E5" : "#6B7280",
                      cursor: "pointer", transition: "all 0.15s",
                    }}
                  >
                    ₹{a.toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </div>

            {/* UPI ID input */}
            <div style={{ marginBottom: 20 }}>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#6B7280", letterSpacing: "0.05em", display: "block", marginBottom: 8 }}>
                UPI ID
              </label>
              <input
                className="input-field"
                type="text"
                value={upiId}
                onChange={(e) => { setUpiId(e.target.value); if (upiError) setUpiError(validateUpi(e.target.value)); }}
                onBlur={() => setUpiError(validateUpi(upiId))}
                placeholder="yourname@upi"
                autoCapitalize="none"
                autoCorrect="off"
                style={{
                  width: "100%", padding: "13px 16px",
                  border: `2px solid ${upiError ? "#FCA5A5" : "#E5E7EB"}`,
                  borderRadius: 14, fontSize: 15, fontWeight: 500,
                  color: "#0F172A", outline: "none", background: "#FAFAFA",
                  boxSizing: "border-box", fontFamily: "inherit",
                  transition: "border-color 0.15s, box-shadow 0.15s",
                }}
              />
              {upiError && (
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, color: "#EF4444", fontSize: 12 }}>
                  <FiAlertCircle size={13} />{upiError}
                </div>
              )}
            </div>

            {/* Preview row */}
            {numAmount > 0 && !amountError && upiId && !upiError && (
              <div style={{
                background: "#F0F9FF", border: "1px solid #BAE6FD",
                borderRadius: 12, padding: "12px 14px", marginBottom: 16,
                fontSize: 13, color: "#0369A1",
                display: "flex", alignItems: "center", gap: 8,
              }}>
                <FiCheck size={14} color="#0EA5E9" />
                <span>
                  <strong>₹{numAmount.toLocaleString("en-IN")}</strong> will be sent to <strong>{upiId.trim()}</strong>
                </span>
              </div>
            )}

            {/* Submit button */}
            <button
              className="submit-btn"
              onClick={handleSubmit}
              disabled={submitting || !isFormValid}
              style={{
                width: "100%", height: 52,
                background: submitting || !isFormValid
                  ? "#CBD5E1"
                  : "linear-gradient(135deg, #4F46E5, #7C3AED)",
                color: "#fff", border: "none", borderRadius: 14,
                fontWeight: 700, fontSize: 16, cursor: submitting || !isFormValid ? "not-allowed" : "pointer",
                display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                transition: "all 0.15s",
                boxShadow: isFormValid && !submitting ? "0 4px 14px rgba(99,102,241,0.4)" : "none",
                fontFamily: "inherit",
              }}
            >
              {submitting ? (
                <>
                  <div style={{ width: 18, height: 18, border: "2.5px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", animation: "spin 0.7s linear infinite" }} />
                  Submitting…
                </>
              ) : (
                "Submit Withdrawal Request"
              )}
            </button>
          </div>

          {/* ── History ── */}
          {history.length > 0 && (
            <div style={{
              background: "#fff", borderRadius: 20,
              boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
              overflow: "hidden",
              animation: "slideUp 0.4s ease",
            }}>
              <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid #F1F5F9" }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: "#0F172A" }}>Recent Requests</div>
              </div>
              {history.map(req => <HistoryItem key={req.id} req={req} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}