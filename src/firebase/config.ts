"use client";

import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getStorage, type FirebaseStorage } from "firebase/storage";

// ─── Guard ────────────────────────────────────────────────────────────────────
export const isFirebaseConfigured =
  typeof window !== "undefined"
    ? Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY)
    : Boolean(process.env.NEXT_PUBLIC_FIREBASE_API_KEY);

// ─── Lazy singletons ─────────────────────────────────────────────────────────
let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;
let _storage: FirebaseStorage | null = null;

function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (_app) return _app;
  try {
    _app = getApps().length > 0 ? getApp() : initializeApp({
      apiKey:            process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain:        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId:         process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket:     process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId:             process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });
  } catch (e) {
    console.error("[Firebase] init failed:", e);
  }
  return _app;
}

export function getFirebaseAuth(): Auth {
  if (!_auth) {
    const app = getFirebaseApp();
    if (!app) throw new Error("Firebase not configured. Add .env.local keys.");
    _auth = getAuth(app);
  }
  return _auth;
}

export function getFirebaseDb(): Firestore {
  if (!_db) {
    const app = getFirebaseApp();
    if (!app) throw new Error("Firebase not configured. Add .env.local keys.");
    _db = getFirestore(app);
  }
  return _db;
}

export function getFirebaseStorage(): FirebaseStorage {
  if (!_storage) {
    const app = getFirebaseApp();
    if (!app) throw new Error("Firebase not configured. Add .env.local keys.");
    _storage = getStorage(app);
  }
  return _storage;
}

// ─── Legacy flat exports (backward compat with existing lib/firebase.ts) ─────
// These are null when Firebase is not configured — components must check
export { _auth as auth, _db as db, _storage as storage };
