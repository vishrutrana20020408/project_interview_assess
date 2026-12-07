"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiRequest, type Role, type User } from "../lib/api";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  authError: string;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string, role: Role) => Promise<User>;
  signUp: (
    fullName: string,
    email: string,
    password: string,
    profile: {
      mobile_number: string | null;
      primary_skill: string;
      qualification: string | null;
    },
  ) => Promise<User>;
  acceptInvitation: (token: string, password: string) => Promise<User>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setUser(await apiRequest<User>("/auth/me"));
      setAuthError("");
    } catch (error) {
      if (error instanceof Error && ["Sign in required", "Session expired", "Account unavailable"].includes(error.message)) {
        setUser(null);
        setAuthError("");
      } else {
        setUser(null);
        setAuthError(error instanceof Error ? error.message : "Could not verify your session.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const signIn = useCallback(async (email: string, password: string, role: Role) => {
    const nextUser = await apiRequest<User>("/auth/login", {
      method: "POST",
      body: { email, password, role },
    });
    setUser(nextUser);
    setAuthError("");
    return nextUser;
  }, []);

  const signUp = useCallback(async (
    fullName: string,
    email: string,
    password: string,
    profile: {
      mobile_number: string | null;
      primary_skill: string;
      qualification: string | null;
    },
  ) => {
    const nextUser = await apiRequest<User>("/auth/register", {
      method: "POST",
      body: { full_name: fullName, email, password, ...profile },
    });
    setUser(nextUser);
    setAuthError("");
    return nextUser;
  }, []);

  const acceptInvitation = useCallback(async (token: string, password: string) => {
    const nextUser = await apiRequest<User>("/auth/accept-invitation", {
      method: "POST",
      body: { token, password },
    });
    setUser(nextUser);
    setAuthError("");
    return nextUser;
  }, []);

  const signOut = useCallback(async () => {
    await apiRequest<void>("/auth/logout", { method: "POST" });
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, authError, refresh, signIn, signUp, acceptInvitation, signOut }),
    [user, loading, authError, refresh, signIn, signUp, acceptInvitation, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
