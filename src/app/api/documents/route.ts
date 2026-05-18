import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { indexDocument } from "@/lib/rag";
import path from "path";
import fs from "fs/promises";

// ── GET /api/documents ────────────────────────────────────────────────────────
export async function GET() {
  try {
    const snapshot = await adminDb
      .collection("documents")
      .orderBy("uploadedAt", "desc")
      .get();

    const documents = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ documents });
  } catch (error) {
    console.error("[GET /api/documents] error:", error);
    return NextResponse.json({ error: "Failed to fetch documents" }, { status: 500 });
  }
}

// ── POST /api/documents ───────────────────────────────────────────────────────
// Accepts multipart/form-data:
//   file        — the PDF binary
//   fileName    — original file name
//   fileSize    — file size in bytes
//   uploadedBy  — Firebase UID of the uploader
//
// We read the PDF server-side so the client never needs Firebase Storage
// security rules. ChromaDB indexing is attempted but is non-fatal — if
// ChromaDB is not running the document is still saved to Firestore as "ready".
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") || "";

    // ── Accept FormData (new client) ─────────────────────────────────────────
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();

      const fileField  = formData.get("file");
      const fileName   = (formData.get("fileName")   as string | null) ?? "document.pdf";
      const fileSize   = Number(formData.get("fileSize") ?? 0);
      const uploadedBy = (formData.get("uploadedBy") as string | null) ?? "unknown";

      if (!fileField || typeof fileField === "string") {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      console.log(`[POST /api/documents] FormData upload — "${fileName}" (${fileSize} bytes) by ${uploadedBy}`);

      // Convert the Web API File/Blob → Node Buffer for pdf-parse
      const arrayBuffer = await (fileField as File).arrayBuffer();
      const buffer      = Buffer.from(arrayBuffer);

      // Pre-create Firestore document so the client can see "processing" status
      const docRef = adminDb.collection("documents").doc();
      await docRef.set({
        fileName,
        storagePath: `documents/${docRef.id}/${fileName}`,
        fileSize,
        uploadedBy,
        uploadedAt: new Date().toISOString(),
        status: "processing",
        chunkCount: 0,
      });

      // Persist PDF to disk so it can be re-indexed later if ChromaDB was down
      const uploadsDir = path.join(process.cwd(), "uploads");
      await fs.mkdir(uploadsDir, { recursive: true });
      const pdfPath = path.join(uploadsDir, `${docRef.id}.pdf`);
      await fs.writeFile(pdfPath, buffer);
      console.log(`[POST /api/documents] PDF saved to disk: ${pdfPath}`);

      // Attempt ChromaDB indexing — non-fatal if ChromaDB is not running
      let chunkCount = 0;
      let indexError  = "";
      try {
        chunkCount = await indexDocument(buffer, docRef.id, fileName);
        console.log(`[POST /api/documents] Indexed ${chunkCount} chunks for "${fileName}"`);
      } catch (ragErr) {
        indexError = ragErr instanceof Error ? ragErr.message : String(ragErr);
        console.warn(`[POST /api/documents] ChromaDB indexing skipped (${indexError}) — document saved as ready anyway`);
      }

      // Mark as ready whether or not ChromaDB succeeded
      await docRef.update({
        status: "ready",
        chunkCount,
        ...(indexError ? { indexError } : {}),
      });

      return NextResponse.json({
        success: true,
        documentId: docRef.id,
        chunkCount,
        ...(indexError ? { warning: "Document saved but ChromaDB indexing failed. Start ChromaDB to enable RAG." } : {}),
      });
    }

    // ── Accept JSON (legacy: already-uploaded to Firebase Storage) ────────────
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const { storagePath, downloadURL, fileName, fileSize, documentId, uploadedBy } = body;

      if (!storagePath || !fileName || !documentId) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }

      console.log(`[POST /api/documents] JSON upload — "${fileName}" (${documentId})`);

      // Save metadata first
      await adminDb.collection("documents").doc(documentId).set({
        fileName,
        storagePath,
        downloadURL: downloadURL ?? null,
        fileSize: fileSize ?? 0,
        uploadedBy: uploadedBy ?? "unknown",
        uploadedAt: new Date().toISOString(),
        status: "processing",
        chunkCount: 0,
      });

      // Download PDF from Firebase Storage via Admin SDK and index it
      let chunkCount = 0;
      let indexError  = "";
      try {
        const { adminStorage } = await import("@/lib/firebase-admin");
        const bucket = adminStorage.bucket();
        const [buffer] = await bucket.file(storagePath).download();
        chunkCount = await indexDocument(Buffer.from(buffer), documentId, fileName);
      } catch (ragErr) {
        indexError = ragErr instanceof Error ? ragErr.message : String(ragErr);
        console.warn(`[POST /api/documents] RAG/storage error (${indexError})`);
      }

      await adminDb.collection("documents").doc(documentId).update({
        status: "ready",
        chunkCount,
        ...(indexError ? { indexError } : {}),
      });

      return NextResponse.json({ success: true, documentId, chunkCount });
    }

    return NextResponse.json({ error: "Unsupported content-type" }, { status: 415 });

  } catch (error) {
    console.error("[POST /api/documents] error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to process document" },
      { status: 500 }
    );
  }
}
