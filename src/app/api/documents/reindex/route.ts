/**
 * POST /api/documents/reindex
 *
 * Re-indexes documents whose chunkCount is 0 (e.g. first upload failed).
 * Downloads each PDF from Firebase Storage, re-parses, re-stores Firestore chunks.
 *
 * Optional body: { documentId: string } — re-index a single document.
 *
 * GET /api/documents/reindex — returns current chunk stats.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase-admin";
import { indexDocument, deleteChunks, getChunkCount } from "@/lib/rag";

export const runtime     = "nodejs";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body     = await req.json().catch(() => ({}));
    const singleId = body?.documentId as string | undefined;

    const db       = getAdminDb();
    const snapshot = await db.collection("documents").orderBy("uploadedAt", "desc").get();

    const results: {
      id: string; fileName: string; status: string; chunkCount: number; error?: string;
    }[] = [];

    for (const docSnap of snapshot.docs) {
      const data = docSnap.data();
      const id   = docSnap.id;

      if (singleId && id !== singleId) continue;

      console.log(`[reindex] Processing "${data.fileName}" (${id})`);

      // Download PDF from Firebase Storage
      let buffer: Buffer;
      try {
        const bucket     = getAdminStorage().bucket();
        const [rawBuffer] = await bucket.file(data.storagePath).download();
        buffer = Buffer.from(rawBuffer);
        console.log(`[reindex] Downloaded ${buffer.length} bytes from Storage`);
      } catch (dlErr) {
        const msg = (dlErr as Error).message;
        console.warn(`[reindex] Cannot download "${data.fileName}": ${msg}`);
        results.push({ id, fileName: data.fileName, status: "skipped_no_storage", chunkCount: 0,
          error: "PDF not found in Firebase Storage — re-upload the file" });
        continue;
      }

      // Delete old chunks then re-index
      try {
        await deleteChunks(id);
        const chunkCount = await indexDocument(buffer, id, data.fileName);

        await db.collection("documents").doc(id).update({
          chunkCount,
          status:     "ready",
          indexError: null,
        });

        console.log(`[reindex] "${data.fileName}" — ${chunkCount} chunks`);
        results.push({ id, fileName: data.fileName, status: "indexed", chunkCount });

      } catch (err) {
        const msg = (err as Error).message;
        console.error(`[reindex] Error for "${data.fileName}":`, msg);
        await db.collection("documents").doc(id).update({ status: "error", indexError: msg }).catch(() => {});
        results.push({ id, fileName: data.fileName, status: "error", chunkCount: 0, error: msg });
      }
    }

    const totalChunks = await getChunkCount();
    console.log(`[reindex] Done. Total chunks in Firestore: ${totalChunks}`);

    return NextResponse.json({ success: true, results, totalChunks });

  } catch (err) {
    console.error("[reindex] Fatal:", err);
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

// GET — collection stats for admin page
export async function GET() {
  try {
    const totalChunks = await getChunkCount();
    return NextResponse.json({
      totalChunks,
      collections: ["chunks (Firestore)"],
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
