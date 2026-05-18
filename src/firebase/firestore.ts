"use client";

import {
  doc,
  getDoc,
  setDoc,
  addDoc,
  getDocs,
  deleteDoc,
  query,
  collection,
  orderBy,
  limit as fsLimit,
  serverTimestamp,
  Timestamp,
  where,
} from "firebase/firestore";
import { getFirebaseDb } from "./config";
import type { UserProfile, ChatMessage, MedDocument } from "@/types";

// ─── USERS ────────────────────────────────────────────────────────────────────

export async function createUserProfile(
  uid: string,
  data: { uid: string; email: string; name: string; role: "admin" | "user" }
) {
  const db = getFirebaseDb();
  await setDoc(doc(db, "users", uid), {
    ...data,
    createdAt: new Date().toISOString(),
  });
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const db = getFirebaseDb();
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch {
    return null;
  }
}

export async function updateUserProfile(
  uid: string,
  data: Partial<Pick<UserProfile, "name" | "role">>
) {
  const db = getFirebaseDb();
  await setDoc(doc(db, "users", uid), data, { merge: true });
}

// ─── CHAT HISTORY ─────────────────────────────────────────────────────────────

export async function saveChatMessage(
  userId: string,
  message: Omit<ChatMessage, "id" | "timestamp">
) {
  const db = getFirebaseDb();
  await addDoc(collection(db, "chats"), {
    ...message,
    userId,
    timestamp: serverTimestamp(),
  });
}

export async function getChatHistory(
  userId: string,
  limitCount = 50
): Promise<ChatMessage[]> {
  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, "chats"),
      where("userId", "==", userId),
      orderBy("timestamp", "asc"),
      fsLimit(limitCount)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        role: data.role,
        content: data.content,
        sources: data.sources ?? [],
        timestamp:
          data.timestamp instanceof Timestamp
            ? data.timestamp.toDate().toISOString()
            : new Date().toISOString(),
      } as ChatMessage;
    });
  } catch {
    return [];
  }
}

export async function clearChatHistory(userId: string) {
  const db = getFirebaseDb();
  const q = query(collection(db, "chats"), where("userId", "==", userId));
  const snap = await getDocs(q);
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

// ─── DOCUMENTS ────────────────────────────────────────────────────────────────

/** Called client-side after a successful upload; API routes mirror this server-side */
export async function saveDocumentMetadata(
  data: Omit<MedDocument, "id">
): Promise<string> {
  const db = getFirebaseDb();
  const ref = await addDoc(collection(db, "documents"), {
    ...data,
    uploadedAt: new Date().toISOString(),
  });
  return ref.id;
}

export async function getDocumentsClient(): Promise<MedDocument[]> {
  try {
    const db = getFirebaseDb();
    const q = query(
      collection(db, "documents"),
      orderBy("uploadedAt", "desc")
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() } as MedDocument));
  } catch {
    return [];
  }
}
