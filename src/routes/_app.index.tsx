import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FiChevronRight, FiTruck, FiMapPin, FiNavigation } from "react-icons/fi";
import { useUser } from "@/lib/auth-store";

export const Route = createFileRoute("/_app/")({ component: Home });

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
  };
  drop: {
    address: string;
    person_name: string;
    person_phone: string;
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

function Home() {
  const nav = useNavigate();
  const user = useUser();
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [recentOrders, setRecentOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; address: string } | null>(null);
  const [locationLoading, setLocationLoading] = useState(true);
  const [locationError, setLocationError] = useState<string | null>(null);

  const dealerId = user?.dealerId;   // ✅ use dealerId from auth store

  useEffect(() => {
    if (!dealerId) return;            // wait until dealer is loaded
    fetchOrders();
    getUserLocation();
  }, [dealerId]);                     // re-fetch when dealerId changes (e.g., login)

  const getUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser");
      setLocationLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;

        try {
          const response = await fetch(
            `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${import.meta.env.VITE_GOOGLE_MAPS_API_KEY}`
          );
          const data = await response.json();
          const address = data.results[0]?.formatted_address || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

          setUserLocation({
            lat: latitude,
            lng: longitude,
            address: address
          });
        } catch (error) {
          setUserLocation({
            lat: latitude,
            lng: longitude,
            address: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`
          });
        }
        setLocationLoading(false);
      },
      (error) => {
        console.error("Location error:", error);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setLocationError("Location permission denied. Please enable location access to use this feature.");
            break;
          case error.POSITION_UNAVAILABLE:
            setLocationError("Location information is unavailable.");
            break;
          case error.TIMEOUT:
            setLocationError("Location request timed out.");
            break;
          default:
            setLocationError("Unable to get your location.");
        }
        setLocationLoading(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const requestLocationPermission = () => {
    setLocationLoading(true);
    setLocationError(null);
    getUserLocation();
  };

  const fetchOrders = async () => {
    if (!dealerId) return;

    try {
      // Fetch active orders
      const formData = new FormData();
      formData.append("company_id", COMPANY_ID);
      formData.append("dealer_id", dealerId);          // ✅ correct field
      formData.append("status_filter", "active");

      const response = await fetch(`${API_URL}logi_get_orders.php`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();
      if (data.status === "1") {
        const active = data.result.filter((o: Order) => o.is_active === true);
        setActiveOrders(active);

        // Fetch recent orders (all orders, then slice)
        const allOrdersFormData = new FormData();
        allOrdersFormData.append("company_id", COMPANY_ID);
        allOrdersFormData.append("dealer_id", dealerId);   // ✅ correct field

        const allResponse = await fetch(`${API_URL}logi_get_orders.php`, {
          method: "POST",
          body: allOrdersFormData,
        });

        const allData = await allResponse.json();
        if (allData.status === "1") {
          const recentOnly = allData.result.filter(
            (o: Order) => o.is_active !== true
          );

          setRecentOrders(recentOnly.slice(0, 3));
        }
      }
    } catch (error) {
      console.error("Error fetching orders:", error);
    } finally {
      setLoading(false);
    }
  };

  const getDisplayAddress = () => {
    if (locationLoading) return "Getting your location...";
    if (locationError) return "Location access required";
    if (userLocation?.address) return userLocation.address;
    return user?.address || "Set your pickup location";
  };

  // Show a loader while the dealerId is not yet available
  if (!dealerId) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        <div style={{ width: 40, height: 40, border: "3px solid #e5e7eb", borderTopColor: "var(--brand-primary)", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" }} />
        <p style={{ marginTop: 16, color: "var(--text-secondary)" }}>Loading your account...</p>
      </div>
    );
  }

  return (
    <div className="ag-fade-in" style={{ padding: "16px" }}>
      <div style={{ padding: "4px 4px 12px" }}>
        <h1 style={{ fontSize: 22, fontWeight: 800 }}>Hey, {user?.firstName ?? "there"} 👋</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14, marginTop: 2 }}>What are you shipping today?</p>
      </div>

      {/* Active Orders Section */}
      {activeOrders.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          {activeOrders.map((order) => (
            <button
              key={order.order_id}
              onClick={() => nav({ to: "/orders/$id/track", params: { id: order.order_id } })}
              style={{
                width: "100%",
                textAlign: "left",
                background: "linear-gradient(135deg, var(--brand-primary), var(--brand-primary-dark))",
                color: "#fff",
                borderRadius: 16,
                padding: 16,
                display: "flex",
                alignItems: "center",
                gap: 12,
                border: "none",
                marginBottom: 12,
                cursor: "pointer",
              }}
            >
              <FiTruck size={32} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, opacity: 0.85 }}>Active Order</div>
                <div style={{ fontWeight: 800, fontSize: 16 }}>{order.vehicle.type_name}</div>
                <div style={{ fontSize: 12, opacity: 0.9 }}>{order.status_label}</div>
              </div>
              <span style={{ background: "rgba(255,255,255,0.2)", border: "1px solid rgba(255,255,255,0.4)", padding: "6px 12px", borderRadius: 20, fontSize: 13, fontWeight: 700 }}>Track →</span>
            </button>
          ))}
        </div>
      )}

      {/* Book a Delivery Card */}
      <div className="ag-card" style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: 16, fontWeight: 800, marginBottom: 12 }}>Book a Delivery</h2>
        <button onClick={() => nav({ to: "/booking/step1" })} style={{ width: "100%", background: "transparent", border: "none", padding: 0, textAlign: "left", cursor: "pointer" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start", padding: "8px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 24 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#16A34A" }} />
              <span style={{ width: 1, height: 28, borderLeft: "1.5px dashed #cbd5e1", margin: "4px 0" }} />
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#DC2626" }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 2 }}>{user?.firstName} {user?.lastName} · {user?.mobile}</div>

              {/* Dynamic Location Display */}
              <div style={{
                fontSize: 13,
                color: locationError ? "#DC2626" : "var(--text-secondary)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                marginBottom: 16,
                display: "flex",
                alignItems: "center",
                gap: 6
              }}>
                <FiMapPin size={12} color={locationError ? "#DC2626" : "#16A34A"} />
                <span>{getDisplayAddress()}</span>
                {locationError && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      requestLocationPermission();
                    }}
                    style={{
                      background: "#2F50FF",
                      color: "#fff",
                      border: "none",
                      borderRadius: 20,
                      padding: "4px 12px",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      marginLeft: 8,
                      whiteSpace: "nowrap"
                    }}
                  >
                    Allow Location
                  </button>
                )}
              </div>

              <div style={{ border: "2px solid var(--brand-primary)", borderRadius: 24, padding: "10px 16px", display: "flex", alignItems: "center", gap: 8, color: "var(--text-light)", fontSize: 14 }}>
                <span style={{ flex: 1 }}>Where is your Drop?</span>
              </div>
            </div>
          </div>
        </button>
      </div>

      <button onClick={() => nav({ to: "/booking/step1" })} className="ag-btn-primary" style={{ height: 52, marginBottom: 16 }}>
        Book New Delivery
      </button>

      {/* Recent Orders Section */}
      <div className="ag-card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <h2 style={{ fontSize: 16, fontWeight: 800 }}>Recent Orders</h2>
          <Link to="/orders" style={{ color: "var(--brand-primary)", fontWeight: 700, fontSize: 13, textDecoration: "none" }}>See All →</Link>
        </div>
        {loading ? (
          <div style={{ textAlign: "center", padding: "20px" }}>
            <div style={{ width: 30, height: 30, border: "2px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto" }} />
          </div>
        ) : recentOrders.length === 0 ? (
          <div style={{ textAlign: "center", padding: "20px", color: "var(--text-secondary)" }}>
            No orders yet
          </div>
        ) : (
          recentOrders.map((o) => (
            <Link key={o.order_id}
              to="/orders/$id"
              params={{ id: o.order_id }} style={{
                display: "flex", alignItems: "center", gap: 12, padding: "12px 0",
                borderBottom: "1px solid var(--border-soft)", textDecoration: "none", color: "inherit",
              }}>
              <div style={{ width: 40, height: 40, borderRadius: "50%", background: "var(--surface-2)", display: "grid", placeItems: "center", fontSize: 22 }}>📦</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{o.vehicle.type_name}</div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{new Date(o.order_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</div>
              </div>
              <div style={{ fontWeight: 800, fontSize: 15 }}>₹{parseFloat(o.fare.total_amount).toFixed(0)}</div>
              <FiChevronRight color="var(--text-light)" />
            </Link>
          ))
        )}
      </div>

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}