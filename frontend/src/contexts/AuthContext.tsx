import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { apiPost } from "@/lib/api";

export const IDLE_TIMEOUT_MS = 3 * 60 * 1000; // 3 menit

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "developer" | "admin" | "petugas_vk" | string;
  active: boolean;
}

interface LoginResponse {
  token: string;
  user: AuthUser;
  idle_timeout_seconds: number;
}

interface AuthContextValue {
  user: AuthUser | null;
  token: string | null;
  remainingSeconds: number;
  idleExpired: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: (reason?: "idle" | "manual") => void;
}

const TOKEN_KEY = "simpama_auth_token";
const USER_KEY = "simpama_auth_user";
const ACTIVITY_KEY = "simpama_last_activity";

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    const savedToken = localStorage.getItem(TOKEN_KEY);
    const savedAt = Number(localStorage.getItem(ACTIVITY_KEY) || "0");
    if (savedToken && savedAt > 0 && Date.now() - savedAt >= IDLE_TIMEOUT_MS) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem(ACTIVITY_KEY);
      return null;
    }
    return savedToken;
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  });

  const [idleExpired, setIdleExpired] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(IDLE_TIMEOUT_MS / 1000);
  const lastActivityRef = useRef<number>(
    Number(localStorage.getItem(ACTIVITY_KEY) || Date.now()),
  );

  const logout = useCallback((reason: "idle" | "manual" = "manual") => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ACTIVITY_KEY);
    setToken(null);
    setUser(null);
    setIdleExpired(reason === "idle");
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiPost<LoginResponse>("/auth/login", { email, password });
    const now = Date.now();
    lastActivityRef.current = now;
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(USER_KEY, JSON.stringify(res.user));
    localStorage.setItem(ACTIVITY_KEY, String(now));
    setToken(res.token);
    setUser(res.user);
    setIdleExpired(false);
    setRemainingSeconds(IDLE_TIMEOUT_MS / 1000);
  }, []);

  useEffect(() => {
    if (!token) return;

    const markActive = () => {
      const now = Date.now();
      lastActivityRef.current = now;
      localStorage.setItem(ACTIVITY_KEY, String(now));
    };

    markActive();

    const events: Array<keyof WindowEventMap> = [
      "mousemove",
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
    ];
    for (const ev of events) {
      window.addEventListener(ev, markActive, { passive: true });
    }

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const left = Math.max(0, Math.ceil((IDLE_TIMEOUT_MS - elapsed) / 1000));
      setRemainingSeconds(left);
      if (elapsed >= IDLE_TIMEOUT_MS) {
        logout("idle");
      }
    }, 1000);

    return () => {
      for (const ev of events) {
        window.removeEventListener(ev, markActive);
      }
      window.clearInterval(timer);
    };
  }, [token, logout]);

  return (
    <AuthContext.Provider
      value={{ user, token, remainingSeconds, idleExpired, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
