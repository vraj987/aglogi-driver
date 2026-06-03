import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  FiPackage, FiNavigation, FiChevronDown, FiChevronUp,
  FiDollarSign, FiPhone, FiCheckCircle, FiMapPin, FiLoader
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";
import { useTitle } from "@/components/AppShell";

export const Route = createFileRoute("/_app/orders/$id/track")({ component: Track });

const API_URL = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;
const LOCATION_INTERVAL_MS = 20000; // 20 seconds
const REQUEST_TIMEOUT_MS = 20000;   // 20 seconds timeout for all API calls

interface OrderData {
  order_id: string;
  order_datetime: string;
  status: number;
  status_label: string;
  eta: number | null;
  driver_distance: number | null;
  pickup: { lat: string; lng: string; address: string; house_apt: string; person_name: string; person_phone: string };
  drop: { lat: string; lng: string; address: string; house_apt: string; person_name: string; person_phone: string };
  fare: { distance: string; distance_amount: string; platform_fee: string; gst_amount: string; total_amount: string };
  total_weight: string;
  driver: {
    id: string; name: string; mobile: string; vehicle_number: string;
    rating: string; image: string; status: string;
    current_location?: { lat: string; lng: string; last_update: string };
  } | null;
  products: Array<{ size_name: string; qty: number; weight_each: number; total_weight: number }>;
  payment_mode: string;
  payment_status: string;
  vehicle: { type_id: string; type_name: string; number: string };
  status_history: Array<{ history_id: string; status: number; status_label: string; change_time: string }>;
}

const STATUS_CFG: Record<number, { label: string; sub: string; icon: string; color: string; bg: string }> = {
  2: { label: "Finding Driver", sub: "Looking for the best nearby driver", icon: "🔍", color: "text-amber-700", bg: "bg-amber-50" },
  3: { label: "Driver Assigned", sub: "Driver is heading to pickup location", icon: "🚗", color: "text-blue-700", bg: "bg-blue-50" },
  4: { label: "Arrived at Pickup", sub: "Driver has reached the pickup point", icon: "📍", color: "text-indigo-700", bg: "bg-indigo-50" },
  5: { label: "Package Picked Up", sub: "Items collected, heading to drop", icon: "📦", color: "text-purple-700", bg: "bg-purple-50" },
  6: { label: "Out for Delivery", sub: "On the way to drop location", icon: "🚚", color: "text-teal-700", bg: "bg-teal-50" },
  7: { label: "Arrived at Drop", sub: "Driver has reached the drop point", icon: "🏁", color: "text-green-700", bg: "bg-green-50" },
};

