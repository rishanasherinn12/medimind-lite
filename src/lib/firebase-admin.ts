/**
 * Firebase Admin SDK — lazy singleton.
 *
 * Initialised on first use (not at module load) so Vercel build-time
 * never crashes when env vars are absent. Each getter throws a clear
 * error if the required env vars are missing at runtime.
 */
import admin from "firebase-admin";

let _app: admin.app.App | null = null;

function getApp(): admin.app.App {
  if (_app) return _app;

  // Re-use an existing app (hot-reload / multiple imports)
  if (admin.apps.length > 0) {
    _app = admin.apps[0]!;
    return _app;
  }

  const projectId   = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const rawKey      = process.env.FIREBASE_ADMIN_PRIVATE_KEY;
  const bucket      = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!projectId || !clientEmail || !rawKey) {
    throw new Error(
      "[firebase-admin] Missing env vars: FIREBASE_ADMIN_PROJECT_ID, " +
      "FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY"
    );
  }

  // Vercel stores the key with literal \n — replace so PEM is valid
  const privateKey = rawKey.replace(/\\n/g, "\n");

  _app = admin.initializeApp({
    credential: admin.credential.cert({ projectId, clientEmail, privateKey }),
    storageBucket: bucket,
  });

  return _app;
}

/** Server-side Firestore client */
export function getAdminDb(): admin.firestore.Firestore {
  return getApp().firestore();
}

/** Server-side Storage client */
export function getAdminStorage(): admin.storage.Storage {
  return getApp().storage();
}

// Convenience aliases (keep backward compat with existing imports)
export const adminDb      = new Proxy({} as admin.firestore.Firestore, {
  get: (_, prop) => (getAdminDb() as never)[prop as never],
});
export const adminStorage = new Proxy({} as admin.storage.Storage, {
  get: (_, prop) => (getAdminStorage() as never)[prop as never],
});

export { admin };
