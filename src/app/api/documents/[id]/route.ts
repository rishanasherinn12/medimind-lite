import { NextRequest, NextResponse } from "next/server";
import { adminDb, adminStorage } from "@/lib/firebase-admin";
import { deleteDocumentFromChroma } from "@/lib/rag";

// DELETE /api/documents/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { id } = params;

  try {
    const docRef = adminDb.collection("documents").doc(id);
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return NextResponse.json({ error: "Document not found" }, { status: 404 });
    }

    const data = docSnap.data()!;

    // Delete from Firebase Storage
    try {
      const bucket = adminStorage.bucket();
      await bucket.file(data.storagePath).delete();
    } catch {
      // File might already be deleted
    }

    // Delete embeddings from ChromaDB
    await deleteDocumentFromChroma(id);

    // Delete from Firestore
    await docRef.delete();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/documents/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete document" }, { status: 500 });
  }
}
