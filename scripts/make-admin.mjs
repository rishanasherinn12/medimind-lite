/**
 * One-time script: promote a user to admin role in Firestore.
 *
 * Usage:
 *   node scripts/make-admin.mjs <email>
 *
 * Example:
 *   node scripts/make-admin.mjs admin@medimind.com
 */

import admin from "firebase-admin";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

// Load service account from the downloaded JSON
const serviceAccount = require(
  "C:/Users/Administrator/Downloads/medimind-lite-firebase-adminsdk-fbsvc-2afbb6eaea.json"
);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db    = admin.firestore();
const auth  = admin.auth();
const email = process.argv[2];

if (!email) {
  console.error("❌  Usage: node scripts/make-admin.mjs <email>");
  process.exit(1);
}

try {
  // 1. Look up the user by email in Firebase Auth
  const userRecord = await auth.getUserByEmail(email);
  const { uid, displayName } = userRecord;

  // 2. Update (or create) their Firestore document with role = "admin"
  await db.doc(`users/${uid}`).set(
    { role: "admin", uid, email },
    { merge: true }
  );

  console.log(`✅  Success! "${email}" (uid: ${uid}) is now an admin.`);
  console.log(`    Name: ${displayName ?? "(not set)"}`);
  console.log(`    Firestore: users/${uid} → role: "admin"`);
  console.log();
  console.log("    Sign in at http://localhost:3000/login");
} catch (err) {
  if (err.code === "auth/user-not-found") {
    console.error(`❌  No Firebase Auth user found for "${email}".`);
    console.error("    Sign up first at http://localhost:3000/signup, then re-run this script.");
  } else {
    console.error("❌  Error:", err.message);
  }
  process.exit(1);
}
