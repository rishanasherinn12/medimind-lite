import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase-admin";
import { indexDocument } from "@/lib/rag";

export const runtime    = "nodejs";
export const maxDuration = 60; // seconds — Vercel Pro; ignored on Hobby (10s cap)

// ── GET /api/documents ────────────────────────────────────────────────────────
export async function GET() {
  try {
    const db       = getAdminDb();
    const snapshot = await db
      .collection("documents")
      .orderBy("uploadedAt", "desc")
      .get();

    const documents = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    return NextResponse.json({ documents });
  } catch (error) {
    console.error("[GET /api/documents]", error);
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
// No filesystem writes — PDF is kept in memory, stored in Firebase Storage,
// and text chunks are stored in Firestore. Fully Vercel-compatible.
export async function POST(req: NextRequest) {
  try {
    const contentType = req.headers.get("content-type") ?? "";

    if (!contentType.includes("multipart/form-data")) {
      return NextResponse.json({ error: "Expected multipart/form-data" }, { status: 415 });
    }

    const formData = await req.formData();
    const fileField  = formData.get("file");
    const fileName   = (formData.get("fileName")   as string | null) ?? "document.pdf";
    const fileSize   = Number(formData.get("fileSize") ?? 0);
    const uploadedBy = (formData.get("uploadedBy") as string | null) ?? "unknown";

    if (!fileField || typeof fileField === "string") {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    console.log(`[POST /api/documents] "${fileName}" (${fileSize} bytes) by ${uploadedBy}`);

    // Convert Blob → Node Buffer (stays in memory — no filesystem touch)
    const arrayBuffer = await (fileField as File).arrayBuffer();
    const buffer      = Buffer.from(arrayBuffer);

    const db     = getAdminDb();
    const docRef = db.collection("documents").doc();

    const storagePath = `documents/${docRef.id}/${fileName}`;

    // Persist metadata immediately so the UI sees the document right away
    await docRef.set({
      fileName,
      storagePath,
      fileSize,
      uploadedBy,
      uploadedAt: new Date().toISOString(),
      status:     "processing",
      chunkCount: 0,
    });

    // ── Upload PDF to Firebase Storage ──────────────────────────────────────
    // Non-fatal — if Storage isn't configured the RAG still works via Firestore chunks
    let storageOk = false;
    try {
      const bucket = getAdminStorage().bucket();
      const file   = bucket.file(storagePath);
      await file.save(buffer, {
        metadata: {
          contentType: "application/pdf",
          metadata:    { uploadedBy },
        },
      });
      storageOk = true;
      console.log(`[POST /api/documents] Uploaded to Firebase Storage: ${storagePath}`);
    } catch (storageErr) {
      console.warn("[POST /api/documents] Firebase Storage upload skipped:", (storageErr as Error).message);
    }

    // ── Index PDF text into Firestore chunks ────────────────────────────────
    let chunkCount = 0;
    let indexError = "";
    try {
      chunkCount = await indexDocument(buffer, docRef.id, fileName);
      console.log(`[POST /api/documents] Indexed ${chunkCount} chunks for "${fileName}"`);
    } catch (ragErr) {
      indexError = (ragErr as Error).message;
      console.error("[POST /api/documents] Indexing failed:", indexError);
    }

    // Mark document as ready
    await docRef.update({
      status:     indexError ? "error" : "ready",
      chunkCount,
      storageOk,
      ...(indexError ? { indexError } : {}),
    });

    return NextResponse.json({
      success:    !indexError,
      documentId: docRef.id,
      chunkCount,
      ...(indexError ? { error: indexError } : {}),
    });

  } catch (error) {
    console.error("[POST /api/documents] Fatal:", error);
    return NextResponse.json(
      { error: (error as Error).message ?? "Failed to process document" },
      { status: 500 }
    );
  }
}
