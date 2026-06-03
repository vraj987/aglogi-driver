// src/hooks/useDriverLocationTracking.ts
import { useEffect, useRef, useState, useCallback } from "react";
import { useUser } from "@/lib/auth-store";

const API_URL = import.meta.env.VITE_API_URL;
const LOCATION_INTERVAL = 20000; // 20 seconds
const MIN_DISTANCE_M = 5; // metres

function getDistanceFromLatLonInMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

export function useDriverLocationTracking() {
  const user = useUser();
  const driverId = user?.driverId;
  const driverStatus = user?.driver_status;
  const [lastSent, setLastSent] = useState<Date | null>(null);
  const [error, setError] = useState<string | null>(null);

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastSentLocationRef = useRef<{ lat: number; lng: number } | null>(null);

  const sendLocation = useCallback(async (lat: number, lng: number) => {
    if (!driverId) return false;
    const last = lastSentLocationRef.current;
    if (last) {
      const dist = getDistanceFromLatLonInMeters(last.lat, last.lng, lat, lng);
      if (dist < MIN_DISTANCE_M) {
        setLastSent(new Date());
        return false;
      }
    }
    try {
      const now = new Date();
      const fd = new FormData();
      fd.append("driver_id", driverId);
      fd.append("driver_lat", String(lat));
      fd.append("driver_long", String(lng));
      fd.append("driver_last_location_time", now.toISOString().slice(0, 19).replace("T", " "));
      const res = await fetch(`${API_URL}logi_update_driver_location.php`, { method: "POST", body: fd });
      const data = await res.json();
      if (data.status === 1) {
        lastSentLocationRef.current = { lat, lng };
        setLastSent(now);
        setError(null);
        return true;
      } else {
        setError("Location update failed (server)");
        return false;
      }
    } catch {
      setError("Network error sending location");
      return false;
    }
  }, [driverId]);

  const getCurrentLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setError("Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => sendLocation(pos.coords.latitude, pos.coords.longitude),
      (err) => setError(`Location error: ${err.message}`),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [sendLocation]);

  useEffect(() => {
    const isOnline = driverStatus === "Online";
    if (isOnline && driverId) {
      if (!intervalRef.current) {
        getCurrentLocation();
        intervalRef.current = setInterval(getCurrentLocation, LOCATION_INTERVAL);
      }
    } else if (!isOnline && intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [driverStatus, driverId, getCurrentLocation]);

  return { lastSent, error };
}