import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, useRef, useCallback } from "react";
import {
  FiTruck, FiMapPin, FiNavigation, FiWifi, FiWifiOff,
  FiCheckCircle, FiXCircle, FiCalendar, FiPhone, FiPackage
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/")({ component: DriverHome });

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;
const POLL_INTERVAL = 7000;
const LOCATION_INTERVAL = 20000;
const DECLINE_EXPIRY_MS = 30000;

// ─── Types ────────────────────────────────────────────────────────────────────

interface Order {
  order_id: string;
  order_date: string;
  order_time: string;
  pickup_address: string;
  drop_address: string;
  pickup_contact_person_name: string;
  pickup_contact_person_number: string;
  drop_contact_person_name: string;
  drop_contact_person_number: string;
  order_total_amount: string;
  order_distance: string;
  order_vehicle_type_id: string;
  order_vehicle_number: string;
  order_status: string;
  order_datetime?: string;
  status_label?: string;
  payment_mode?: string;
  payment_status?: string;
  fare?: { total_amount: string; distance: string };
  pickup?: { address: string; person_name: string; person_phone: string };
  drop?: { address: string; person_name: string; person_phone: string };
}

interface LocationHistoryEntry {
  lat: number;
  lng: number;
  timestamp: Date;
  status: "sent" | "error";
}

interface DashboardData {
  driver_status: "Online" | "Offline";
  active_order: Order | null;
  pending_orders: Order[];
  past_orders: Order[];
}

// ─── Main Component ───────────────────────────────────────────────────────────

function DriverHome() {
  const nav = useNavigate();
  const user = useUser();
  const driverId = user?.driverId;
  const mobileNumber = user?.mobileNumber;

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  // Data from transaction API & computed from past orders
  const [currentBalance, setCurrentBalance] = useState(0);
  const [todayRidesCount, setTodayRidesCount] = useState(0);
  const [todayCollection, setTodayCollection] = useState(0);

  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [newOrder, setNewOrder] = useState<Order | null>(null);
  const [declinedOrders, setDeclinedOrders] = useState<Map<string, number>>(new Map());
  const [statusConfirmModal, setStatusConfirmModal] = useState<{ show: boolean; onConfirm: () => void } | null>(null);
  const [cannotGoOfflineModal, setCannotGoOfflineModal] = useState(false);
  const [locationHistory, setLocationHistory] = useState<LocationHistoryEntry[]>([]);
  const [locationError, setLocationError] = useState<string | null>(null);

  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const locationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const dashboardRef = useRef<DashboardData | null>(null);
  const declinedOrdersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => { dashboardRef.current = dashboard; }, [dashboard]);
  useEffect(() => { declinedOrdersRef.current = declinedOrders; }, [declinedOrders]);

  const formatINR = (amount: string | number) => {
    const num = typeof amount === "string" ? parseFloat(amount) : amount;
    if (isNaN(num)) return "₹0.00";
    return `₹${num.toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  // ── Fetch Balance and compute locally from transactions ────────────────────
  const fetchBalanceFromTransactionApi = useCallback(async () => {
    if (!driverId) return;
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

      // Log the raw response for debugging
      console.log("Balance API response:", data);

      if (data.status === 1) {
        // Compute balance from transactions list (more reliable)
        const transactions: Transaction[] = data.transactions || [];
        let balance = 0;
        for (const t of transactions) {
          const amount = parseFloat(t.total_fare) || 0;
          if (t.type === "1") { // credit
            balance += amount;
          } else { // debit
            balance -= amount;
          }
        }
        // Fallback to API's available_balance if our computed balance is zero but API has a value
        const apiBalance = parseFloat(data.available_balance) || 0;
        const finalBalance = balance !== 0 ? balance : apiBalance;
        setCurrentBalance(finalBalance);
      } else {
        console.warn("Balance API error:", data.error);
        setCurrentBalance(0);
      }
    } catch (err) {
      console.error("Failed to fetch balance", err);
      setCurrentBalance(0);
    }
  }, [driverId]);

  // ── Compute Today's Stats from Past Orders ───────────────────────────────────
  const computeTodayStats = useCallback((pastOrders: Order[]) => {
    const today = new Date().toISOString().slice(0, 10);
    let rides = 0;
    let collection = 0;
    for (const order of pastOrders) {
      if (order.order_status === "8") {
        const orderDate = order.order_date?.slice(0, 10) || order.order_datetime?.slice(0, 10);
        if (orderDate === today) {
          rides++;
          const amount = parseFloat(order.fare?.total_amount || order.order_total_amount || "0");
          collection += isNaN(amount) ? 0 : amount;
        }
      }
    }
    setTodayRidesCount(rides);
    setTodayCollection(collection);
  }, []);

  useEffect(() => {
    if (dashboard?.past_orders) {
      computeTodayStats(dashboard.past_orders);
    }
  }, [dashboard?.past_orders, computeTodayStats]);

  // ── User Check ───────────────────────────────────────────────────────────────
  const checkUser = useCallback(async () => {
    if (!driverId || !mobileNumber) return;
    try {
      const fd = new FormData();
      fd.append("driver_id", driverId);
      fd.append("driver_mobile_number", mobileNumber);
      const res = await fetch(`${API_URL}logi_check_user.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 3) {
        nav({ to: "/logout" });
        return;
      }
    } catch (err) {
      console.error("User check error:", err);
    }
  }, [driverId, mobileNumber, nav]);

  // ── Location Tracking ─────────────────────────────────────────────────────────
  const sendLocation = useCallback(async (lat: number, lng: number) => {
    if (!driverId) return;
    try {
      const now = new Date();
      const fd = new FormData();
      fd.append("driver_id", driverId);
      fd.append("driver_lat", String(lat));
      fd.append("driver_long", String(lng));
      fd.append("driver_last_location_time", now.toISOString().slice(0, 19).replace("T", " "));
      const res = await fetch(`${API_URL}logi_update_driver_location.php`, { method: "POST", body: fd });
      const data = await res.json();
      setLocationHistory(prev => [{
        lat, lng, timestamp: now, status: data.status === 1 ? "sent" : "error"
      }, ...prev].slice(0, 20));
      setLocationError(null);
    } catch {
      setLocationHistory(prev => [{
        lat, lng, timestamp: new Date(), status: "error"
      }, ...prev].slice(0, 20));
      setLocationError("Location update failed");
    }
  }, [driverId]);

  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => sendLocation(pos.coords.latitude, pos.coords.longitude),
      (err) => setLocationError(`Location error: ${err.message}`)
    );
  }, [sendLocation]);

  useEffect(() => {
    const isOnline = dashboard?.driver_status === "Online";
    if (isOnline && !locationIntervalRef.current) {
      getCurrentLocation();
      locationIntervalRef.current = setInterval(getCurrentLocation, LOCATION_INTERVAL);
    } else if (!isOnline && locationIntervalRef.current) {
      clearInterval(locationIntervalRef.current);
      locationIntervalRef.current = null;
    }
    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
    };
  }, [dashboard?.driver_status, getCurrentLocation]);

  // ── Data Fetching ──────────────────────────────────────────────────────────
  const fetchDriverStatus = useCallback(async () => {
    if (!driverId) return;
    try {
      const fd = new FormData();
      fd.append("driver_id", driverId);
      const res = await fetch(`${API_URL}logi_driver_dashboard.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 1) {
        setDashboard(prev => ({ ...prev!, ...data.data }));
      }
    } catch (err) {
      console.error("Dashboard error:", err);
    }
  }, [driverId]);

  const fetchOrders = useCallback(async () => {
    if (!driverId) return;
    try {
      const mapOrder = (apiOrder: any): Order => ({
        order_id: apiOrder.order_id,
        order_date: apiOrder.order_date,
        order_time: apiOrder.order_time,
        pickup_address: apiOrder.pickup?.address || "",
        drop_address: apiOrder.drop?.address || "",
        pickup_contact_person_name: apiOrder.pickup?.person_name || "",
        pickup_contact_person_number: apiOrder.pickup?.person_phone || "",
        drop_contact_person_name: apiOrder.drop?.person_name || "",
        drop_contact_person_number: apiOrder.drop?.person_phone || "",
        order_total_amount: apiOrder.fare?.total_amount || "0",
        order_distance: apiOrder.fare?.distance || "0",
        order_vehicle_type_id: apiOrder.vehicle?.type_id || "",
        order_vehicle_number: apiOrder.vehicle?.number || "",
        order_status: String(apiOrder.status),
        order_datetime: apiOrder.order_datetime,
        status_label: apiOrder.status_label,
        payment_mode: apiOrder.payment_mode,
        payment_status: apiOrder.payment_status,
        fare: apiOrder.fare,
        pickup: apiOrder.pickup,
        drop: apiOrder.drop,
      });

      const activeFd = new FormData();
      activeFd.append("company_id", COMPANY_ID);
      activeFd.append("driver_id", driverId);
      activeFd.append("status_filter", "active");
      const activeRes = await fetch(`${API_URL}logi_get_orders.php`, { method: "POST", body: activeFd });
      const activeData = await activeRes.json();
      const activeOrder = activeData.status === "1" && activeData.result?.length > 0 ? mapOrder(activeData.result[0]) : null;

      const pastFd = new FormData();
      pastFd.append("company_id", COMPANY_ID);
      pastFd.append("driver_id", driverId);
      pastFd.append("status_filter", "past");
      const pastRes = await fetch(`${API_URL}logi_get_orders.php`, { method: "POST", body: pastFd });
      const pastData = await pastRes.json();
      const pastOrders = pastData.status === "1" && pastData.result?.length > 0 ? pastData.result.map(mapOrder) : [];

      setDashboard(prev => ({ ...prev!, active_order: activeOrder, past_orders: pastOrders }));
    } catch (err) {
      console.error("Fetch orders error:", err);
    } finally {
      setLoading(false);
    }
  }, [driverId]);

  const pollNewOrders = useCallback(async () => {
    const d = dashboardRef.current;
    if (!driverId || !d) return;
    if (d.driver_status !== "Online" || d.active_order) return;
    try {
      const fd = new FormData();
      fd.append("driver_id", driverId);
      fd.append("exclude_order_ids", Array.from(declinedOrdersRef.current.keys()).join(","));
      const res = await fetch(`${API_URL}logi_check_new_orders.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 1 && data.orders?.length > 0) {
        const now = Date.now();
        const available = data.orders.filter((o: Order) => {
          const expiry = declinedOrdersRef.current.get(o.order_id);
          return !expiry || expiry < now;
        });
        if (available.length > 0) {
          setNewOrder(available[0]);
          setDashboard(prev => ({ ...prev!, pending_orders: available }));
        } else {
          setNewOrder(null);
          setDashboard(prev => ({ ...prev!, pending_orders: [] }));
        }
      } else {
        setNewOrder(null);
        setDashboard(prev => ({ ...prev!, pending_orders: [] }));
      }
    } catch (err) {
      console.error("Poll error:", err);
    }
  }, [driverId]);

  // ── Order Actions ──────────────────────────────────────────────────────────
  const acceptOrder = async (order: Order) => {
    if (!driverId) return;
    try {
      const fd = new FormData();
      fd.append("order_id", order.order_id);
      fd.append("driver_id", driverId);
      const res = await fetch(`${API_URL}logi_accept_order.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 1) {
        setNewOrder(null);
        await fetchOrders();
        nav({ to: "/orders/$id/track", params: { id: order.order_id } });
      } else {
        alert(data.message || "Failed to accept order");
      }
    } catch {
      alert("Network error");
    }
  };

  const declineOrder = (order: Order) => {
    const expiry = Date.now() + DECLINE_EXPIRY_MS;
    setDeclinedOrders(prev => new Map(prev).set(order.order_id, expiry));
    setNewOrder(null);
    setDashboard(prev => prev ? { ...prev, pending_orders: prev.pending_orders.filter(o => o.order_id !== order.order_id) } : prev);
  };

  // ── Status Toggle ──────────────────────────────────────────────────────────
  const toggleStatus = () => {
    if (dashboard?.active_order && dashboard.driver_status === "Online") {
      setCannotGoOfflineModal(true);
      return;
    }
    setStatusConfirmModal({
      show: true,
      onConfirm: async () => {
        if (!driverId || !dashboard) return;
        const newStatus = dashboard.driver_status === "Online" ? "Offline" : "Online";
        setUpdatingStatus(true);
        try {
          const fd = new FormData();
          fd.append("driver_id", driverId);
          fd.append("status", newStatus);
          const res = await fetch(`${API_URL}logi_driver_status_update.php`, { method: "POST", body: fd });
          const data = await res.json();
          if (data.status === 1) setDashboard({ ...dashboard, driver_status: newStatus });
          else alert("Failed to update status");
        } catch {
          alert("Network error");
        } finally {
          setUpdatingStatus(false);
          setStatusConfirmModal(null);
        }
      }
    });
  };

  // ── Polling Control ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!dashboard) return;
    const shouldPoll = dashboard.driver_status === "Online" && !dashboard.active_order;
    if (shouldPoll && !pollIntervalRef.current) {
      pollIntervalRef.current = setInterval(pollNewOrders, POLL_INTERVAL);
    } else if (!shouldPoll && pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    return () => { if (pollIntervalRef.current) clearInterval(pollIntervalRef.current); };
  }, [dashboard?.driver_status, dashboard?.active_order, pollNewOrders]);

  useEffect(() => {
    const cleanup = setInterval(() => {
      const now = Date.now();
      setDeclinedOrders(prev => {
        const m = new Map(prev);
        let changed = false;
        for (const [id, expiry] of m) { if (expiry < now) { m.delete(id); changed = true; } }
        return changed ? m : prev;
      });
    }, 10000);
    return () => clearInterval(cleanup);
  }, []);

  // ── Init ────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!driverId) return;
    checkUser().then(() => {
      Promise.all([fetchDriverStatus(), fetchOrders(), fetchBalanceFromTransactionApi()]);
    });
  }, [driverId, checkUser, fetchDriverStatus, fetchOrders, fetchBalanceFromTransactionApi]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (driverId) fetchBalanceFromTransactionApi();
    }, 60000);
    return () => clearInterval(interval);
  }, [driverId, fetchBalanceFromTransactionApi]);

  // ── Render ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={s.loadingWrap}>
        <div style={s.spinner} />
        <p style={{ color: "#64748b", marginTop: 16, fontSize: 14 }}>Loading dashboard…</p>
      </div>
    );
  }

  if (!dashboard) {
    return <div style={{ padding: 32, textAlign: "center", color: "#64748b" }}>Failed to load. Please refresh.</div>;
  }

  const isOnline = dashboard.driver_status === "Online";

  return (
    <div style={s.page}>
      {/* Top Bar */}
      <div style={s.topBar}>
        <div>
          <div style={s.driverName}>{user?.firstName} {user?.lastName}</div>
        </div>
        <button
          onClick={toggleStatus}
          disabled={updatingStatus}
          style={{ ...s.statusBtn, background: isOnline ? "#16A34A" : "#6B7280" }}
        >
          {isOnline ? <FiWifi size={14} /> : <FiWifiOff size={14} />}
          {updatingStatus ? "…" : isOnline ? "Online" : "Offline"}
        </button>
      </div>

      {/* Balance Card */}
      <div style={s.balanceCard}>
        <div style={s.balanceLabel}>CURRENT BALANCE</div>
        <div style={s.balanceAmount}>{formatINR(currentBalance)}</div>
        <div style={s.balanceRow}>
          <div style={s.balanceStat}>
            <FiTruck size={13} style={{ marginRight: 5, opacity: 0.7 }} />
            {todayRidesCount} rides today
          </div>
          <div style={{ width: 1, background: "rgba(255,255,255,0.2)", margin: "0 12px" }} />
          <div style={s.balanceStat}>
            {formatINR(todayCollection)} collected
          </div>
        </div>
      </div>

      {/* Active Ride (if any) */}
      {dashboard.active_order && (
        <div style={s.activeCard}>
          <div style={s.activeHeader}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={s.activeIcon}><FiTruck size={18} color="#fff" /></div>
              <div>
                <div style={s.activeTitle}>Active Ride</div>
                <div style={{ fontSize: 12, color: "#64748b" }}>Order #{dashboard.active_order.order_id}</div>
              </div>
            </div>
            <div style={s.activeAmount}>{formatINR(dashboard.active_order.order_total_amount)}</div>
          </div>
          <div style={s.routeRow}>
            <div style={s.routeStop}>
              <div style={{ ...s.routeDot, background: "#2F50FF" }} />
              <div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 2, fontWeight: 600 }}>PICKUP</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: "#1e293b" }}>{dashboard.active_order.pickup_address}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  <FiPhone size={10} style={{ marginRight: 4 }} />
                  {dashboard.active_order.pickup_contact_person_name} · {dashboard.active_order.pickup_contact_person_number}
                </div>
              </div>
            </div>
            <div style={s.routeLine} />
            <div style={s.routeStop}>
              <div style={{ ...s.routeDot, background: "#10B981" }} />
              <div>
                <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 2, fontWeight: 600 }}>DROP</div>
                <div style={{ fontSize: 13, fontWeight: 500, color: "#1e293b" }}>{dashboard.active_order.drop_address}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>
                  <FiPhone size={10} style={{ marginRight: 4 }} />
                  {dashboard.active_order.drop_contact_person_name} · {dashboard.active_order.drop_contact_person_number}
                </div>
              </div>
            </div>
          </div>
          <div style={s.activeFooter}>
            <div style={s.activeMeta}><FiNavigation size={13} style={{ marginRight: 4 }} />{dashboard.active_order.order_distance} km</div>
            {dashboard.active_order.payment_mode && <div style={s.activeMeta}>{dashboard.active_order.payment_mode}</div>}
          </div>
          <button onClick={() => nav({ to: "/orders/$id/track", params: { id: dashboard.active_order!.order_id } })} style={s.primaryBtn}>
            View Ride Details →
          </button>
        </div>
      )}

      {/* Available Orders */}
      {dashboard.pending_orders.length > 0 && (
        <div style={s.card}>
          <div style={s.cardTitle}>
            <div style={s.titleDot} />
            Available Orders
            <span style={s.countBadge}>{dashboard.pending_orders.length}</span>
          </div>
          {dashboard.pending_orders.map(order => (
            <div key={order.order_id} style={s.orderRow}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
                <span style={s.orderChip}>#{order.order_id}</span>
                <span style={{ fontWeight: 700, fontSize: 18, color: "#0f172a" }}>{formatINR(order.order_total_amount)}</span>
              </div>
              <div style={s.addrRow}>
                <FiMapPin size={12} color="#EF4444" />
                <span style={s.addrText}>{order.pickup_address.length > 48 ? order.pickup_address.slice(0, 48) + "…" : order.pickup_address}</span>
              </div>
              <div style={s.addrRow}>
                <FiNavigation size={12} color="#10B981" />
                <span style={s.addrText}>{order.drop_address.length > 48 ? order.drop_address.slice(0, 48) + "…" : order.drop_address}</span>
              </div>
              <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                <button onClick={() => declineOrder(order)} style={s.declineBtn}><FiXCircle size={15} /> Decline</button>
                <button onClick={() => acceptOrder(order)} style={s.acceptBtnSmall}><FiCheckCircle size={15} /> Accept</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Past Orders */}
      {dashboard.past_orders.length > 0 && (
        <div style={s.card}>
          <div style={s.cardTitle}><FiCalendar size={16} style={{ color: "#2F50FF" }} /> Past Orders</div>
          {dashboard.past_orders.map(order => {
            const delivered = order.order_status === "8";
            return (
              <div key={order.order_id} onClick={() => nav({ to: "/orders/$id", params: { id: order.order_id } })} style={s.pastRow}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={s.orderChip}>#{order.order_id}</span>
                  <span style={{ ...s.badge, background: delivered ? "#DCFCE7" : "#FEE2E2", color: delivered ? "#15803D" : "#DC2626" }}>
                    {order.status_label || (delivered ? "Delivered" : "Cancelled")}
                  </span>
                </div>
                <div style={s.addrRow}><FiMapPin size={11} color="#EF4444" /><span style={s.addrText}>{order.pickup_address.slice(0, 38)}…</span></div>
                <div style={s.addrRow}><FiNavigation size={11} color="#10B981" /><span style={s.addrText}>{order.drop_address.slice(0, 38)}…</span></div>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#94a3b8", marginTop: 6 }}>
                  <span>{order.order_datetime ? new Date(order.order_datetime).toLocaleDateString("en-IN") : order.order_date}</span>
                  <span style={{ fontWeight: 600, color: "#475569" }}>{formatINR(order.order_total_amount)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Ride Popup */}
      {newOrder && (
        <div style={s.overlay}>
          <div style={s.popup}>
            <div style={s.popupHeader}>
              <div style={{ fontSize: 36, marginBottom: 6 }}>🚚</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#fff" }}>New Ride Request</div>
            </div>
            <div style={s.amountBanner}>
              <div style={{ fontSize: 11, letterSpacing: 1, color: "#92400E", fontWeight: 700, marginBottom: 4 }}>TOTAL AMOUNT</div>
              <div style={{ fontSize: 40, fontWeight: 900, color: "#1e3a8a", lineHeight: 1.1 }}>{formatINR(newOrder.order_total_amount)}</div>
            </div>
            <div style={{ padding: "20px 24px" }}>
              <div style={s.popupStop}>
                <div style={{ ...s.routeDot, background: "#2F50FF", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#2F50FF", letterSpacing: 0.5, marginBottom: 4 }}>PICKUP</div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: "#1e293b" }}>{newOrder.pickup_address}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                    {newOrder.pickup_contact_person_name} · {newOrder.pickup_contact_person_number}
                  </div>
                </div>
              </div>
              <div style={{ width: 2, height: 20, background: "#e2e8f0", margin: "6px 0 6px 8px" }} />
              <div style={s.popupStop}>
                <div style={{ ...s.routeDot, background: "#10B981", flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#10B981", letterSpacing: 0.5, marginBottom: 4 }}>DROP</div>
                  <div style={{ fontSize: 14, fontWeight: 500, color: "#1e293b" }}>{newOrder.drop_address}</div>
                  <div style={{ fontSize: 12, color: "#64748b", marginTop: 4 }}>
                    {newOrder.drop_contact_person_name} · {newOrder.drop_contact_person_number}
                  </div>
                </div>
              </div>
              {newOrder.order_distance && (
                <div style={{ fontSize: 13, color: "#64748b", display: "flex", alignItems: "center", gap: 6, marginTop: 12, paddingTop: 12, borderTop: "1px solid #f1f5f9" }}>
                  <FiNavigation size={13} /> {newOrder.order_distance} km
                </div>
              )}
            </div>
            <div style={{ display: "flex", gap: 12, padding: "0 24px 24px" }}>
              <button onClick={() => declineOrder(newOrder)} style={s.btnDecline}><FiXCircle size={18} /> Decline</button>
              <button onClick={() => acceptOrder(newOrder)} style={s.btnAccept}><FiCheckCircle size={18} /> Accept</button>
            </div>
          </div>
        </div>
      )}

      {/* Status Confirm Modal */}
      {statusConfirmModal?.show && (
        <div style={s.overlay}>
          <div style={s.confirmModal}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>{isOnline ? "🔴" : "🟢"}</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#0f172a" }}>Go {isOnline ? "Offline" : "Online"}?</div>
            <p style={{ fontSize: 14, color: "#64748b", marginBottom: 24, lineHeight: 1.6 }}>
              {isOnline ? "You won't receive new ride requests while offline." : "You'll start receiving ride requests and location will be tracked."}
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button onClick={() => setStatusConfirmModal(null)} style={s.cancelBtn}>Cancel</button>
              <button onClick={statusConfirmModal.onConfirm} style={{ ...s.primaryBtn, flex: 1, padding: "12px" }}>Confirm</button>
            </div>
          </div>
        </div>
      )}

      {/* Cannot Go Offline Modal */}
      {cannotGoOfflineModal && (
        <div style={s.overlay}>
          <div style={{ ...s.confirmModal, maxWidth: 320 }}>
            <div style={{ fontSize: 36, marginBottom: 12 }}>🚫</div>
            <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: "#0f172a" }}>Cannot Go Offline</div>
            <p style={{ fontSize: 14, color: "#64748b", marginBottom: 24, lineHeight: 1.5 }}>You have an active ride. Please complete the ride before changing your status to offline.</p>
            <button onClick={() => setCannotGoOfflineModal(false)} style={{ ...s.primaryBtn, background: "#EF4444", marginTop: 0 }}>Got it</button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(60px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>
    </div>
  );
}

// ─── Styles ────────────────────────────────────────────────────────────────────
const s: Record<string, React.CSSProperties> = {
  page: { padding: "16px 16px 40px", maxWidth: 600, margin: "0 auto", fontFamily: "'DM Sans', sans-serif" },
  loadingWrap: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 64 },
  spinner: { width: 36, height: 36, border: "3px solid #e2e8f0", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "spin 0.7s linear infinite" },
  topBar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  driverName: { fontSize: 22, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.3px" },
  statusBtn: { display: "flex", alignItems: "center", gap: 7, color: "#fff", border: "none", borderRadius: 40, padding: "9px 18px", fontWeight: 700, fontSize: 13, cursor: "pointer", transition: "opacity 0.2s" },
  balanceCard: { background: "linear-gradient(135deg, #0f172a 0%, #1e3a5f 100%)", borderRadius: 24, padding: "24px 24px 20px", marginBottom: 16, color: "#fff" },
  balanceLabel: { fontSize: 11, letterSpacing: 1.5, opacity: 0.6, fontWeight: 600, marginBottom: 6 },
  balanceAmount: { fontSize: 44, fontWeight: 900, letterSpacing: "-1px", lineHeight: 1, marginBottom: 16 },
  balanceRow: { display: "flex", alignItems: "center", opacity: 0.8, fontSize: 13 },
  balanceStat: { display: "flex", alignItems: "center", fontSize: 13 },
  card: { background: "#fff", borderRadius: 20, border: "1px solid #F1F5F9", padding: "20px", marginBottom: 16, boxShadow: "0 2px 8px rgba(0,0,0,0.04)" },
  cardTitle: { fontSize: 16, fontWeight: 800, color: "#0f172a", marginBottom: 16, display: "flex", alignItems: "center", gap: 8 },
  titleDot: { width: 8, height: 8, borderRadius: "50%", background: "#10B981" },
  countBadge: { background: "#2F50FF", color: "#fff", borderRadius: 20, padding: "2px 8px", fontSize: 12, fontWeight: 700, marginLeft: "auto" },
  activeCard: { background: "#fff", borderRadius: 20, border: "2px solid #2F50FF20", padding: "20px", marginBottom: 16, boxShadow: "0 4px 20px rgba(47,80,255,0.08)" },
  activeHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  activeIcon: { width: 40, height: 40, borderRadius: 12, background: "#2F50FF", display: "flex", alignItems: "center", justifyContent: "center" },
  activeTitle: { fontSize: 16, fontWeight: 800, color: "#0f172a" },
  activeAmount: { fontSize: 24, fontWeight: 900, color: "#2F50FF" },
  activeFooter: { display: "flex", gap: 16, marginBottom: 16, paddingTop: 12, borderTop: "1px solid #F1F5F9" },
  activeMeta: { display: "flex", alignItems: "center", fontSize: 12, color: "#64748b", background: "#F8FAFC", padding: "4px 10px", borderRadius: 20 },
  routeRow: { display: "flex", flexDirection: "column", gap: 0 },
  routeStop: { display: "flex", gap: 12, alignItems: "flex-start", paddingBottom: 4 },
  routeDot: { width: 12, height: 12, borderRadius: "50%", marginTop: 3, flexShrink: 0 },
  routeLine: { width: 2, height: 20, background: "#E2E8F0", marginLeft: 5, margin: "4px 0 4px 5px" },
  orderRow: { borderBottom: "1px solid #F8FAFC", paddingBottom: 16, marginBottom: 16 },
  pastRow: { borderBottom: "1px solid #F8FAFC", paddingBottom: 14, marginBottom: 14, cursor: "pointer" },
  orderChip: { background: "#F1F5F9", borderRadius: 20, padding: "2px 10px", fontSize: 12, color: "#64748b", fontWeight: 600 },
  addrRow: { display: "flex", alignItems: "center", gap: 6, marginBottom: 4 },
  addrText: { fontSize: 13, color: "#475569" },
  primaryBtn: { width: "100%", background: "#2F50FF", color: "#fff", border: "none", borderRadius: 40, padding: "13px 20px", fontWeight: 700, fontSize: 14, cursor: "pointer", transition: "opacity 0.2s", letterSpacing: "0.2px" },
  declineBtn: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "#FEF2F2", color: "#DC2626", border: "none", borderRadius: 40, padding: "10px", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  acceptBtnSmall: { flex: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, background: "#10B981", color: "#fff", border: "none", borderRadius: 40, padding: "10px", fontWeight: 700, fontSize: 13, cursor: "pointer" },
  cancelBtn: { flex: 1, background: "#F1F5F9", color: "#475569", border: "none", borderRadius: 40, padding: "12px 20px", fontWeight: 600, fontSize: 14, cursor: "pointer" },
  overlay: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(4px)", display: "flex", alignItems: "flex-end", justifyContent: "center", zIndex: 1000, animation: "fadeIn 0.2s ease", padding: "16px" },
  popup: { background: "#fff", borderRadius: 32, width: "100%", maxWidth: 480, overflow: "hidden", animation: "slideUp 0.35s cubic-bezier(0.2,0.9,0.4,1.05)" },
  popupHeader: { background: "linear-gradient(135deg, #1e3a8a, #2F50FF)", padding: "24px", textAlign: "center" },
  amountBanner: { background: "#FFFBEB", borderBottom: "1px solid #FDE68A", padding: "16px 24px", textAlign: "center" },
  popupStop: { display: "flex", gap: 12, alignItems: "flex-start", marginBottom: 4 },
  btnDecline: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#FEF2F2", color: "#DC2626", border: "none", borderRadius: 60, padding: "14px", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  btnAccept: { flex: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#10B981", color: "#fff", border: "none", borderRadius: 60, padding: "14px", fontWeight: 700, fontSize: 15, cursor: "pointer", boxShadow: "0 4px 12px rgba(16,185,129,0.3)" },
  confirmModal: { background: "#fff", borderRadius: 28, padding: "32px 28px", width: "100%", maxWidth: 360, textAlign: "center", animation: "slideUp 0.3s ease", marginBottom: 40 },
  badge: { padding: "2px 8px", borderRadius: 20, fontSize: 11, fontWeight: 600 },
};

// Add Transaction type for local use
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