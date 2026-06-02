import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  FiCheckCircle,
  FiClock,
  FiMapPin,
  FiPackage,
  FiTruck,
  FiXCircle,
  FiArrowRight,
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/orders/")({
  component: Orders,
});

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;

interface Order {
  order_id: string;
  order_date: string;
  order_datetime: string;
  status: number;
  status_label: string;
  is_active: boolean;
  payment_mode: string;
  payment_status: string;

  pickup: {
    address: string;
    person_name: string;
    person_phone: string;
    house_apt: string;
  };

  drop: {
    address: string;
    person_name: string;
    person_phone: string;
    house_apt: string;
  };

  vehicle: {
    type_name: string;
    number: string;
  };

  fare: {
    total_amount: string;
  };

  total_weight: string;
}

function Orders() {
  const nav = useNavigate();
  const user = useUser();

  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [pastOrders, setPastOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const dealerId = user?.dealerId;

  useEffect(() => {
    if (!dealerId) return;
    fetchOrders();
  }, [dealerId]);

  const fetchOrders = async () => {
    try {
      setLoading(true);

      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("dealer_id", dealerId);

      const response = await fetch(`${API_URL}logi_get_orders.php`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (data.status === "1") {
        const all = data.result || [];

        setActiveOrders(
          all.filter((o: Order) => o.is_active === true)
        );

        setPastOrders(
          all.filter((o: Order) => o.is_active !== true)
        );
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!dealerId) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        Loading...
      </div>
    );
  }

  const StatusBadge = ({ order }: { order: Order }) => {
    if (order.status === 8) {
      return (
        <div
          style={{
            background: "#DCFCE7",
            color: "#15803D",
            padding: "6px 10px",
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <FiCheckCircle size={13} />
          Completed
        </div>
      );
    }

    if (order.status === 9) {
      return (
        <div
          style={{
            background: "#FEE2E2",
            color: "#DC2626",
            padding: "6px 10px",
            borderRadius: 999,
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: 12,
            fontWeight: 700,
          }}
        >
          <FiXCircle size={13} />
          Cancelled
        </div>
      );
    }

    return (
      <div
        style={{
          background: "#FFF7ED",
          color: "#EA580C",
          padding: "6px 10px",
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          gap: 6,
          fontSize: 12,
          fontWeight: 700,
        }}
      >
        <FiClock size={13} />
        {order.status_label}
      </div>
    );
  };

  const OrderCard = ({
    order,
    active = false,
  }: {
    order: Order;
    active?: boolean;
  }) => {
    const card = (
      <div
        style={{
          background: "#fff",
          borderRadius: 24,
          padding: 18,
          marginBottom: 16,
          border: active
            ? "1.5px solid rgba(47,80,255,0.18)"
            : "1px solid #edf2f7",
          boxShadow: active
            ? "0 10px 30px rgba(47,80,255,0.08)"
            : "0 4px 18px rgba(15,23,42,0.05)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        {active && (
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              background:
                "linear-gradient(135deg,#2F50FF,#5B73FF)",
              color: "#fff",
              fontSize: 11,
              fontWeight: 700,
              padding: "6px 12px",
              borderBottomLeftRadius: 14,
            }}
          >
            LIVE
          </div>
        )}

        {/* Top */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div style={{ display: "flex", gap: 14 }}>
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 18,
                background: active
                  ? "linear-gradient(135deg,#2F50FF,#5B73FF)"
                  : "#F1F5F9",
                display: "grid",
                placeItems: "center",
                color: active ? "#fff" : "#334155",
                flexShrink: 0,
              }}
            >
              <FiTruck size={26} />
            </div>

            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 16,
                  marginBottom: 4,
                }}
              >
                {order.vehicle.type_name}
              </div>

              <div
                style={{
                  color: "#64748B",
                  fontSize: 13,
                }}
              >
                Order #{order.order_id}
              </div>

              <div
                style={{
                  color: "#94A3B8",
                  fontSize: 12,
                  marginTop: 2,
                }}
              >
                {new Date(
                  order.order_datetime
                ).toLocaleString("en-IN", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
            </div>
          </div>

          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: 22,
                fontWeight: 900,
                color: "#0F172A",
              }}
            >
              ₹{parseFloat(order.fare.total_amount).toFixed(0)}
            </div>

            <div style={{ marginTop: 8 }}>
              <StatusBadge order={order} />
            </div>
          </div>
        </div>

        {/* Route */}
        <div
          style={{
            background: "#F8FAFC",
            borderRadius: 18,
            padding: 14,
            marginBottom: 14,
          }}
        >
          {/* Pickup */}
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: "#DCFCE7",
                color: "#16A34A",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <FiMapPin size={16} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 13,
                  color: "#16A34A",
                  marginBottom: 2,
                }}
              >
                PICKUP
              </div>

              <div
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  marginBottom: 2,
                }}
              >
                {order.pickup.person_name}
              </div>

              <div
                style={{
                  color: "#64748B",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                {order.pickup.address}
              </div>
            </div>
          </div>

          {/* Divider */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              paddingLeft: 16,
              margin: "10px 0",
            }}
          >
            <div
              style={{
                width: 2,
                height: 24,
                borderLeft: "2px dashed #CBD5E1",
              }}
            />
          </div>

          {/* Drop */}
          <div
            style={{
              display: "flex",
              gap: 12,
              alignItems: "flex-start",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                background: "#FEE2E2",
                color: "#DC2626",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <FiMapPin size={16} />
            </div>

            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 13,
                  color: "#DC2626",
                  marginBottom: 2,
                }}
              >
                DROP
              </div>

              <div
                style={{
                  fontWeight: 700,
                  fontSize: 14,
                  marginBottom: 2,
                }}
              >
                {order.drop.person_name}
              </div>

              <div
                style={{
                  color: "#64748B",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                {order.drop.address}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 16,
              color: "#64748B",
              fontSize: 13,
              fontWeight: 600,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <FiPackage size={14} />
              {order.total_weight} KG
            </div>

            <div>{order.payment_mode}</div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              color: "#2F50FF",
              fontWeight: 700,
              fontSize: 13,
            }}
          >
            View Details
            <FiArrowRight />
          </div>
        </div>
      </div>
    );

    return active ? (
      <Link
        to="/orders/$id/track"
        params={{ id: order.order_id }}
        style={{ textDecoration: "none" }}
      >{card}</Link>
    ) : (
      <Link
        to="/orders/$id"
        params={{ id: order.order_id }}
        style={{ textDecoration: "none" }}
      >
        {card}
      </Link>
    );
  };

  return (
    <div
      className="ag-fade-in"
      style={{
        minHeight: "100vh",
        background: "#F8FAFC",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "20px 18px 10px",
        }}
      >
        <h1
          style={{
            fontSize: 28,
            fontWeight: 900,
            marginBottom: 4,
          }}
        >
          My Orders
        </h1>

        <p
          style={{
            color: "#64748B",
            fontSize: 14,
          }}
        >
          Track and manage all your deliveries
        </p>
      </div>

      {loading ? (
        <div style={{ padding: 40, textAlign: "center" }}>
          <div
            style={{
              width: 44,
              height: 44,
              border: "3px solid #E2E8F0",
              borderTopColor: "#2F50FF",
              borderRadius: "50%",
              animation: "spin 0.8s linear infinite",
              margin: "0 auto",
            }}
          />
        </div>
      ) : (
        <div style={{ padding: 16 }}>
          {/* Active */}
          {activeOrders.length > 0 && (
            <div style={{ marginBottom: 28 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: "#FFF7ED",
                      color: "#EA580C",
                      display: "grid",
                      placeItems: "center",
                    }}
                  >
                    <FiClock />
                  </div>

                  <div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontSize: 18,
                      }}
                    >
                      Active Orders
                    </div>

                    <div
                      style={{
                        color: "#64748B",
                        fontSize: 13,
                      }}
                    >
                      {activeOrders.length} ongoing deliveries
                    </div>
                  </div>
                </div>
              </div>

              {activeOrders.map((order) => (
                <OrderCard
                  key={order.order_id}
                  order={order}
                  active
                />
              ))}
            </div>
          )}

          {/* Past */}
          {pastOrders.length > 0 && (
            <div>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: 18,
                  marginBottom: 16,
                }}
              >
                Order History
              </div>

              {pastOrders.map((order) => (
                <OrderCard
                  key={order.order_id}
                  order={order}
                />
              ))}
            </div>
          )}

          {/* Empty */}
          {activeOrders.length === 0 &&
            pastOrders.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  padding: "80px 20px",
                }}
              >
                <div style={{ fontSize: 64 }}>
                  📦
                </div>

                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 800,
                    marginTop: 16,
                  }}
                >
                  No Orders Yet
                </div>

                <div
                  style={{
                    color: "#64748B",
                    marginTop: 8,
                    fontSize: 14,
                  }}
                >
                  Start shipping your goods quickly
                  and safely
                </div>

                <button
                  onClick={() =>
                    nav({ to: "/booking/step1" })
                  }
                  style={{
                    marginTop: 24,
                    background:
                      "linear-gradient(135deg,#2F50FF,#5B73FF)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 18,
                    padding: "14px 22px",
                    fontWeight: 800,
                    fontSize: 15,
                    cursor: "pointer",
                    boxShadow:
                      "0 10px 25px rgba(47,80,255,0.25)",
                  }}
                >
                  Book Delivery
                </button>
              </div>
            )}
        </div>
      )}

      <style>{`
        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}