function Track() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const user = useUser();
  const { setTitle } = useTitle();
  const driverId = user?.driverId;
  const isDriverOnline = user?.driver_status === "Online";

  // Location tracking state
  const locationIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [lastLocationSent, setLastLocationSent] = useState<Date | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  const [order, setOrder] = useState<OrderData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDelivered, setShowDelivered] = useState(false);
  const [showFare, setShowFare] = useState(false);
  const [showProducts, setShowProducts] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const [confirmModal, setConfirmModal] = useState<{ show: boolean; onConfirm: () => void; title: string; message: string } | null>(null);
  const [otpModal, setOtpModal] = useState<{ show: boolean; onVerify: (otp: string) => void; title: string; description: string } | null>(null);
  const [otpValue, setOtpValue] = useState("");
  const [pendingOtpAction, setPendingOtpAction] = useState<"pickup" | "delivery" | null>(null);
  const modalShownRef = useRef(false);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Helper to perform fetch with timeout
  const fetchWithTimeout = useCallback(async (url: string, options: RequestInit) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timeoutId);
      return response;
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  }, []);

  // ---------- Location API ----------
  const sendLocation = useCallback(async (lat: number, lng: number) => {
    if (!driverId) return;
    try {
      const now = new Date();
      const fd = new FormData();
      fd.append("driver_id", driverId);
      fd.append("driver_lat", String(lat));
      fd.append("driver_long", String(lng));
      fd.append("driver_last_location_time", now.toISOString().slice(0, 19).replace("T", " "));

      const res = await fetchWithTimeout(`${API_URL}logi_update_driver_location.php`, { method: "POST", body: fd });
      const data = await res.json();

      if (data.status === 1) {
        setLastLocationSent(now);
        setLocationError(null);
      } else {
        setLocationError("Server rejected location update");
      }
    } catch (err) {
      console.error("Location send error:", err);
      setLocationError("Network error while updating location");
    }
  }, [driverId, fetchWithTimeout]);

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
    getCurrentLocation();
    locationIntervalRef.current = setInterval(getCurrentLocation, LOCATION_INTERVAL_MS);
    return () => {
      if (locationIntervalRef.current) clearInterval(locationIntervalRef.current);
    };
  }, [getCurrentLocation]);

  // ---------- Order API helpers ----------
  const updateOrderStatus = async (newStatus: number, lat?: number, lng?: number, otp?: string) => {
    if (!order) return false;
    const formData = new FormData();
    formData.append("company_id", COMPANY_ID);
    formData.append("order_id", order.order_id);
    formData.append("new_status", String(newStatus));
    if (driverId) formData.append("driver_id", driverId);
    if (lat !== undefined && lng !== undefined) {
      formData.append("driver_lat", String(lat));
      formData.append("driver_long", String(lng));
    }
    if (otp) formData.append("otp", otp);
    try {
      const res = await fetchWithTimeout(`${API_URL}logi_update_order_status.php`, { method: "POST", body: formData });
      const data = await res.json();
      return { ok: data.status === "1", message: data.message, otp: data.otp };
    } catch {
      return { ok: false, message: "Network error or timeout" };
    }
  };

  // Confirmed Start Pickup (status 4 -> 5)
  const handleStartPickupConfirmed = async () => {
    setActionLoading(true);
    const { ok, message } = await updateOrderStatus(5);
    if (ok) {
      await fetchOrder();
    } else {
      alert(message || "Failed to start pickup");
    }
    setActionLoading(false);
    setConfirmModal(null);
  };

  // Start Pickup - opens confirmation modal
  const handleStartPickup = () => {
    setConfirmModal({
      show: true,
      title: "Confirm Pickup",
      message: "Are you sure you want to start pickup? This will mark the package as picked up.",
      onConfirm: handleStartPickupConfirmed,
    });
  };

  const verifyPickupOtp = async (otp: string) => {
    setActionLoading(true);
    const { ok, message } = await updateOrderStatus(6, undefined, undefined, otp);
    if (ok) {
      await fetchOrder();
      setOtpModal(null);
      setOtpValue("");
    } else {
      alert(message || "Invalid OTP");
    }
    setActionLoading(false);
    setPendingOtpAction(null);
  };

  const handleReachedDropConfirmed = async () => {
    setActionLoading(true);
    let lat = 0, lng = 0;
    if (navigator.geolocation) {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject)
      );
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    }
    const { ok, message } = await updateOrderStatus(7, lat, lng);
    if (ok) {
      await fetchOrder();
    } else {
      alert(message || "Failed to update drop arrival");
    }
    setActionLoading(false);
    setConfirmModal(null);
  };

  const handleReachedDrop = () => {
    setConfirmModal({
      show: true,
      title: "Confirm Drop Arrival",
      message: "Are you at the drop location?",
      onConfirm: handleReachedDropConfirmed,
    });
  };

  const verifyDeliveryOtp = async (otp: string) => {
    setActionLoading(true);
    const { ok, message } = await updateOrderStatus(8, undefined, undefined, otp);
    if (ok) {
      await fetchOrder();
      setOtpModal(null);
      setOtpValue("");
      setShowDelivered(true);
      setTimeout(() => {
        nav({ to: "/" });
      }, 2000);
    } else {
      alert(message || "Invalid OTP");
    }
    setActionLoading(false);
    setPendingOtpAction(null);
  };

  const handleReachedPickupConfirmed = async () => {
    setActionLoading(true);
    let lat = 0, lng = 0;
    if (navigator.geolocation) {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject)
      );
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    }
    const { ok } = await updateOrderStatus(4, lat, lng);
    if (ok) fetchOrder();
    else alert("Failed to update status");
    setActionLoading(false);
    setConfirmModal(null);
  };

  const handleReachedPickup = () => {
    setConfirmModal({
      show: true,
      title: "Confirm Arrival",
      message: "Have you reached the pickup location?",
      onConfirm: handleReachedPickupConfirmed,
    });
  };

  const openDirections = (addr: string, lat: string, lng: string) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(addr)}&destination_place_id=${lat},${lng}`;
    window.open(url, "_blank");
  };

  const fetchOrder = useCallback(async () => {
    if (!driverId) return;
    try {
      const fd = new FormData();
      fd.append("company_id", COMPANY_ID);
      fd.append("driver_id", driverId);
      fd.append("order_id", id);
      const res = await fetchWithTimeout(`${API_URL}logi_get_orders.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === "1" && data.result?.length) {
        const o: OrderData = data.result[0];
        setOrder(o);
        if (o.status === 8 && !showDelivered) setShowDelivered(true);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [driverId, id, showDelivered, fetchWithTimeout]);

  // Auto OTP modals
  useEffect(() => {
    if (!order) return;
    const status = order.status;
    if (status === 5 && !otpModal && !modalShownRef.current && pendingOtpAction !== "pickup") {
      modalShownRef.current = true;
      setPendingOtpAction("pickup");
      setOtpModal({
        show: true,
        title: "Enter Pickup OTP",
        description: "Ask the pickup person for the 4-digit OTP",
        onVerify: (otp) => verifyPickupOtp(otp),
      });
    } else if (status === 7 && !otpModal && !modalShownRef.current && pendingOtpAction !== "delivery") {
      modalShownRef.current = true;
      setPendingOtpAction("delivery");
      setOtpModal({
        show: true,
        title: "Enter Delivery OTP",
        description: `OTP sent to ${order.drop.person_phone}. Ask the recipient for the code.`,
        onVerify: (otp) => verifyDeliveryOtp(otp),
      });
    }
  }, [order, otpModal, pendingOtpAction]);

  useEffect(() => {
    if (!otpModal) {
      modalShownRef.current = false;
      setPendingOtpAction(null);
    }
  }, [otpModal]);

  // Poll order updates every 7 seconds
  useEffect(() => {
    if (!driverId) return;
    fetchOrder();
    intervalRef.current = setInterval(fetchOrder, 7000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchOrder, driverId]);

  useEffect(() => {
    if (order) setTitle(`Order #${order.order_id} – ${order.status_label}`);
    return () => setTitle("");
  }, [order, setTitle]);

  if (!driverId || loading) return <Loader />;
  if (!order) return <div className="p-8 text-center text-gray-400">Order not found</div>;

  const status = order.status;
  const cfg = STATUS_CFG[status];

  let driverActionButton = null;
  if (status === 3) {
    driverActionButton = {
      label: "🚚 Reached Pickup",
      onClick: handleReachedPickup,
    };
  } else if (status === 4) {
    driverActionButton = {
      label: "📦 Start Pickup",
      onClick: handleStartPickup,
    };
  } else if (status === 6) {
    driverActionButton = {
      label: "🏁 Reached Drop Location",
      onClick: handleReachedDrop,
    };
  }

  const formatTime = (date: Date) =>
    date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });

  const renderActionButton = () => {
    if (!driverActionButton) return null;
    return (
      <button
        onClick={driverActionButton.onClick}
        disabled={actionLoading}
        className="w-full bg-blue-600 text-white font-bold py-4 rounded-2xl shadow-md flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-70"
      >
        {actionLoading ? (
          <>
            <FiLoader className="animate-spin" size={20} />
            Processing...
          </>
        ) : (
          driverActionButton.label
        )}
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Location status bar */}
      {isDriverOnline && (
        <div className="sticky top-0 z-10 bg-white border-b border-gray-100 px-4 py-2 text-xs flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <div
              className={`w-2 h-2 rounded-full ${locationError ? "bg-red-500" : "bg-green-500"} animate-pulse`}
            />
            <span className="text-gray-600">
              {locationError
                ? locationError
                : lastLocationSent
                ? `📍 Location updated ${formatTime(lastLocationSent)}`
                : "📍 Acquiring location…"}
            </span>
          </div>
          <FiMapPin className="text-gray-400" size={14} />
        </div>
      )}

      {/* Delivered success popup */}
      {showDelivered && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className="bg-white rounded-3xl p-8 text-center shadow-2xl w-full max-w-sm animate-fade-in-up">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <FiCheckCircle className="text-green-600 text-4xl" />
            </div>
            <div className="text-2xl font-bold text-gray-800 mb-2">Order Delivered!</div>
            <p className="text-gray-500 text-sm mb-6">Package successfully delivered. Redirecting...</p>
            <div className="w-full bg-gray-200 rounded-full h-1.5 overflow-hidden">
              <div className="bg-green-500 h-1.5 rounded-full animate-progress"></div>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 mt-4 space-y-3">
        {renderActionButton()}

        {cfg && (
          <div className={`rounded-2xl p-4 ${cfg.bg} ${cfg.color} flex items-center gap-3`}>
            <span className="text-2xl">{cfg.icon}</span>
            <div>
              <div className="font-bold">{cfg.label}</div>
              <div className="text-sm opacity-80">{cfg.sub}</div>
            </div>
          </div>
        )}

        {/* Pickup / Drop Cards */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-green-100 flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
                </div>
                <span className="font-semibold text-green-700">Pickup</span>
              </div>
              <div className="flex gap-2">
                <a
                  href={`tel:${order.pickup.person_phone}`}
                  className="p-2 bg-blue-100 rounded-full text-blue-700 hover:bg-blue-200 transition"
                >
                  <FiPhone size={18} />
                </a>
                <button
                  onClick={() =>
                    openDirections(order.pickup.address, order.pickup.lat, order.pickup.lng)
                  }
                  className="p-2 bg-gray-100 rounded-full text-gray-700 hover:bg-gray-200 transition"
                >
                  <FiNavigation size={18} />
                </button>
              </div>
            </div>
            <p className="text-sm text-gray-700 pl-9">{order.pickup.address}</p>
            {order.pickup.house_apt && (
              <p className="text-xs text-gray-500 mt-0.5 pl-9">Apt: {order.pickup.house_apt}</p>
            )}
            <div className="flex items-center gap-2 mt-2 pl-9 text-xs text-gray-500">
              <span>{order.pickup.person_name}</span>
              <span className="text-gray-300">·</span>
              <span>{order.pickup.person_phone}</span>
            </div>
          </div>
          <div className="flex items-center pl-[22px]">
            <div className="w-0.5 h-4 border-l-2 border-dashed border-gray-300" />
            <span className="text-xs text-gray-400 pl-2">{order.fare.distance} km</span>
          </div>
          <div className="p-4 pt-0">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-red-100 flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                </div>
                <span className="font-semibold text-red-600">Drop</span>
              </div>
              <div className="flex gap-2">
                <a
                  href={`tel:${order.drop.person_phone}`}
                  className="p-2 bg-blue-100 rounded-full text-blue-700 hover:bg-blue-200 transition"
                >
                  <FiPhone size={18} />
                </a>
                <button
                  onClick={() =>
                    openDirections(order.drop.address, order.drop.lat, order.drop.lng)
                  }
                  className="p-2 bg-gray-100 rounded-full text-gray-700 hover:bg-gray-200 transition"
                >
                  <FiNavigation size={18} />
                </button>
              </div>
            </div>
            <p className="text-sm text-gray-700 pl-9">{order.drop.address}</p>
            {order.drop.house_apt && (
              <p className="text-xs text-gray-500 mt-0.5 pl-9">Apt: {order.drop.house_apt}</p>
            )}
            <div className="flex items-center gap-2 mt-2 pl-9 text-xs text-gray-500">
              <span>{order.drop.person_name}</span>
              <span className="text-gray-300">·</span>
              <span>{order.drop.person_phone}</span>
            </div>
          </div>
        </div>

        {/* Products */}
        <div className="bg-white rounded-2xl shadow-sm">
          <button
            onClick={() => setShowProducts((v) => !v)}
            className="w-full flex justify-between px-4 py-3.5"
          >
            <span className="flex items-center gap-2 font-semibold">
              <FiPackage /> Items ({order.products.length})
            </span>
            <span>{showProducts ? <FiChevronUp /> : <FiChevronDown />}</span>
          </button>
          {showProducts && (
            <div className="px-4 pb-4 border-t pt-3 space-y-2">
              {order.products.map((p, i) => (
                <div key={i} className="flex justify-between bg-gray-50 rounded-xl px-3 py-2">
                  <span>
                    {p.size_name} (x{p.qty})
                  </span>
                  <span className="font-bold">{p.total_weight} kg</span>
                </div>
              ))}
              <div className="flex justify-between font-bold pt-1 border-t">
                <span>Total</span>
                <span>{order.total_weight} kg</span>
              </div>
            </div>
          )}
        </div>

        {/* Fare */}
        <div className="bg-white rounded-2xl shadow-sm">
          <button
            onClick={() => setShowFare((v) => !v)}
            className="w-full flex justify-between px-4 py-3.5"
          >
            <span className="flex items-center gap-2 font-semibold">
              <FiDollarSign /> Total Amount
            </span>
            <span className="text-blue-600">
              ₹{parseFloat(order.fare.total_amount).toFixed(2)}
            </span>
          </button>
        </div>
      </div>

      {/* Confirmation Modal - Cancel button hidden when loading */}
      {confirmModal?.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold mb-2">{confirmModal.title}</h3>
            <p className="text-gray-600 mb-6">{confirmModal.message}</p>
            <div className="flex gap-3">
              {!actionLoading && (
                <button
                  onClick={() => setConfirmModal(null)}
                  className="flex-1 py-3 rounded-xl border border-gray-300"
                >
                  Cancel
                </button>
              )}
              <button
                onClick={confirmModal.onConfirm}
                disabled={actionLoading}
                className="flex-1 bg-blue-600 text-white py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {actionLoading ? <FiLoader className="animate-spin" size={18} /> : "Yes, Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OTP Modal - Cancel button hidden when loading */}
      {otpModal?.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6">
            <h3 className="text-lg font-bold mb-1">{otpModal.title}</h3>
            <p className="text-gray-500 text-sm mb-4">{otpModal.description}</p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={otpValue}
              onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="Enter 4-digit OTP"
              className="w-full p-3 border rounded-xl text-center text-2xl tracking-widest mb-6"
              autoFocus
              disabled={actionLoading}
            />
            <div className="flex gap-3">
              {!actionLoading && (
                <button
                  onClick={() => {
                    setOtpModal(null);
                    setOtpValue("");
                  }}
                  className="flex-1 py-3 rounded-xl border border-gray-300"
                >
                  Cancel
                </button>
              )}
              <button
                onClick={() => otpModal.onVerify(otpValue)}
                disabled={actionLoading}
                className="flex-1 bg-green-600 text-white py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-70"
              >
                {actionLoading ? <FiLoader className="animate-spin" size={18} /> : "Verify & Continue"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Loader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-3">
      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      <p className="text-gray-400">Loading order details...</p>
    </div>
  );
}