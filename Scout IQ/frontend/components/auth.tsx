"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, ShieldCheck, UserRound } from "lucide-react";
import {
  allowSessionRestore,
  api,
  currentUser,
  forgetSession,
  getAccessToken,
  loginSession,
  refreshSession,
  sessionSuppressed,
  setAccessToken,
  withSessionLock,
} from "../lib/api";
import type { User } from "../lib/api";
import { Initials, Loading } from "./ui";

interface AuthState {
  user: User | null;
  loading: boolean;
  signIn(username: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  refreshUser(): Promise<User>;
  invalidate(): void;
}
const Context = createContext<AuthState | null>(null);
export function useAuth() {
  const state = useContext(Context);
  if (!state) throw new Error("Authentication context is missing");
  return state;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const channel = useRef<BroadcastChannel | null>(null);
  const userRef = useRef<User | null>(null);
  const updateUser = useCallback((value: User | null) => {
    userRef.current = value;
    setUser(value);
  }, []);
  const refreshUser = useCallback(async () => {
    const value = await currentUser();
    updateUser(value);
    return value;
  }, [updateUser]);
  const invalidate = useCallback(() => {
    forgetSession();
    updateUser(null);
    channel.current?.postMessage({ type: "logout" });
  }, [updateUser]);
  useEffect(() => {
    let mounted = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hydrate = async () => {
      try {
        const token = await refreshSession();
        if (mounted && token) await refreshUser();
      } catch {
        if (mounted) updateUser(null);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    const expired = () => {
      updateUser(null);
      setLoading(false);
    };
    const tokenUpdated = () => {
      clearTimeout(timer);
      const token = getAccessToken();
      if (!token) return;
      if (userRef.current) void refreshUser().catch(() => undefined);
      try {
        const encoded = token
          .split(".")[1]
          .replace(/-/g, "+")
          .replace(/_/g, "/");
        const { exp } = JSON.parse(atob(encoded));
        if (typeof exp === "number")
          timer = setTimeout(
            () => {
              void refreshSession().catch(() => undefined);
            },
            Math.max(1000, exp * 1000 - Date.now() - 30000),
          );
      } catch {
        /* The server verifies tokens; this decode only schedules recovery. */
      }
    };
    window.addEventListener("scoutiq-session-expired", expired);
    window.addEventListener("scoutiq-token-updated", tokenUpdated);
    if (typeof BroadcastChannel !== "undefined") {
      channel.current = new BroadcastChannel("scoutiq-account");
      channel.current.onmessage = (event) => {
        if (event.data?.type === "logout") {
          forgetSession();
          updateUser(null);
        }
        if (event.data?.type === "login") {
          allowSessionRestore();
          setAccessToken(null);
          updateUser(null);
          setLoading(true);
          void hydrate();
        }
      };
    }
    if (sessionSuppressed()) setLoading(false);
    else void hydrate();
    return () => {
      mounted = false;
      clearTimeout(timer);
      channel.current?.close();
      window.removeEventListener("scoutiq-session-expired", expired);
      window.removeEventListener("scoutiq-token-updated", tokenUpdated);
    };
  }, [refreshUser, updateUser]);
  const signIn = async (username: string, password: string) => {
    const value = await loginSession(username, password);
    updateUser(value);
    channel.current?.postMessage({ type: "login" });
    return value;
  };
  const signOut = async () => {
    invalidate();
    await withSessionLock(() =>
      api<void>("/auth/logout", { method: "POST", skipAuthRefresh: true }),
    );
  };
  return (
    <Context.Provider
      value={{ user, loading, signIn, signOut, refreshUser, invalidate }}
    >
      {children}
    </Context.Provider>
  );
}

export function RequireAuth({
  children,
  admin = false,
}: {
  children: React.ReactNode;
  admin?: boolean;
}) {
  const { user, loading } = useAuth();
  const path = usePathname();
  if (loading) return <Loading label="Restoring your secure session…" />;
  if (!user)
    return (
      <div className="state-card">
        <UserRound size={28} />
        <h2>Your scouting workspace is private.</h2>
        <p>Sign in to access this part of ScoutIQ.</p>
        <Link
          className="button"
          href={`/login?next=${encodeURIComponent(path || "/")}`}
        >
          Sign in
        </Link>
      </div>
    );
  if (admin && user.role !== "admin")
    return (
      <div className="state-card" role="alert">
        <ShieldCheck size={28} />
        <h2>Administrator access required.</h2>
        <p>Your scouting account can explore data and manage its own work.</p>
        <Link href="/players" className="button secondary">
          Explore players
        </Link>
      </div>
    );
  return <div key={user.id}>{children}</div>;
}

export function AuthStatus() {
  const { user, loading, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  async function logout() {
    setError(null);
    try {
      await signOut();
    } catch {
      setError("Server sign-out could not be confirmed. Please retry.");
    }
  }
  return (
    <div className="auth-status">
      {loading ? (
        <span className="muted">Restoring session…</span>
      ) : user ? (
        <>
          <Link href="/account" className="account-link">
            <Initials name={user.username} />
            <span>
              <strong>{user.username}</strong>
              <small>
                {user.role === "admin" ? "Administrator" : "Scouting account"}
              </small>
            </span>
          </Link>
          <button
            className="icon-button"
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut size={17} />
          </button>
        </>
      ) : (
        <Link className="button lime sidebar-signin" href="/login">
          Sign in to your workspace
        </Link>
      )}
      {error && (
        <div className="logout-warning" role="alert">
          {error}
          <button onClick={logout}>Retry sign-out</button>
        </div>
      )}
    </div>
  );
}

export function HeaderAccount() {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? (
    <Link className="header-account" href="/account" aria-label="My account">
      <Initials name={user.username} />
      <span>{user.username}</span>
    </Link>
  ) : (
    <Link className="button secondary header-signin" href="/login">
      Sign in <UserRound size={14} />
    </Link>
  );
}
