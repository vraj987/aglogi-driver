import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { GoogleMap } from "@react-google-maps/api";
import {
  FiArrowLeft, FiChevronRight, FiMapPin, FiHeart,
  FiUser, FiHome, FiX, FiCheck, FiNavigation,
} from "react-icons/fi";
import { MdStorefront } from "react-icons/md";
import { useUser } from "@/lib/auth-store";
import { useMaps } from "@/components/MapsProvider";
import { DEFAULT_CENTER, MOCK_ADDRESSES, type LocationPoint, type SavedAddress } from "@/data/mockData";
import { getBooking, setBooking } from "@/lib/booking-store";

export const Route = createFileRoute("/_app/booking/step1")({ component: Step1 });

/* ── session helpers ── */
export const SESSION_KEY = "aglogi_step1";
export const SAVED_ADDRESSES_KEY = "aglogi_saved_addresses";

export function saveStep1Session(data: { from: LocationPoint; to: LocationPoint }) {
  try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(data)); } catch { }
}
export function loadStep1Session(): { from: LocationPoint; to: LocationPoint } | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

export function getSavedAddresses(): SavedAddress[] {
  try {
    const saved = localStorage.getItem(SAVED_ADDRESSES_KEY);
    return saved ? JSON.parse(saved) : [...MOCK_ADDRESSES];
  } catch { return [...MOCK_ADDRESSES]; }
}

export function saveAddressToLocalStorage(address: SavedAddress) {
  try {
    const current = getSavedAddresses();
    const exists = current.some(a =>
      a.fullAddress === address.fullAddress ||
      (Math.abs(a.lat - address.lat) < 0.0001 && Math.abs(a.lng - address.lng) < 0.0001)
    );
    if (!exists) {
      const updated = [address, ...current];
      localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(updated));
    }
  } catch { }
}

export function removeSavedAddress(id: string) {
  try {
    const current = getSavedAddresses();
    const updated = current.filter(a => a.id !== id);
    localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(updated));
  } catch { }
}

/* ── Distance calculation ── */
async function getRoadDistance(
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number }
): Promise<{ distance: number; duration: number; distanceText: string; durationText: string } | null> {
  if (!window.google) return null;
  const distanceMatrixService = new google.maps.DistanceMatrixService();
  try {
    const response = await distanceMatrixService.getDistanceMatrix({
      origins: [new google.maps.LatLng(origin.lat, origin.lng)],
      destinations: [new google.maps.LatLng(destination.lat, destination.lng)],
      travelMode: google.maps.TravelMode.DRIVING,
      unitSystem: google.maps.UnitSystem.METRIC,
    });
    if (response.rows[0]?.elements[0]?.status === "OK") {
      const element = response.rows[0].elements[0];
      const distanceWithBuffer = element.distance.value * 1.1;
      const durationWithBuffer = element.duration.value * 1.1;
      return {
        distance: distanceWithBuffer / 1000,
        duration: durationWithBuffer / 60,
        distanceText: `${(distanceWithBuffer / 1000).toFixed(2)} km`,
        durationText: `${Math.round(durationWithBuffer / 60)} mins`,
      };
    }
    return null;
  } catch (error) {
    console.error("Error calculating distance:", error);
    return null;
  }
}

