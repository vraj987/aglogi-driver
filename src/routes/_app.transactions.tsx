import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { FiChevronRight, FiArrowDownLeft, FiRotateCcw } from "react-icons/fi";
import { MOCK_TRANSACTIONS } from "@/data/mockData";

export const Route = createFileRoute("/_app/transactions")({ component: Transactions });

function Transactions() {
  const nav = useNavigate();
  const total = MOCK_TRANSACTIONS.filter(t => t.status === "Paid").reduce((s, t) => s + t.amount, 0);

  return (
    <div className="ag-fade-in">
      <div style={{ background: "linear-gradient(135deg, var(--brand-primary), var(--brand-primary-dark))", color: "#fff", padding: "20px 16px 24px" }}>
        <div style={{ fontSize: 13, opacity: 0.85 }}>Total Spent</div>
        <div style={{ fontSize: 28, fontWeight: 800, marginTop: 4 }}>₹{total.toLocaleString("en-IN")}</div>
        <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{MOCK_TRANSACTIONS.length} transactions</div>
      </div>

      <div style={{ padding: 16 }}>
        {MOCK_TRANSACTIONS.map(t => {
          const isRefund = t.status === "Refunded";
          return (
            <button
              key={t.id}
              onClick={() => nav({ to: "/orders/$id", params: { id: t.orderId } })}
              style={{
                width: "100%", textAlign: "left", background: "#fff",
                border: "1px solid var(--border-soft)", borderRadius: 12,
                padding: 14, marginBottom: 10, display: "flex", alignItems: "center",
                gap: 12, cursor: "pointer",
              }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: "50%",
                background: isRefund ? "#FEF3C7" : "var(--brand-primary-light)",
                color: isRefund ? "#92400E" : "var(--brand-primary)",
                display: "grid", placeItems: "center",
              }}>
                {isRefund ? <FiRotateCcw /> : <FiArrowDownLeft />}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{t.note}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                  {t.orderId} · {t.method} · {new Date(t.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 800, fontSize: 15, color: isRefund ? "#92400E" : "var(--text-main)" }}>
                  {isRefund ? "+" : "−"}₹{t.amount}
                </div>
                <div style={{ fontSize: 11, color: t.status === "Paid" ? "var(--success)" : "var(--accent-orange)", fontWeight: 700 }}>{t.status}</div>
              </div>
              <FiChevronRight color="var(--text-light)" />
            </button>
          );
        })}
      </div>
    </div>
  );
}