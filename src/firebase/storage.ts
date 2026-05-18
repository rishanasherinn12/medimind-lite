"use client";

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  type UploadTask,
} from "firebase/storage";
import { getFirebaseStorage } from "./config";
import { generateId } from "@/lib/utils";

export interface UploadResult {
  downloadURL: string;
  storagePath: string;
  documentId: string;
}

/**
 * Upload a PDF to Firebase Storage.
 * @param file        PDF file from <input>
 * @param userId      UID of the uploader
 * @param onProgress  Optional progress callback (0–100)
 * @returns           { downloadURL, storagePath, documentId }
 */
export async function uploadPDF(
  file: File,
  userId: string,
  onProgress?: (pct: number) => void
): Promise<UploadResult> {
  const storage = getFirebaseStorage();
  const documentId = generateId();
  const storagePath = `documents/${documentId}/${file.name}`;
  const storageRef = ref(storage, storagePath);

  await new Promise<void>((resolve, reject) => {
    const task: UploadTask = uploadBytesResumable(storageRef, file, {
      contentType: "application/pdf",
      customMetadata: { uploadedBy: userId },
    });

    task.on(
      "state_changed",
      (snap) => {
        const pct = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
        onProgress?.(pct);
      },
      reject,
      resolve
    );
  });

  const downloadURL = await getDownloadURL(storageRef);
  return { downloadURL, storagePath, documentId };
}

/**
 * Delete a file from Firebase Storage by its path.
 */
export async function deleteStorageFile(storagePath: string): Promise<void> {
  try {
    const storage = getFirebaseStorage();
    await deleteObject(ref(storage, storagePath));
  } catch (e: unknown) {
    // Ignore "object not found" — already deleted
    if ((e as { code?: string })?.code !== "storage/object-not-found") throw e;
  }
}
