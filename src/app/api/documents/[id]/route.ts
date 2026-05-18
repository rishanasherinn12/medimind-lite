import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase-admin";
import { deleteChunks } from "@/lib/rag";

export const runtime = "nodejs";

// DELETE /api/documents/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const db      = getAdminDb();
    const docRef  = db.collection("documents").doc(id);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const data = docSnap.data()!;

    // 1. Delete PDF from Firebase Storage (non-fatal)
    try {
      const bucket = getAdminStorage().bucket();
      await bucket.file(data.storagePath).delete();
      console.log(`[DELETE /api/documents/${id}] Removed from Storage: ${data.storagePath}`);
    } catch (err) {
      console.warn(`[DELETE /api/documents/${id}] Storage delete skipped:`, (err as Error).message);
    }

    // 2. Delete text chunks from Firestore `chunks` collection
    await deleteChunks(id);

    // 3. Delete document metadata
    await docRef.delete();
    console.log(`[DELETE /api/documents/${id}] Document "${data.fileName}" fully deleted`);

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error(`[DELETE /api/documents/${id}]`, error);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
