import { DEFAULT_USER, type AppUser } from "@/data/mockData";
import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CompanySettings {
  storeName: string;
  logo: string;
  mobile: string;
  email: string;
  termsAndCondition: string;
  privacyPolicy: string;
  aboutUs: string;
}

// Extended user – includes driver-specific fields (keeps backward compatibility)
export interface ExtendedAppUser extends AppUser {
  // Original dealer fields (unused in driver project but left for type safety)
  dealerId?: string;
  // Driver-specific fields
  driverId?: string;
  companyId?: string;
  address?: string;
  vehicleNumber?: string;
  vehicleType?: string;
  driverRating?: number;
  companySettings?: CompanySettings | null;
}

// ─── Storage key (unchanged) ──────────────────────────────────────────────────
const KEY = "aglogi_user";

// ─── Core helpers (unchanged logic, just works with ExtendedAppUser) ─────────

export function getUser(): ExtendedAppUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ExtendedAppUser) : null;
  } catch {
    return null;
  }
}

export function saveUser(u: Partial<ExtendedAppUser>) {
  if (typeof window === "undefined") return;
  const cur = getUser() ?? DEFAULT_USER;
  const merged = { ...cur, ...u } as ExtendedAppUser;
  localStorage.setItem(KEY, JSON.stringify(merged));
  window.dispatchEvent(new Event("aglogi-auth"));
  return merged;
}

export function loginWithMobile(mobile: string) {
  return saveUser({ ...DEFAULT_USER, mobile });
}

export function clearUser() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("aglogi-auth"));
}

export const logout = clearUser;

export function isLoggedIn(): boolean {
  const u = getUser();
  return u !== null && Boolean(u.id ?? u.mobile ?? u.driverId);
}

// ─── React hooks (unchanged) ──────────────────────────────────────────────────

export function useUser(): ExtendedAppUser | null {
  const [u, setU] = useState<ExtendedAppUser | null>(null);

  useEffect(() => {
    setU(getUser());
    const h = () => setU(getUser());
    window.addEventListener("aglogi-auth", h);
    window.addEventListener("storage", h);
    return () => {
      window.removeEventListener("aglogi-auth", h);
      window.removeEventListener("storage", h);
    };
  }, []);

  return u;
}

export function useCompanySettings(): CompanySettings | null {
  const u = useUser();
  return u?.companySettings ?? null;
}