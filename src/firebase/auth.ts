"use client";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./config";
import { createUserProfile, getUserProfile } from "./firestore";

// ─── Cookie helpers ───────────────────────────────────────────────────────────
const COOKIE_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function setSessionCookies(uid: string, role: string) {
  document.cookie = `mm_uid=${uid}; path=/; SameSite=Strict; max-age=${COOKIE_MAX_AGE}`;
  document.cookie = `mm_role=${role}; path=/; SameSite=Strict; max-age=${COOKIE_MAX_AGE}`;
}

function clearSessionCookies() {
  document.cookie = "mm_uid=; path=/; max-age=0";
  document.cookie = "mm_role=; path=/; max-age=0";
}

// ─── Sign Up ──────────────────────────────────────────────────────────────────
export async function signUpWithEmail(
  email: string,
  password: string,
  name: string
) {
  const auth = getFirebaseAuth();
  const cred = await createUserWithEmailAndPassword(auth, email, password);

  // Always "user" role on self-registration
  await createUserProfile(cred.user.uid, { uid: cred.user.uid, email, name, role: "user" });

  setSessionCookies(cred.user.uid, "user");
  return cred.user;
}

// ─── Sign In ──────────────────────────────────────────────────────────────────
export async function signInWithEmail(email: string, password: string) {
  const auth = getFirebaseAuth();
  const cred = await signInWithEmailAndPassword(auth, email, password);

  // Fetch role from Firestore so cookie reflects real role
  const profile = await getUserProfile(cred.user.uid);
  const role = profile?.role ?? "user";

  setSessionCookies(cred.user.uid, role);
  return { user: cred.user, role };
}

// ─── Sign Out ─────────────────────────────────────────────────────────────────
export async function signOutUser() {
  const auth = getFirebaseAuth();
  await signOut(auth);
  clearSessionCookies();
}

// ─── Auth state observer (used by AuthProvider) ───────────────────────────────
export function onAuthChange(
  callback: (user: User | null) => void
): () => void {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      // Re-sync cookies on page reload / token refresh
      const profile = await getUserProfile(user.uid);
      setSessionCookies(user.uid, profile?.role ?? "user");
    } else {
      clearSessionCookies();
    }
    callback(user);
  });
}
