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

// Extend your existing AppUser with new fields
export interface ExtendedAppUser extends AppUser {
  dealerId?: string;
  companyId?: string;
  address?: string;
  companySettings?: CompanySettings | null;
}

// ─── Storage key ──────────────────────────────────────────────────────────────

const KEY = "aglogi_user";

// ─── Core helpers ─────────────────────────────────────────────────────────────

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

/** Clear session entirely — used on logout or access denied. */
export function clearUser() {
  if (typeof window === "undefined") return;
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event("aglogi-auth"));
}

/** Alias kept for backward compatibility. */
export const logout = clearUser;

/** Returns true if a valid user session exists. */
export function isLoggedIn(): boolean {
  const u = getUser();
  return u !== null && Boolean(u.id ?? u.mobile);
}

// ─── React hooks ──────────────────────────────────────────────────────────────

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

/** Returns just the company settings stored during auto-login. */
export function useCompanySettings(): CompanySettings | null {
  const u = useUser();
  return u?.companySettings ?? null;
}