import { create } from "zustand";
import { apiFetch, getStoredToken, setStoredToken, type AuthUser } from "@/lib/v2Api";

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  darkMode: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: { email: string; password: string; full_name: string; role: "doctor" | "researcher" | "hospital"; specialty?: string; license_id?: string; hospital_id?: string }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  hydrate: () => Promise<void>;
  toggleDarkMode: () => void;
}

const initialDark = (() => {
  try {
    return localStorage.getItem("casetwin_theme") === "dark";
  } catch {
    return false;
  }
})();

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: getStoredToken(),
  loading: false,
  darkMode: initialDark,

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>("/api/v2/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredToken(res.access_token);
      set({ user: res.user, token: res.access_token, loading: false });
      return res.user;
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  register: async (payload) => {
    set({ loading: true });
    try {
      const res = await apiFetch<{ access_token: string; user: AuthUser }>("/api/v2/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setStoredToken(res.access_token);
      set({ user: res.user, token: res.access_token, loading: false });
      return res.user;
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  logout: async () => {
    try {
      await apiFetch("/api/v2/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setStoredToken(null);
    set({ user: null, token: null });
  },

  hydrate: async () => {
    const token = getStoredToken();
    if (!token) return;
    try {
      const res = await apiFetch<{ user: AuthUser }>("/api/v2/auth/me");
      set({ user: res.user, token });
    } catch {
      setStoredToken(null);
      set({ user: null, token: null });
    }
  },

  toggleDarkMode: () =>
    set((s) => {
      const next = !s.darkMode;
      try {
        localStorage.setItem("casetwin_theme", next ? "dark" : "light");
      } catch {
        // ignore
      }
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next);
      }
      return { darkMode: next };
    }),
}));
