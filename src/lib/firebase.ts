"use client";

/**
 * Backward-compatible re-exports.
 * All real logic lives in src/firebase/config.ts
 */
export {
  isFirebaseConfigured,
  getFirebaseAuth,
  getFirebaseDb,
  getFirebaseStorage,
} from "@/firebase/config";
