"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { api, getToken, setToken } from "@/lib/api";
import type { Contractor, Session, User } from "@/lib/types";

type AuthValue = {
  session: Session | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUser: (user: User) => void;
  updateContractor: (contractor: Contractor) => void;
};

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    api<Session>("/api/auth/me")
      .then((data) => setSession(data))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const data = await api<Session & { token: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setSession({ user: data.user, contractor: data.contractor });
  };

  const logout = () => {
    setToken(null);
    setSession(null);
  };

  const updateUser = (user: User) => {
    setSession((current) => (current ? { ...current, user } : current));
  };

  const updateContractor = (contractor: Contractor) => {
    setSession((current) => (current ? { ...current, contractor } : current));
  };

  return (
    <AuthContext.Provider
      value={{ session, loading, login, logout, updateUser, updateContractor }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
