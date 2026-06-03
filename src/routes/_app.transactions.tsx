import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FiChevronRight, FiArrowUp, FiArrowDown } from "react-icons/fi";
import { useEffect, useState } from "react";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/transactions")({ component: Transactions });

interface Transaction {
  transaction_driver_id: string;
  company_id: string;
  order_id: string;
  driver_id: string;
  t_date: string;
  total_fare: string;
  remark: string;
  type: string;
  type_label: string;
}

function Transactions() {
  const nav = useNavigate();
  const API_URL = import.meta.env.VITE_API_URL;
  const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [availableBalance, setAvailableBalance] = useState("0.00");
  const [periodSummary, setPeriodSummary] = useState({
    total_in: "0.00",
    total_out: "0.00",
    net: "0.00"
  });
  const user = useUser();

  const driverId = user?.driverId;

  const today = new Date().toISOString().slice(0, 10);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(thirtyDaysAgo);
  const [endDate, setEndDate] = useState(today);

  // Fetch full transaction history to compute the true total balance
  const fetchFullBalance = async () => {
    if (!driverId || !COMPANY_ID) return;
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("driver_id", driverId);
      formData.append("from_date", "1970-01-01");
      formData.append("to_date", "2099-12-31");

      const response = await fetch(`${API_URL}get_transactions.php`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.status === 1) {
        const allTxns = data.transactions || [];
        let balance = 0;
        for (const t of allTxns) {
          const amount = parseFloat(t.total_fare) || 0;
          if (t.type === "1") balance += amount;
          else balance -= amount;
        }
        setAvailableBalance(balance.toFixed(2));
      } else {
        // Fallback to API's available_balance if our call fails
        const apiBalance = parseFloat(data.available_balance) || 0;
        setAvailableBalance(apiBalance.toFixed(2));
      }
    } catch (err) {
      console.error("Failed to fetch full balance", err);
    }
  };

  const fetchTransactions = async () => {
    if (!driverId || !COMPANY_ID) {
      console.warn("Missing driver_id or company_id");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("driver_id", driverId);
      formData.append("from_date", startDate);
      formData.append("to_date", endDate);

      const response = await fetch(`${API_URL}get_transactions.php`, {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (data.status === 1) {
        const txns = data.transactions || [];
        setTransactions(txns);

        // Compute summary from transactions for the period
        let totalIn = 0, totalOut = 0;
        for (const t of txns) {
          const amount = parseFloat(t.total_fare) || 0;
          if (t.type === "1") totalIn += amount;
          else totalOut += amount;
        }
        setPeriodSummary({
          total_in: totalIn.toFixed(2),
          total_out: totalOut.toFixed(2),
          net: (totalIn - totalOut).toFixed(2)
        });
      } else {
        console.error("API error:", data.error || data.message);
        setTransactions([]);
      }
    } catch (err) {
      console.error("Fetch error:", err);
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch full balance once on mount
  useEffect(() => {
    if (driverId && COMPANY_ID) {
      fetchFullBalance();
    }
  }, [driverId, COMPANY_ID]);

  // Fetch filtered transactions whenever date range changes
  useEffect(() => {
    if (driverId && COMPANY_ID) {
      fetchTransactions();
    }
  }, [startDate, endDate, driverId, COMPANY_ID]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  };

  return (
    <div className="ag-fade-in">
      {/* Header with balance (now correctly computed from all transactions) */}
      <div style={{ background: "linear-gradient(135deg, var(--brand-primary), var(--brand-primary-dark))", color: "#fff", padding: "20px 16px 24px" }}>
        <div style={{ fontSize: 13, opacity: 0.85 }}>Available Balance</div>
        <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>₹{parseFloat(availableBalance).toLocaleString("en-IN")}</div>
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>
          {transactions.length} transactions in period
        </div>
      </div>

      {/* Date range filters */}
      <div style={{ padding: "12px 16px", background: "#fff", borderBottom: "1px solid var(--border-soft)" }}>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>From</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border-soft)", fontSize: 14 }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>To</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{ width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border-soft)", fontSize: 14 }}
            />
          </div>
        </div>
      </div>

      {/* Transactions list */}
      <div style={{ padding: 16 }}>
        {loading && <div style={{ textAlign: "center", padding: 20 }}>Loading...</div>}

        {!loading && transactions.length === 0 && (
          <div style={{ textAlign: "center", padding: 40, color: "var(--text-secondary)" }}>
            No transactions in this period
          </div>
        )}

        {transactions.map((t) => {
          const isCredit = t.type === "1";
          const amount = parseFloat(t.total_fare);

          return (
            <button
              key={t.transaction_driver_id}
              style={{
                width: "100%", textAlign: "left", background: "#fff",
                border: "1px solid var(--border-soft)", borderRadius: 12,
                padding: 14, marginBottom: 10, display: "flex", alignItems: "center",
                gap: 12, cursor: "pointer",
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: "50%",
                background: isCredit ? "var(--brand-primary-light)" : "#FEF3C7",
                color: isCredit ? "var(--brand-primary)" : "#92400E",
                display: "grid", placeItems: "center",
              }}>
                {isCredit ? <FiArrowDown /> : <FiArrowUp />}
              </div>

              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{t.remark}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  Order #{t.order_id} · {formatDate(t.t_date)}
                </div>
              </div>

              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: isCredit ? "var(--text-main)" : "#92400E" }}>
                  ₹{amount.toLocaleString("en-IN")}
                </div>
                <div style={{ fontSize: 11, color: isCredit ? "var(--success)" : "var(--accent-orange)", fontWeight: 700 }}>
                  {isCredit ? "Credit" : "Debit"}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}