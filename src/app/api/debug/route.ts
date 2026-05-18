/**
 * GET /api/debug?q=Diabetes
 *
 * Full RAG pipeline diagnostic — Firestore chunk stats, retrieval test, Groq ping.
 */
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase-admin";
import { getChunkCount } from "@/lib/rag";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage } from "@langchain/core/messages";

export const runtime = "nodejs";

type Chunk = { documentId: string; fileName: string; content: string; chunkIndex: number };

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q") || "Diabetes";

  const report: Record<string, unknown> = {
    timestamp:   new Date().toISOString(),
    testQuery:   query,
    storageType: "Firestore chunks collection",
  };

  // 1. Chunk count
  try {
    report.totalChunks = await getChunkCount();
    report.firestoreOk = true;
  } catch (e) {
    report.firestoreOk    = false;
    report.firestoreError = (e as Error).message;
    report.totalChunks    = 0;
  }

  // 2. Retrieval test — score chunks against the query by simple keyword match
  report.retrievalResults = [];
  if ((report.totalChunks as number) > 0) {
    try {
      const db   = getAdminDb();
      const snap = await db.collection("chunks").limit(100).get();
      const all  = snap.docs.map((d) => d.data() as Chunk);

      const q = query.toLowerCase();
      const scored = all
        .map((c) => ({
          fileName: c.fileName,
          score: (c.content.toLowerCase().split(q).length - 1),
          excerpt: c.content.substring(0, 150),
        }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 3);

      report.retrievalResults = scored;
      report.retrievalCount   = scored.length;
    } catch (e) {
      report.retrievalError = (e as Error).message;
    }
  }

  // 3. Groq ping
  try {
    const llm = new ChatGroq({
      model:     "llama-3.3-70b-versatile",
      apiKey:    process.env.GROQ_API_KEY,
      maxTokens: 10,
    });
    await llm.invoke([new HumanMessage("Say: ok")]);
    report.groqReachable = true;
  } catch (e) {
    report.groqReachable = false;
    report.groqError     = (e as Error).message;
  }

  return NextResponse.json(report);
}
