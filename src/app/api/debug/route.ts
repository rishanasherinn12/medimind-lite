/**
 * GET /api/debug?q=Diabetes
 *
 * Returns full RAG pipeline diagnostics:
 *  - ChromaDB health
 *  - Collection stats (chunk count, collection names)
 *  - Retrieval results for the test query
 *  - LLM reachability
 */
import { NextRequest, NextResponse } from "next/server";
import { checkChromaHealth, getCollectionStats, COLLECTION_NAME } from "@/lib/rag";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { HuggingFaceTransformersEmbeddings } from "@langchain/community/embeddings/huggingface_transformers";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage } from "@langchain/core/messages";
import path from "path";
import fs from "fs/promises";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q") || "Diabetes";
  const CHROMA_URL = process.env.CHROMA_URL || "http://localhost:8000";

  const report: Record<string, unknown> = {
    timestamp:      new Date().toISOString(),
    testQuery:      query,
    collectionName: COLLECTION_NAME,
    chromaUrl:      CHROMA_URL,
  };

  // 1. ChromaDB health
  report.chromaHealthy = await checkChromaHealth();

  // 2. Collection stats
  const stats = await getCollectionStats();
  report.totalChunks  = stats.count;
  report.collections  = stats.collections;

  // 3. Uploads on disk
  const uploadsDir = path.join(process.cwd(), "uploads");
  try {
    const files = await fs.readdir(uploadsDir);
    report.uploadedFiles = files;
  } catch {
    report.uploadedFiles = [];
  }

  // 4. Similarity search
  report.retrievalResults = [];
  if (report.chromaHealthy && stats.count > 0) {
    try {
      const embeddings = new HuggingFaceTransformersEmbeddings({
        model: "Xenova/all-MiniLM-L6-v2",
      });
      const vectorStore = new Chroma(embeddings, {
        collectionName: COLLECTION_NAME,
        url: CHROMA_URL,
      });
      const docs = await vectorStore.similaritySearch(query, 3);
      report.retrievalResults = docs.map((d) => ({
        fileName: d.metadata.fileName,
        excerpt:  d.pageContent.substring(0, 200),
        metadata: d.metadata,
      }));
      report.retrievalCount = docs.length;
    } catch (e) {
      report.retrievalError = (e as Error).message;
    }
  }

  // 5. Groq reachability
  try {
    const llm = new ChatGroq({
      model: "llama-3.3-70b-versatile",
      apiKey: process.env.GROQ_API_KEY,
      maxTokens: 30,
    });
    await llm.invoke([new HumanMessage("Say: ok")]);
    report.groqReachable = true;
  } catch (e) {
    report.groqReachable = false;
    report.groqError = (e as Error).message;
  }

  return NextResponse.json(report, { status: 200 });
}
