import { useEffect, useState } from "react";
import type { LocationPoint, OrderProduct } from "@/data/mockData";

type Listener = () => void;

export interface BookingState {
  from: LocationPoint | null;
  to: LocationPoint | null;
  products: OrderProduct[];
  vehicleId: string | null;
  paymentMethod: "Online" | "Online";
}

let state: BookingState = {
  from: null, to: null, products: [], vehicleId: null, paymentMethod: "Online",
};
const listeners = new Set<Listener>();

export function getBooking() { return state; }
export function setBooking(patch: Partial<BookingState>) {
  state = { ...state, ...patch };
  listeners.forEach(l => l());
}
export function resetBooking() {
  state = { from: null, to: null, products: [], vehicleId: null, paymentMethod: "Online" };
  listeners.forEach(l => l());
}

export function useBooking() {
  const [s, setS] = useState(state);
  useEffect(() => {
    const l = () => setS({ ...state });
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return s;
}