import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useJsApiLoader, GoogleMap } from "@react-google-maps/api";
import {
  FiMapPin, FiPhone, FiPackage, FiMinimize2,
  FiChevronDown, FiChevronUp, FiDollarSign, FiCreditCard, FiStar
} from "react-icons/fi";
import { useUser } from "@/lib/auth-store";
import { useTitle } from "@/components/AppShell";

export const Route = createFileRoute("/_app/orders/$id/track")({ component: Track });

const API_URL    = import.meta.env.VITE_API_URL;
const COMPANY_ID = import.meta.env.VITE_COMPANY_ID;
const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

interface LatLng { lat: number; lng: number }

interface OrderData {
  order_id: string;
  order_datetime: string;
  status: number;
  status_label: string;
  eta: number | null;
  driver_distance: number | null;
  pickup: { lat: string; lng: string; address: string; house_apt: string; person_name: string; person_phone: string };
  drop:   { lat: string; lng: string; address: string; house_apt: string; person_name: string; person_phone: string };
  fare:   { distance: string; distance_amount: string; platform_fee: string; gst_amount: string; total_amount: string };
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

const STATUS_CFG: Record<number, { label: string; sub: string; icon: string; color: string; bg: string; border: string; step: number }> = {
  2: { label: "Finding Driver",    sub: "Looking for the best nearby driver",   icon: "🔍", color: "text-amber-700",  bg: "bg-amber-50",  border: "border-amber-200",  step: 1 },
  3: { label: "Driver Assigned",   sub: "Driver is heading to pickup location", icon: "🚗", color: "text-blue-700",   bg: "bg-blue-50",   border: "border-blue-200",   step: 2 },
  4: { label: "Arrived at Pickup", sub: "Driver has reached the pickup point",  icon: "📍", color: "text-indigo-700", bg: "bg-indigo-50", border: "border-indigo-200", step: 3 },
  5: { label: "Package Picked Up", sub: "Items collected, heading to you",      icon: "📦", color: "text-purple-700", bg: "bg-purple-50", border: "border-purple-200", step: 4 },
  6: { label: "Out for Delivery",  sub: "Your package is on the way",           icon: "🚚", color: "text-teal-700",   bg: "bg-teal-50",   border: "border-teal-200",   step: 5 },
  7: { label: "Arrived at Drop",   sub: "Driver has reached your location",     icon: "🏁", color: "text-green-700",  bg: "bg-green-50",  border: "border-green-200",  step: 6 },
};

const STEPS = [
  { step: 1, label: "Finding"   },
  { step: 2, label: "Assigned"  },
  { step: 3, label: "At Pickup" },
  { step: 4, label: "Picked Up" },
  { step: 5, label: "On Way"    },
  { step: 6, label: "Arrived"   },
];

function makePinUrl(fill: string, letter: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46">
    <path d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 28 18 28S36 31.5 36 18C36 8.06 27.94 0 18 0z" fill="${fill}" stroke="white" stroke-width="1.5"/>
    <circle cx="18" cy="18" r="9" fill="white"/>
    <text x="18" y="22" text-anchor="middle" font-size="11" font-family="Arial,sans-serif" fill="${fill}" font-weight="bold">${letter}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
function makeDriverUrl() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="50" height="50" viewBox="0 0 50 50">
    <circle cx="25" cy="25" r="23" fill="transparent" stroke-width="2.5"/>
    <text x="25" y="33" text-anchor="middle" font-size="24" fill="white">🚚</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function fitOnce(map: google.maps.Map, pins: LatLng[]) {
  if (!pins.length) return;
  if (pins.length === 1) { map.setCenter(pins[0]); map.setZoom(15); return; }
  const b = new window.google.maps.LatLngBounds();
  pins.forEach(p => b.extend(p));
  map.fitBounds(b, { top: 70, right: 50, bottom: 70, left: 50 });
}

function Track() {
  const { id }   = Route.useParams();
  const nav      = useNavigate();
  const user     = useUser();
  const dealerId = user?.dealerId;
  const { setTitle } = useTitle();

  const { isLoaded: mapsLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: GOOGLE_MAPS_API_KEY,
    libraries: ["places"],
  });

  const [order,         setOrder]         = useState<OrderData | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [showMap,       setShowMap]       = useState(false);
  const [showDelivered, setShowDelivered] = useState(false);
  const [showFare,      setShowFare]      = useState(false);
  const [showProducts,  setShowProducts]  = useState(false);
  const [pickupPinEnabled, setPickupPinEnabled] = useState(true);

  const mapRef          = useRef<google.maps.Map | null>(null);
  const pickupMarkerRef = useRef<google.maps.Marker | null>(null);
  const dropMarkerRef   = useRef<google.maps.Marker | null>(null);
  const driverMarkerRef = useRef<google.maps.Marker | null>(null);
  const mapFittedRef    = useRef(false);
  const lastDriverPosRef= useRef<LatLng | null>(null);

  const intervalRef   = useRef<ReturnType<typeof setInterval> | null>(null);
  const orderRef      = useRef<OrderData | null>(null);
  const showMapRef    = useRef(false);
  useEffect(() => { showMapRef.current = showMap; }, [showMap]);

  // ---- Markers update (FIX: driver now shows for status 6 & 7) ----
  const syncMarkers = useCallback((o: OrderData) => {
    const map = mapRef.current;
    if (!map) return;

    const status = o.status;
    const pickup: LatLng = { lat: parseFloat(o.pickup.lat), lng: parseFloat(o.pickup.lng) };
    const drop:   LatLng = { lat: parseFloat(o.drop.lat),   lng: parseFloat(o.drop.lng)   };
    const dLat = o.driver?.current_location?.lat;
    const dLng = o.driver?.current_location?.lng;
    const driverPos: LatLng | null =
      dLat && dLng && parseFloat(dLat) !== 0 && parseFloat(dLng) !== 0
        ? { lat: parseFloat(dLat), lng: parseFloat(dLng) }
        : null;

    const needPickup = status >= 2 && status <= 7;
    const needDrop   = status === 6 || status === 7;
    // ✅ FIX: driver appears for statuses 3,4,5,6,7
    const needDriver = (status === 3 || status === 4 || status === 5 || status === 6 || status === 7) && driverPos !== null;

    // Pickup marker
    const shouldShowPickup = needPickup && pickupPinEnabled;
    if (shouldShowPickup) {
      if (!pickupMarkerRef.current) {
        pickupMarkerRef.current = new window.google.maps.Marker({
          map,
          position: pickup,
          title: "Pickup",
          icon: { url: makePinUrl("#16a34a","P"), scaledSize: new window.google.maps.Size(36,46), anchor: new window.google.maps.Point(18,46) },
        });
      } else {
        pickupMarkerRef.current.setPosition(pickup);
        pickupMarkerRef.current.setMap(map);
      }
    } else {
      pickupMarkerRef.current?.setMap(null);
    }

    // Drop marker
    if (needDrop) {
      if (!dropMarkerRef.current) {
        dropMarkerRef.current = new window.google.maps.Marker({
          map,
          position: drop,
          title: "Drop",
          icon: { url: makePinUrl("#dc2626","D"), scaledSize: new window.google.maps.Size(36,46), anchor: new window.google.maps.Point(18,46) },
        });
      } else {
        dropMarkerRef.current.setPosition(drop);
        dropMarkerRef.current.setMap(map);
      }
    } else {
      dropMarkerRef.current?.setMap(null);
    }

    // Driver marker (now includes status 6 and 7)
    if (needDriver && driverPos) {
      const lastPos = lastDriverPosRef.current;
      const changed = !lastPos ||
        Math.abs(lastPos.lat - driverPos.lat) > 0.00001 ||
        Math.abs(lastPos.lng - driverPos.lng) > 0.00001;

      if (changed) {
        lastDriverPosRef.current = driverPos;
        if (!driverMarkerRef.current) {
          driverMarkerRef.current = new window.google.maps.Marker({
            map,
            position: driverPos,
            title: `Driver: ${o.driver?.name}`,
            icon: { url: makeDriverUrl(), scaledSize: new window.google.maps.Size(50,50), anchor: new window.google.maps.Point(25,25) },
            zIndex: 10,
          });
        } else {
          driverMarkerRef.current.setPosition(driverPos);
          driverMarkerRef.current.setMap(map);
        }
      }
    } else {
      driverMarkerRef.current?.setMap(null);
      lastDriverPosRef.current = null;
    }

    // Fit bounds only once
    if (!mapFittedRef.current) {
      const pins: LatLng[] = [];
      if (shouldShowPickup) pins.push(pickup);
      if (needDrop)         pins.push(drop);
      if (needDriver && driverPos) pins.push(driverPos);
      if (pins.length) fitOnce(map, pins);
      mapFittedRef.current = true;
    }
  }, [pickupPinEnabled]);

  // React to toggle changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !order) return;
    const status = order.status;
    const needPickup = status >= 2 && status <= 7;
    const shouldShow = needPickup && pickupPinEnabled;
    if (pickupMarkerRef.current) {
      pickupMarkerRef.current.setMap(shouldShow ? map : null);
    } else if (shouldShow && order) {
      syncMarkers(order);
    }
  }, [pickupPinEnabled, order, syncMarkers]);

  function openMap() {
    mapFittedRef.current = false;
    setShowMap(true);
  }
  function closeMap() {
    pickupMarkerRef.current?.setMap(null); pickupMarkerRef.current = null;
    dropMarkerRef.current?.setMap(null);   dropMarkerRef.current   = null;
    driverMarkerRef.current?.setMap(null); driverMarkerRef.current = null;
    lastDriverPosRef.current = null;
    mapRef.current = null;
    setShowMap(false);
  }

  // API fetch
  const fetchOrder = useCallback(async () => {
    if (!dealerId) return;
    try {
      const fd = new FormData();
      fd.append("company_id", COMPANY_ID);
      fd.append("dealer_id",  dealerId);
      fd.append("order_id",   id);
      const res  = await fetch(`${API_URL}logi_get_orders.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === "1" && data.result?.length) {
        const o: OrderData = data.result[0];
        orderRef.current = o;
        setOrder(o);

        if (showMapRef.current && mapRef.current) {
          syncMarkers(o);
        }

        if (o.status === 1 || o.status === 9) {
          nav({ to: "/orders/$id", params: { id } });
        } else if (o.status === 8) {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setShowDelivered(true);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [dealerId, id, nav, syncMarkers]);

  useEffect(() => {
    if (!dealerId) return;
    fetchOrder();
    intervalRef.current = setInterval(fetchOrder, 7000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [dealerId, fetchOrder]);

  useEffect(() => {
    if (order) setTitle(`Order #${order.order_id} – ${order.status_label}`);
    return () => setTitle("");
  }, [order, setTitle]);

  if (!dealerId) return <Loader text="Loading account…" />;
  if (loading)   return <Loader />;
  if (!order)    return <div className="p-8 text-center text-gray-400">Order not found</div>;

  const status  = order.status;
  const cfg     = STATUS_CFG[status];
  const curStep = cfg?.step ?? 0;

  const needPickupLegend = status >= 2 && status <= 7;
  const needDropLegend   = status === 6 || status === 7;
  const dLat = order.driver?.current_location?.lat;
  const dLng = order.driver?.current_location?.lng;
  const hasDriverPos = !!(dLat && dLng && parseFloat(dLat) !== 0 && parseFloat(dLng) !== 0);
  // ✅ FIX: legend driver indicator for statuses 3-7
  const needDriverLegend = (status === 3 || status === 4 || status === 5 || status === 6 || status === 7) && hasDriverPos;
  const showDriverCard   = status >= 3 && status <= 7 && !!order.driver;
  const isOutForDelivery = status === 6;

  return (
    <div className="min-h-screen bg-gray-50 pb-24">

      {showDelivered && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-6">
          <div className="bg-white rounded-3xl p-8 text-center shadow-2xl w-full max-w-sm">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl">🎉</div>
            <div className="text-2xl font-bold text-gray-800 mb-2">Order Delivered!</div>
            <p className="text-gray-500 text-sm mb-6">Your package has been successfully delivered.</p>
            <button onClick={() => nav({ to: "/orders/$id", params: { id } })} className="w-full bg-green-500 text-white font-semibold py-3.5 rounded-2xl active:scale-95 transition">✓ View Order Details</button>
          </div>
        </div>
      )}

      {/* {isOutForDelivery && (
        <div className="mx-4 mt-4 bg-gradient-to-r from-teal-500 to-emerald-500 rounded-2xl p-4 text-white shadow-lg">
          <div className="flex items-center gap-3">
            <div className="text-3xl">🚚</div>
            <div>
              <div className="font-bold text-lg">Out for delivery — almost there!</div>
              <div className="text-sm text-teal-50">Your package is on the final leg</div>
            </div>
          </div>
          <div className="mt-3 flex justify-between text-xs bg-white/20 rounded-xl p-2">
            <span>📍 Drop: {order.drop.address.substring(0, 30)}…</span>
            <span>🚛 Vehicle: {order.vehicle.type_name} {order.vehicle.number}</span>
          </div>
        </div>
      )} */}

      {!showMap ? (
        <button onClick={openMap} className="mx-4 mt-4 w-[calc(100%-2rem)] h-28 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex flex-col items-center justify-center text-white gap-1.5 shadow-lg active:scale-[0.98] transition select-none">
          <FiMapPin size={26} />
          <span className="font-semibold text-sm">Tap to View Live Map</span>
          <span className="text-xs opacity-70">Map loads only when you need it</span>
        </button>
      ) : (
        <div className="relative mt-4 mx-4 rounded-2xl overflow-hidden shadow-xl" style={{ height: 280 }}>
          {mapsLoaded ? (
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "100%" }}
              defaultCenter={{ lat: parseFloat(order.pickup.lat), lng: parseFloat(order.pickup.lng) }}
              defaultZoom={14}
              options={{ disableDefaultUI: true, zoomControl: true, gestureHandling: "greedy", styles: [{ featureType: "poi", stylers: [{ visibility: "off" }] }] }}
              onLoad={(map) => { mapRef.current = map; if (orderRef.current) syncMarkers(orderRef.current); }}
            />
          ) : (
            <div className="flex items-center justify-center h-full bg-gray-100 text-sm text-gray-400">Loading map…</div>
          )}
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm rounded-xl px-3 py-2 text-xs space-y-1 shadow-md pointer-events-auto">
            {/* <div className="flex items-center justify-between gap-4 border-b border-gray-100 pb-1 mb-1">
              <span className="font-medium text-gray-600">Legend</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={pickupPinEnabled} onChange={(e) => setPickupPinEnabled(e.target.checked)} />
                <div className="w-9 h-5 bg-gray-300 rounded-full peer peer-checked:bg-green-600 peer-focus:ring-2 peer-focus:ring-green-300 transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-4"></div>
                <span className="ml-2 text-xs text-gray-500">Pickup pin</span>
              </label>
            </div> */}
            {needPickupLegend && <div className="flex items-center gap-1.5 font-medium text-gray-700"><span className="w-2.5 h-2.5 rounded-full bg-green-600 shrink-0" />Pickup {!pickupPinEnabled && <span className="text-gray-400 text-[10px]">(hidden)</span>}</div>}
            {needDropLegend   && <div className="flex items-center gap-1.5 font-medium text-gray-700"><span className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" />Drop</div>}
            {needDriverLegend && <div className="flex items-center gap-1.5 font-medium text-gray-700"><span className="w-2.5 h-2.5 rounded-full bg-blue-700 shrink-0" />Driver</div>}
            {(status === 3 || status === 4 || status === 5 || status === 6 || status === 7) && !hasDriverPos && (
              <div className="flex items-center gap-1.5 text-gray-400"><span className="w-2 h-2 rounded-full bg-gray-300 animate-pulse shrink-0" />Locating driver…</div>
            )}
          </div>
          <button onClick={closeMap} className="absolute top-2 right-2 bg-white rounded-full p-2 shadow-md active:scale-95 transition"><FiMinimize2 size={15} /></button>
        </div>
      )}

      <div className="px-4 mt-4 space-y-3">
        {status === 2 && (
          <div className="bg-white rounded-2xl p-4 flex items-center gap-4 shadow-sm border border-amber-100">
            <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-amber-100 animate-ping opacity-60" />
              <div className="absolute inset-0 rounded-full bg-amber-100 animate-ping opacity-40 [animation-delay:500ms]" />
              <span className="relative text-3xl">🔍</span>
            </div>
            <div><div className="font-bold text-gray-800">Searching for a Driver</div><div className="text-sm text-gray-500 mt-0.5">Finding the best match near your pickup</div></div>
          </div>
        )}

        {showDriverCard && order.driver && (
          <div className="bg-white rounded-2xl shadow-sm border border-blue-100 overflow-hidden">
            <div className="h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <div className="p-4">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-100 to-indigo-100 flex items-center justify-center text-3xl shrink-0 border border-blue-200">🧑</div>
                <div className="flex-1 min-w-0"><div className="font-bold text-gray-900 truncate">{order.driver.name}</div><div className="text-sm text-gray-500 truncate mt-0.5">{order.driver.vehicle_number || order.vehicle.number || "—"} · {order.vehicle.type_name}</div></div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex items-center gap-1 bg-yellow-50 px-2 py-1 rounded-full"><FiStar className="text-amber-500 fill-amber-500" size={12} /><span className="text-xs font-semibold">{parseFloat(order.driver.rating || "4.5").toFixed(1)}</span></div>
                  <a href={`tel:${order.driver.mobile}`} className="shrink-0 w-12 h-12 rounded-2xl bg-blue-600 flex items-center justify-center text-white shadow active:scale-95 transition"><FiPhone size={19} /></a>
                </div>
              </div>
              <div className={`mt-3 rounded-xl px-3 py-2.5 text-sm font-medium flex items-center gap-2 ${cfg?.bg ?? "bg-gray-50"} ${cfg?.color ?? "text-gray-600"}`}>
                <span>
                  {status === 3 && "🚗 Heading to your pickup location"}
                  {status === 4 && "📍 Arrived at the pickup — ready to collect"}
                  {status === 5 && "📦 Package collected, en route to you"}
                  {status === 6 && "🚚 Out for delivery — almost there!"}
                  {status === 7 && "🏁 Driver arrived at your drop location"}
                </span>
                {order.eta != null && <span className="ml-auto text-xs font-normal opacity-70 shrink-0">~{order.eta} min</span>}
              </div>
            </div>
          </div>
        )}

        {/* Pickup & Drop card */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="p-4">
            <div className="flex items-center gap-2 mb-2"><div className="w-7 h-7 rounded-full bg-green-100 border border-green-200 flex items-center justify-center shrink-0"><span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" /></div><span className="font-semibold text-green-700 text-sm">Pickup</span></div>
            <p className="text-sm text-gray-700 leading-snug pl-9">{order.pickup.address}</p>
            {order.pickup.house_apt && <p className="text-xs text-gray-500 mt-0.5 pl-9">Apt: {order.pickup.house_apt}</p>}
            <div className="flex items-center gap-2 mt-2 pl-9"><span className="text-xs text-gray-500">{order.pickup.person_name}</span><span className="text-gray-300">·</span><a href={`tel:${order.pickup.person_phone}`} className="text-xs text-blue-600 flex items-center gap-1"><FiPhone size={11} />{order.pickup.person_phone}</a></div>
          </div>
          <div className="flex items-center pl-[22px] pr-4 py-0"><div className="flex flex-col items-center w-7 shrink-0"><div className="w-0.5 h-4 border-l-2 border-dashed border-gray-300" /></div><span className="text-xs text-gray-400 pl-2">{order.fare.distance} km</span></div>
          <div className="p-4 pt-0">
            <div className="flex items-center gap-2 mb-2"><div className="w-7 h-7 rounded-full bg-red-100 border border-red-200 flex items-center justify-center shrink-0"><span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" /></div><span className="font-semibold text-red-600 text-sm">Drop</span></div>
            <p className="text-sm text-gray-700 leading-snug pl-9">{order.drop.address}</p>
            {order.drop.house_apt && <p className="text-xs text-gray-500 mt-0.5 pl-9">Apt: {order.drop.house_apt}</p>}
            <div className="flex items-center gap-2 mt-2 pl-9"><span className="text-xs text-gray-500">{order.drop.person_name}</span><span className="text-gray-300">·</span><a href={`tel:${order.drop.person_phone}`} className="text-xs text-blue-600 flex items-center gap-1"><FiPhone size={11} />{order.drop.person_phone}</a></div>
          </div>
        </div>

        {/* Products */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <button onClick={() => setShowProducts(v => !v)} className="w-full flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-2 font-semibold text-gray-800"><FiPackage className="text-blue-500" size={17} />Items to Deliver<span className="text-xs font-normal text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">{order.products.length}</span></div>
            <div className="flex items-center gap-2"><span className="text-sm font-semibold text-gray-500">{order.total_weight} kg</span>{showProducts ? <FiChevronUp size={16} className="text-gray-400" /> : <FiChevronDown size={16} className="text-gray-400" />}</div>
          </button>
          {showProducts && (
            <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-2">
              {order.products.length === 0 ? <p className="text-sm text-gray-400 text-center py-2">No product details available</p> : order.products.map((p, i) => (
                <div key={i} className="flex items-center justify-between bg-gray-50 rounded-xl px-3 py-2.5 border border-gray-100">
                  <div><div className="font-medium text-sm text-gray-800">{p.size_name}</div><div className="text-xs text-gray-500 mt-0.5">Qty: {p.qty} × {p.weight_each} kg</div></div>
                  <div className="text-sm font-bold text-gray-700 shrink-0">{p.total_weight} kg</div>
                </div>
              ))}
              <div className="flex justify-between text-sm font-bold pt-1 border-t border-gray-100"><span className="text-gray-600">Total Weight</span><span className="text-gray-800">{order.total_weight} kg</span></div>
            </div>
          )}
        </div>

        {/* Fare */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <button onClick={() => setShowFare(v => !v)} className="w-full flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-2 font-semibold text-gray-800"><FiDollarSign className="text-green-500" size={17} />Fare Breakdown</div>
            <div className="flex items-center gap-2"><span className="text-sm font-bold text-blue-600">₹ {parseFloat(order.fare.total_amount).toFixed(2)}</span>{showFare ? <FiChevronUp size={16} className="text-gray-400" /> : <FiChevronDown size={16} className="text-gray-400" />}</div>
          </button>
          {showFare && (
            <div className="px-4 pb-4 border-t border-gray-100 pt-3 space-y-2.5 text-sm">
              <FRow l="Distance" v={`${order.fare.distance} km`} />
              <FRow l="Base Fare" v={`₹ ${parseFloat(order.fare.distance_amount).toFixed(2)}`} />
              <FRow l="Platform Fee" v={`₹ ${parseFloat(order.fare.platform_fee).toFixed(2)}`} />
              <FRow l="GST" v={`₹ ${parseFloat(order.fare.gst_amount).toFixed(2)}`} />
              <div className="flex justify-between font-bold text-base pt-2 border-t border-gray-100"><span>Total</span><span className="text-blue-600">₹ {parseFloat(order.fare.total_amount).toFixed(2)}</span></div>
            </div>
          )}
        </div>

        {/* Payment info */}
        <div className="bg-white rounded-2xl shadow-sm p-4 space-y-2.5 mb-4">
          <div className="flex items-center gap-2 font-semibold text-gray-800 pb-1 border-b border-gray-100"><FiCreditCard className="text-purple-500" size={17} /> Payment & Order Info</div>
          <FRow l="Payment Method" v={order.payment_mode} />
          <div className="flex justify-between items-center text-sm"><span className="text-gray-500">Payment Status</span><span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${order.payment_status === "Payment Completed" ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>{order.payment_status}</span></div>
          <FRow l="Vehicle Type" v={order.vehicle.type_name} />
          {order.vehicle.number && <FRow l="Vehicle No." v={order.vehicle.number} />}
          <FRow l="Order ID" v={<span className="font-mono text-gray-600">#{order.order_id}</span>} />
          <FRow l="Placed On" v={new Date(order.order_datetime).toLocaleString("en-IN")} />
        </div>
      </div>
    </div>
  );
}

function FRow({ l, v }: { l: string; v: React.ReactNode }) {
  return <div className="flex justify-between items-center text-sm"><span className="text-gray-500">{l}</span><span className="font-medium text-gray-800">{v}</span></div>;
}

function Loader({ text = "Loading order details…" }) {
  return <div className="flex flex-col items-center justify-center min-h-screen gap-3"><div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" /><p className="text-gray-400 text-sm">{text}</p></div>;
}