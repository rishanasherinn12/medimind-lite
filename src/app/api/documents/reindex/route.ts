/**
 * POST /api/documents/reindex
 *
 * Re-indexes all documents whose PDF is saved on disk (uploads/{id}.pdf)
 * but whose chunkCount is 0 (i.e. ChromaDB was down during original upload).
 *
 * Also accepts an optional body: { documentId: string } to re-index a single doc.
 */
import { NextRequest, NextResponse } from "next/server";
import { adminDb } from "@/lib/firebase-admin";
import { indexDocument, getCollectionStats, COLLECTION_NAME } from "@/lib/rag";
import path from "path";
import fs from "fs/promises";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const uploadsDir = path.join(process.cwd(), "uploads");

  try {
    const body = await req.json().catch(() => ({}));
    const singleId: string | undefined = body?.documentId;

    // Get all Firestore documents (or just the one requested)
    let query = adminDb.collection("documents").orderBy("uploadedAt", "desc");
    const snapshot = await query.get();

    const results: { id: string; fileName: string; status: string; chunkCount: number; error?: string }[] = [];

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const id   = docSnap.id;

      // Skip if caller wants a specific doc and this isn't it
      if (singleId && id !== singleId) continue;

      const pdfPath = path.join(uploadsDir, `${id}.pdf`);

      // Check if PDF exists on disk
      let pdfExists = false;
      try {
        await fs.access(pdfPath);
        pdfExists = true;
      } catch {
        results.push({ id, fileName: data.fileName, status: "skipped_no_file", chunkCount: 0,
          error: "PDF not found on disk — re-upload the file" });
        continue;
      }

      try {
        console.log(`[reindex] Re-indexing "${data.fileName}" (${id})…`);
        const buffer     = await fs.readFile(pdfPath);
        const chunkCount = await indexDocument(buffer, id, data.fileName);

        await adminDb.collection("documents").doc(id).update({
          chunkCount,
          status:     "ready",
          indexError: null,
        });

        console.log(`[reindex] "${data.fileName}" — ${chunkCount} chunks indexed`);
        results.push({ id, fileName: data.fileName, status: "indexed", chunkCount });

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`[reindex] Error for "${data.fileName}":`, msg);
        results.push({ id, fileName: data.fileName, status: "error", chunkCount: 0, error: msg });
      }
    }

    // Final stats
    const stats = await getCollectionStats();
    console.log(`[reindex] Done. Collection "${COLLECTION_NAME}" now has ${stats.count} total chunks`);

    return NextResponse.json({
      success: true,
      results,
      collectionName: COLLECTION_NAME,
      totalChunks:    stats.count,
    });

  } catch (err) {
    console.error("[reindex] Fatal:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Re-index failed" },
      { status: 500 }
    );
  }
}

// GET /api/documents/reindex — diagnostic: show collection stats
export async function GET() {
  try {
    const stats = await getCollectionStats();
    return NextResponse.json({
      collectionName: COLLECTION_NAME,
      totalChunks:    stats.count,
      collections:    stats.collections,
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
