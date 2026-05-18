"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { onAuthChange } from "@/firebase/auth";
import { getUserProfile } from "@/firebase/firestore";
import { isFirebaseConfigured } from "@/firebase/config";
import type { UserProfile } from "@/types";

// ─── Context ──────────────────────────────────────────────────────────────────
interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
});

// ─── Provider ─────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // If Firebase isn't configured at all, stop immediately
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = onAuthChange(async (firebaseUser) => {
        setUser(firebaseUser);

        if (firebaseUser) {
          const p = await getUserProfile(firebaseUser.uid);
          setProfile(p);
        } else {
          setProfile(null);
        }

        setLoading(false);
      });
    } catch (e) {
      console.error("[AuthProvider]", e);
      setLoading(false);
    }

    return () => unsubscribe?.();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin: profile?.role === "admin",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuth() {
  return useContext(AuthContext);
}