/* ── geocoder helper ── */
async function reverseGeocode(geocoder: google.maps.Geocoder, lat: number, lng: number): Promise<string> {
  return new Promise((resolve) => {
    geocoder.geocode({ location: { lat, lng } }, (results, status) => {
      if (status === "OK" && results?.[0]) resolve(results[0].formatted_address);
      else resolve(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    });
  });
}

/* ── types ── */
interface PersonDetails {
  name: string;
  phone: string;
  houseApt: string;
  saveLabel: "home" | "shop" | "other" | null;
}

interface DistanceInfo {
  distance: number;
  duration: number;
  distanceText: string;
  durationText: string;
}

/* ════════════════════════════════════════════
   MAP PICKER — full screen, drag-center pin
   ════════════════════════════════════════════ */
function MapPicker({
  initialCenter, onConfirm, onClose, label, existingAddress = null
}: {
  initialCenter: { lat: number; lng: number };
  onConfirm: (loc: LocationPoint) => void;
  onClose: () => void;
  label: "Pickup" | "Drop";
  existingAddress?: string | null;
}) {
  const { isLoaded, loadError } = useMaps();
  const [center, setCenter] = useState(initialCenter);
  const [address, setAddress] = useState(existingAddress || "Locating address…");
  const [resolving, setResolving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const mapRef = useRef<google.maps.Map | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pinColor = label === "Pickup" ? "#16A34A" : "#DC2626";

  useEffect(() => {
    if (!isLoaded || !window.google) return;
    geocoderRef.current = new google.maps.Geocoder();
    if (!existingAddress) {
      setResolving(true);
      reverseGeocode(geocoderRef.current, center.lat, center.lng)
        .then((a) => { setAddress(a); setResolving(false); });
    }
  }, [isLoaded]);

  const onIdle = useCallback(() => {
    if (!mapRef.current || !geocoderRef.current) return;
    const c = mapRef.current.getCenter();
    if (!c) return;
    const lat = c.lat(), lng = c.lng();
    setCenter({ lat, lng });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      setResolving(true);
      try {
        const addr = await reverseGeocode(geocoderRef.current!, lat, lng);
        setAddress(prev => (prev === addr ? addr + " " : addr));
      } catch (err) {
        console.error("Geocoding error", err);
        setAddress(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
      } finally {
        setResolving(false);
      }
    }, 300);
  }, []);

  const confirm = () => {
    setConfirming(true);
    const locName = address.split(",")[0]?.trim() || label + " Location";
    onConfirm({
      address,
      label: locName,
      lat: center.lat,
      lng: center.lng,
      personName: "",
      personPhone: "",
      houseApt: ""
    });
  };

  const goToMyLocation = () => {
    if (!navigator.geolocation || !mapRef.current) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      mapRef.current!.panTo({ lat, lng });
      mapRef.current!.setZoom(17);
    });
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 300, background: "#f0f4f8", display: "flex", flexDirection: "column" }}>
      <div style={{ position: "absolute", top: 12, left: 12, right: 12, zIndex: 10, display: "flex", alignItems: "center", gap: 10, pointerEvents: "none" }}>
        <button onClick={onClose} style={{ width: 42, height: 42, borderRadius: "50%", background: "#fff", border: "none", boxShadow: "0 2px 10px rgba(0,0,0,0.2)", display: "grid", placeItems: "center", cursor: "pointer", pointerEvents: "all", flexShrink: 0 }}>
          <FiArrowLeft size={18} />
        </button>
        <div style={{ background: "#fff", borderRadius: 12, padding: "10px 16px", boxShadow: "0 2px 10px rgba(0,0,0,0.15)", fontWeight: 700, fontSize: 14, color: "#1A1A2E", pointerEvents: "all", flex: 1 }}>
          Select {label} Location on Map
        </div>
        <button onClick={goToMyLocation} title="My Location" style={{ width: 42, height: 42, borderRadius: "50%", background: "#fff", border: "none", boxShadow: "0 2px 10px rgba(0,0,0,0.2)", display: "grid", placeItems: "center", cursor: "pointer", pointerEvents: "all", flexShrink: 0 }}>
          <FiNavigation size={16} color={pinColor} />
        </button>
      </div>

      <div style={{ flex: 1, position: "relative" }}>
        {loadError ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12, padding: 24 }}>
            <div style={{ fontSize: 32 }}>🗺️</div>
            <div style={{ fontWeight: 700, fontSize: 16, color: "#1A1A2E" }}>Map could not load</div>
            <div style={{ fontSize: 13, color: "#6b7280", textAlign: "center" }}>Check your internet connection or API key configuration.</div>
            <button onClick={onClose} style={{ marginTop: 8, padding: "12px 24px", background: "#2F50FF", color: "#fff", border: "none", borderRadius: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
              Go Back
            </button>
          </div>
        ) : !isLoaded ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", gap: 12 }}>
            <div style={{ width: 36, height: 36, border: "3px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "ag-spin 0.8s linear infinite" }} />
            <div style={{ fontSize: 14, color: "#6b7280" }}>Loading map…</div>
          </div>
        ) : (
          <GoogleMap
            center={center}
            zoom={16}
            mapContainerStyle={{ width: "100%", height: "100%" }}
            options={{
              disableDefaultUI: true,
              zoomControl: true,
              zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER },
              gestureHandling: "greedy",
              clickableIcons: false,
            }}
            onLoad={(map) => {
              mapRef.current = map;
              geocoderRef.current = new google.maps.Geocoder();
            }}
            onIdle={onIdle}
          />
        )}

        {isLoaded && !loadError && (
          <div style={{ position: "absolute", inset: 0, pointerEvents: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ position: "absolute", width: 20, height: 7, background: "rgba(0,0,0,0.18)", borderRadius: "50%", marginTop: 38 }} />
            <svg xmlns="http://www.w3.org/2000/svg" width={36} height={48} viewBox="0 0 32 44" style={{ marginBottom: 48 }}>
              <path fill={pinColor} d="M16 0C7 0 0 7 0 16c0 11 16 28 16 28S32 27 32 16c0-9-7-16-16-16z" />
              <circle cx="16" cy="15" r="6" fill="#fff" />
            </svg>
            <div style={{
              position: "absolute", bottom: "50%", left: "50%",
              transform: "translate(-50%, -28px)",
              background: "#1A1A2E", color: "#fff",
              padding: "8px 14px", borderRadius: 10,
              fontSize: 12, fontWeight: 700, whiteSpace: "nowrap",
              boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
            }}>
              {label === "Pickup" ? "Goods will be picked from here" : "Goods will be delivered here"}
              <div style={{ position: "absolute", bottom: -7, left: "50%", transform: "translateX(-50%)", width: 0, height: 0, borderLeft: "7px solid transparent", borderRight: "7px solid transparent", borderTop: "8px solid #1A1A2E" }} />
            </div>
          </div>
        )}
      </div>

      <div style={{ background: "#fff", padding: "16px 20px 24px", borderTop: "1px solid #e5e7eb", boxShadow: "0 -4px 20px rgba(0,0,0,0.08)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <div style={{ width: 10, height: 10, borderRadius: "50%", background: pinColor, flexShrink: 0 }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            {resolving ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 14, height: 14, border: "2px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "ag-spin 0.7s linear infinite" }} />
                <span style={{ fontSize: 13, color: "#6b7280" }}>Locating address…</span>
              </div>
            ) : (
              <>
                <div style={{ fontWeight: 700, fontSize: 14 }}>{address.split(",")[0]}</div>
                <div style={{ fontSize: 12, color: "#6b7280" }}>{address}</div>
              </>
            )}
          </div>
        </div>
        <button
          onClick={confirm}
          disabled={confirming || resolving}
          style={{ width: "100%", height: 52, background: confirming || resolving ? "#94a3b8" : "#2F50FF", color: "#fff", border: "none", borderRadius: 12, fontWeight: 700, fontSize: 16, cursor: confirming || resolving ? "not-allowed" : "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}
        >
          {confirming ? (
            <><span style={{ width: 18, height: 18, border: "2.5px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", animation: "ag-spin 0.7s linear infinite", display: "inline-block" }} /> Confirming…</>
          ) : (
            <><FiCheck size={18} /> Confirm {label} Location</>
          )}
        </button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════
   LOCATION SEARCH INPUT with suggestions
   ════════════════════════════════════════════ */
function LocationSearchInput({
  value, onChange, onSelect, placeholder, acRef, psRef, rightAction, selectedLocation, type, onMapSelect
}: {
  value: string;
  onChange: (v: string) => void;
  onSelect: (loc: LocationPoint) => void;
  placeholder: string;
  acRef: React.RefObject<google.maps.places.AutocompleteService | null>;
  psRef: React.RefObject<google.maps.places.PlacesService | null>;
  rightAction?: React.ReactNode;
  selectedLocation?: LocationPoint | null;
  type?: "pickup" | "drop";
  onMapSelect?: () => void;
}) {
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompletePrediction[]>([]);
  const [focused, setFocused] = useState(false);
  const [loadingSugg, setLoadingSugg] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(getSavedAddresses());
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (!value.trim() || value.trim().length < 4 || !acRef.current) {
      setSuggestions([]);
      return;
    }
    setLoadingSugg(true);
    const t = setTimeout(() => {
      acRef.current!.getPlacePredictions(
        { input: value, componentRestrictions: { country: "in" } },
        (preds) => { setSuggestions(preds || []); setLoadingSugg(false); }
      );
    }, 250);
    return () => clearTimeout(t);
  }, [value]);

  const pick = (p: google.maps.places.AutocompletePrediction) => {
    if (!psRef.current) return;
    psRef.current.getDetails(
      { placeId: p.place_id, fields: ["geometry", "name", "formatted_address"] },
      (res) => {
        if (!res?.geometry?.location) return;
        const location: LocationPoint = {
          address: res.formatted_address || p.description,
          label: res.name || p.structured_formatting.main_text,
          lat: res.geometry.location.lat(),
          lng: res.geometry.location.lng(),
          personName: "", personPhone: "",
          houseApt: "",
        };
        onSelect(location);
        setSuggestions([]);
        onChange("");
        setFocused(false);

        saveAddressToLocalStorage({
          id: Date.now().toString(),
          label: location.label || "Saved Location",
          personName: "",
          personPhone: "",
          houseApt: "",
          fullAddress: location.address,
          type: "other",
          lat: location.lat,
          lng: location.lng,
        });
        setSavedAddresses(getSavedAddresses());
      }
    );
  };

  const pickSavedAddress = (addr: SavedAddress) => {
    const location: LocationPoint = {
      address: addr.fullAddress,
      label: addr.label,
      lat: addr.lat,
      lng: addr.lng,
      personName: addr.personName,
      personPhone: addr.personPhone,
      houseApt: addr.houseApt,
    };
    onSelect(location);
    onChange("");
    setFocused(false);
  };

  const handleDeleteAddress = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setShowDeleteConfirm(id);
  };

  const confirmDelete = (id: string) => {
    removeSavedAddress(id);
    setSavedAddresses(getSavedAddresses());
    setShowDeleteConfirm(null);
  };

  const showDropdown = focused && value.trim().length >= 4 && suggestions.length > 0;
  const isSelected = !!selectedLocation;
  const accentColor = type === "pickup" ? "#16A34A" : "#DC2626";

  return (
    <div style={{ position: "relative" }}>
      <div style={{
        border: isSelected ? `2px solid ${accentColor}` : (focused ? "2px solid #2F50FF" : "2px solid #e5e7eb"),
        borderRadius: 24, padding: "9px 12px 9px 16px",
        display: "flex", alignItems: "center", gap: 8,
        background: isSelected ? `${accentColor}08` : "#fff",
        transition: "all 0.15s",
        boxShadow: focused ? "0 0 0 3px rgba(47,80,255,0.12)" : "none",
      }}>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder={isSelected && !value ? selectedLocation.address : placeholder}
          style={{
            flex: 1, border: "none", outline: "none", fontSize: 14,
            fontFamily: "inherit", background: "transparent",
            color: isSelected && !value ? accentColor : "#1A1A2E",
            fontWeight: isSelected && !value ? 500 : 400,
          }}
        />
        {onMapSelect && (
          <button
            onMouseDown={(e) => { e.preventDefault(); onMapSelect(); }}
            title="Select on map"
            style={{ width: 32, height: 32, borderRadius: "50%", background: "#EEF1FF", border: "none", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
            <FiNavigation size={14} color="#2F50FF" />
          </button>
        )}
        {rightAction}
      </div>

      {showDropdown && (
        <div style={{
          position: "absolute", top: "calc(100% + 6px)", left: 0, right: 0,
          background: "#fff", borderRadius: 14,
          boxShadow: "0 8px 30px rgba(0,0,0,0.15)", zIndex: 100,
          maxHeight: 320, overflowY: "auto",
          border: "1px solid #e5e7eb",
        }}>
          {suggestions.length > 0 && (
            <>
              <div style={{ padding: "10px 14px", background: "#f8f9fa", fontSize: 12, fontWeight: 600, color: "#6b7280", borderBottom: "1px solid #e5e7eb" }}>
                🔍 SEARCH RESULTS
              </div>
              {suggestions.map((s, idx) => (
                <button
                  key={s.place_id}
                  onMouseDown={() => pick(s)}
                  style={{
                    width: "100%", textAlign: "left", padding: "12px 14px",
                    display: "flex", gap: 12, alignItems: "flex-start",
                    background: "transparent", border: "none",
                    borderBottom: idx < suggestions.length - 1 ? "1px solid #f3f4f6" : "none",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ width: 34, height: 34, borderRadius: "50%", background: "#EEF1FF", display: "grid", placeItems: "center", flexShrink: 0 }}>
                    <FiMapPin size={14} color="#2F50FF" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#1A1A2E" }}>{s.structured_formatting.main_text}</div>
                    <div style={{ fontSize: 12, color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 2 }}>{s.structured_formatting.secondary_text}</div>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   PERSON FORM (simplified, all fields required)
   ════════════════════════════════════════════ */
function PersonForm({
  title, details, onChange, accentColor = "#2F50FF"
}: {
  title: string;
  details: PersonDetails;
  onChange: (d: PersonDetails) => void;
  accentColor?: string;
}) {
  const inputStyle: React.CSSProperties = {
    width: "100%", padding: "12px 14px", border: "1.5px solid #e5e7eb",
    borderRadius: 10, fontSize: 14, fontFamily: "inherit", outline: "none",
    background: "#fff", color: "#1A1A2E", marginBottom: 12,
    boxSizing: "border-box",
  };

  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ fontWeight: 700, fontSize: 11, color: "#6b7280", marginBottom: 10, textTransform: "uppercase", letterSpacing: "0.06em" }}>{title}</div>
      <input value={details.name} onChange={(e) => onChange({ ...details, name: e.target.value })} placeholder="Full Name *" style={inputStyle} />
      <input type="tel" value={details.phone} onChange={(e) => onChange({ ...details, phone: e.target.value })} placeholder="Mobile Number *" inputMode="numeric" maxLength={10} style={inputStyle} />
      <input value={details.houseApt} onChange={(e) => onChange({ ...details, houseApt: e.target.value })} placeholder="House / Apartment / Shop No. *" style={{ ...inputStyle, marginBottom: 0 }} />

      <div style={{ fontSize: 12, color: "#6b7280", marginTop: 12, marginBottom: 8 }}>Save as (optional):</div>
      <div style={{ display: "flex", gap: 8 }}>
        {(["home", "shop", "other"] as const).map((t) => {
          const active = details.saveLabel === t;
          return (
            <button key={t} type="button"
              onClick={() => onChange({ ...details, saveLabel: active ? null : t })}
              style={{
                flex: 1, padding: "10px 6px", border: `1.5px solid ${active ? "#1A1A2E" : "#e5e7eb"}`,
                borderRadius: 10, background: active ? "#1A1A2E" : "#fff",
                color: active ? "#fff" : "#1A1A2E", fontWeight: 700, fontSize: 12,
                cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center",
                gap: 5, fontFamily: "inherit", transition: "all 0.15s",
              }}
            >
              {t === "home" ? <FiHome size={13} /> : t === "shop" ? <MdStorefront size={13} /> : <FiHeart size={13} fill={active ? "#fff" : "currentColor"} />}
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════
   MAIN STEP 1 COMPONENT (always editable)
   ════════════════════════════════════════════ */
export default function Step1() {
  const nav = useNavigate();
  const user = useUser();
  const { isLoaded } = useMaps();

  const acRef = useRef<google.maps.places.AutocompleteService | null>(null);
  const psRef = useRef<google.maps.places.PlacesService | null>(null);
  const geocoderRef = useRef<google.maps.Geocoder | null>(null);

  useEffect(() => {
    if (!isLoaded || !window.google) return;
    acRef.current = new google.maps.places.AutocompleteService();
    psRef.current = new google.maps.places.PlacesService(document.createElement("div"));
    geocoderRef.current = new google.maps.Geocoder();
  }, [isLoaded]);

  const stored = loadStep1Session() || getBooking();

  const [pickup, setPickup] = useState<LocationPoint>(
    stored.from ?? {
      address: user?.address || "Fetching current location…",
      label: "Home",
      lat: DEFAULT_CENTER.lat,
      lng: DEFAULT_CENTER.lng,
      personName: `${user?.firstName || ""} ${user?.lastName || ""}`.trim(),
      personPhone: user?.mobile || "",
      houseApt: "",
    }
  );

  useEffect(() => {
    if (!pickup.address || pickup.address === "Fetching current location…") {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const { latitude, longitude } = position.coords;
            if (geocoderRef.current) {
              const address = await reverseGeocode(geocoderRef.current, latitude, longitude);
              setPickup((prev) => ({
                ...prev,
                address,
                lat: latitude,
                lng: longitude,
              }));
            }
          },
          (error) => {
            console.warn("Geolocation error:", error.message);
            setPickup((prev) => ({
              ...prev,
              address: "Location unavailable – please search or pick on map",
            }));
          }
        );
      } else {
        setPickup((prev) => ({
          ...prev,
          address: "Geolocation not supported",
        }));
      }
    }
  }, []);

  const [pickupSearch, setPickupSearch] = useState("");
  const [pickupDetails, setPickupDetails] = useState<PersonDetails>(() => {
    const from = stored?.from;
    if (from?.personName && from?.personPhone) {
      return {
        name: from.personName,
        phone: from.personPhone,
        houseApt: from.houseApt || "",
        saveLabel: null,
      };
    }
    return {
      name: `${user?.firstName || ""} ${user?.lastName || ""}`.trim(),
      phone: user?.mobile || "",
      houseApt: "",
      saveLabel: null,
    };
  });
  const [showPickupMap, setShowPickupMap] = useState(false);

  const [drop, setDrop] = useState<LocationPoint | null>(stored.to ?? null);
  const [dropSearch, setDropSearch] = useState("");
  const [dropDetails, setDropDetails] = useState<PersonDetails>({
    name: stored.to?.personName || "",
    phone: stored.to?.personPhone || "",
    houseApt: stored.to?.houseApt || "",
    saveLabel: null,
  });
  const [showDropMap, setShowDropMap] = useState(false);

  const [loading, setLoading] = useState(false);
  const [distanceInfo, setDistanceInfo] = useState<DistanceInfo | null>(null);
  const [calculatingDistance, setCalculatingDistance] = useState(false);

  // Calculate distance when both locations are available
  useEffect(() => {
    const calculateRoadDistance = async () => {
      if (pickup && drop && pickup.lat && pickup.lng && drop.lat && drop.lng) {
        setCalculatingDistance(true);
        const result = await getRoadDistance(
          { lat: pickup.lat, lng: pickup.lng },
          { lat: drop.lat, lng: drop.lng }
        );
        if (result) {
          setDistanceInfo(result);
        } else {
          setDistanceInfo(null);
        }
        setCalculatingDistance(false);
      } else {
        setDistanceInfo(null);
      }
    };
    calculateRoadDistance();
  }, [pickup, drop]);

  const validateAndProceed = () => {
    // Validate pickup
    if (!pickup.address || pickup.address === "Fetching current location…") {
      alert("Please select a valid pickup location");
      return;
    }
    if (!pickupDetails.name.trim()) {
      alert("Please enter pickup person's full name");
      return;
    }
    if (!pickupDetails.phone.trim() || !/^\d{10}$/.test(pickupDetails.phone)) {
      alert("Please enter a valid 10-digit mobile number for pickup");
      return;
    }
    if (!pickupDetails.houseApt.trim()) {
      alert("Please enter house / apartment / shop number for pickup");
      return;
    }

    // Validate drop
    if (!drop) {
      alert("Please select a drop location");
      return;
    }
    if (!dropDetails.name.trim()) {
      alert("Please enter receiver's full name");
      return;
    }
    if (!dropDetails.phone.trim() || !/^\d{10}$/.test(dropDetails.phone)) {
      alert("Please enter a valid 10-digit mobile number for receiver");
      return;
    }
    if (!dropDetails.houseApt.trim()) {
      alert("Please enter house / apartment / shop number for drop");
      return;
    }

    setLoading(true);

    const finalPickup: LocationPoint = {
      ...pickup,
      houseApt: pickupDetails.houseApt,
      personName: pickupDetails.name,
      personPhone: pickupDetails.phone,
    };
    const finalDrop: LocationPoint = {
      ...drop,
      houseApt: dropDetails.houseApt,
      personName: dropDetails.name,
      personPhone: dropDetails.phone,
    };

    saveStep1Session({ from: finalPickup, to: finalDrop });
    setBooking({
      from: finalPickup,
      to: finalDrop,
      distance: distanceInfo?.distance || 0,
      duration: distanceInfo?.duration || 0,
      distanceText: distanceInfo?.distanceText,
      durationText: distanceInfo?.durationText,
    });

    setTimeout(() => nav({ to: "/booking/step2" }), 500);
  };

  const handlePickupSelect = (loc: LocationPoint) => {
    setPickup(loc);
    setPickupSearch("");
    if (loc.personName && loc.personPhone) {
      setPickupDetails({
        name: loc.personName,
        phone: loc.personPhone,
        houseApt: loc.houseApt || "",
        saveLabel: null,
      });
    }
    // Otherwise keep existing details (already user's)
  };

  const handleDropSelect = (loc: LocationPoint) => {
    setDrop(loc);
    setDropSearch("");
  };

  return (
    <>
      {showPickupMap && (
        <MapPicker
          initialCenter={{ lat: pickup.lat, lng: pickup.lng }}
          label="Pickup"
          onClose={() => setShowPickupMap(false)}
          existingAddress={pickup.address}
          onConfirm={(loc) => {
            setPickup({ ...loc, personName: pickupDetails.name, personPhone: pickupDetails.phone, houseApt: pickupDetails.houseApt });
            setPickupSearch("");
            setShowPickupMap(false);
          }}
        />
      )}

      {showDropMap && (
        <MapPicker
          initialCenter={drop ? { lat: drop.lat, lng: drop.lng } : { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng }}
          label="Drop"
          onClose={() => setShowDropMap(false)}
          existingAddress={drop?.address}
          onConfirm={(loc) => {
            setDrop(loc);
            setDropSearch("");
            setShowDropMap(false);
          }}
        />
      )}

      <div style={{ padding: "16px 16px 120px", maxWidth: 520, margin: "0 auto" }}>
        <div style={{ marginBottom: 10, padding: 16, background: "white", borderRadius: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.1)", border: "1px solid #e5e7eb" }}>
          <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", paddingTop: 12, flexShrink: 0 }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#16A34A" }} />
              <span style={{ width: 1, height: 60, borderLeft: "1.5px dashed #cbd5e1", margin: "5px 0" }} />
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#DC2626" }} />
            </div>

            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 16 }}>
              {/* Pickup Section - always editable */}
              <div style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 14, background: "#fff" }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: "#16A34A", marginBottom: 12 }}>📍 PICKUP LOCATION & DETAILS</div>
                <LocationSearchInput
                  value={pickupSearch}
                  onChange={setPickupSearch}
                  placeholder="Search pickup location..."
                  acRef={acRef}
                  psRef={psRef}
                  selectedLocation={pickup}
                  type="pickup"
                  onSelect={handlePickupSelect}
                  onMapSelect={() => setShowPickupMap(true)}
                />
                <PersonForm
                  title="Pickup Person Details"
                  details={pickupDetails}
                  onChange={setPickupDetails}
                  accentColor="#16A34A"
                />
              </div>

              {/* Drop Section - appears after drop is selected */}
              <div style={{ border: "1px solid #e5e7eb", borderRadius: 14, padding: 14, background: "#fff" }}>
                <div style={{ fontWeight: 700, fontSize: 13, color: "#DC2626", marginBottom: 12 }}>📍 DROP LOCATION & DETAILS</div>
                <LocationSearchInput
                  value={dropSearch}
                  onChange={setDropSearch}
                  placeholder="Where is your Drop?"
                  acRef={acRef}
                  psRef={psRef}
                  selectedLocation={drop}
                  type="drop"
                  onSelect={handleDropSelect}
                  onMapSelect={() => setShowDropMap(true)}
                />

                {drop ? (
                  <>
                    <PersonForm
                      title="Receiver's Details"
                      details={dropDetails}
                      onChange={setDropDetails}
                    />
                    <div style={{ fontSize: 12, color: "#6b7280", marginTop: 8 }}>
                      {(!dropDetails.name || !dropDetails.phone || !dropDetails.houseApt) && (
                        <span style={{ color: "#DC2626" }}>⚠️ All receiver fields are required</span>
                      )}
                    </div>
                  </>
                ) : (
                  <div style={{ marginTop: 12, textAlign: "center", color: "#6b7280", fontSize: 13 }}>
                    👆 Select a drop location above
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {distanceInfo && (
          <div style={{
            background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            color: "white",
            padding: "12px 20px",
            borderRadius: 12,
            marginBottom: 16,
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
          }}>
            <div style={{ width: "100%", fontWeight: 800, fontSize: 20 }}>
              Trip Distance: <span style={{ float: "right" }}>{distanceInfo.distanceText}</span>
            </div>
          </div>
        )}

        {calculatingDistance && (
          <div style={{
            background: "#f0f4f8",
            padding: "12px",
            borderRadius: 12,
            marginBottom: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8
          }}>
            <div style={{ width: 16, height: 16, border: "2px solid #e5e7eb", borderTopColor: "#2F50FF", borderRadius: "50%", animation: "ag-spin 0.7s linear infinite" }} />
            <span style={{ fontSize: 13, color: "#6b7280" }}>Calculating route distance...</span>
          </div>
        )}

        <button
          onClick={validateAndProceed}
          disabled={loading || !drop || !pickup.address || !pickupDetails.name || !pickupDetails.phone || !pickupDetails.houseApt || !dropDetails.name || !dropDetails.phone || !dropDetails.houseApt}
          style={{
            width: "100%", height: 52,
            background: (loading || !drop || !pickup.address || !pickupDetails.name || !pickupDetails.phone || !pickupDetails.houseApt || !dropDetails.name || !dropDetails.phone || !dropDetails.houseApt) ? "#94a3b8" : "#2F50FF",
            color: "#fff", border: "none", borderRadius: 12,
            fontWeight: 700, fontSize: 16,
            cursor: (loading || !drop || !pickup.address || !pickupDetails.name || !pickupDetails.phone || !pickupDetails.houseApt || !dropDetails.name || !dropDetails.phone || !dropDetails.houseApt) ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            marginTop: 18,
          }}
        >
          {loading ? (
            <><span style={{ width: 18, height: 18, border: "2.5px solid rgba(255,255,255,0.4)", borderTopColor: "#fff", borderRadius: "50%", animation: "ag-spin 0.7s linear infinite", display: "inline-block" }} /> Confirming…</>
          ) : distanceInfo ? `Proceed (${distanceInfo.distanceText})` : "Confirm And Proceed"}
        </button>

        {!drop && (
          <div style={{ marginTop: 16, textAlign: "center", fontSize: 12, color: "#6b7280" }}>
            ⚠️ Please select a drop location to continue
          </div>
        )}
      </div>

      <style>{`
        @keyframes ag-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </>
  );
}