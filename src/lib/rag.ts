/**
 * RAG pipeline — Vercel-compatible implementation
 *
 * Storage  : Firestore `chunks` collection (no ChromaDB server required)
 * Retrieval: In-process TF-IDF ranking (no embedding model download)
 * Generation: Groq LLaMA 3.3 70B
 *
 * Chunk document ID format: `{documentId}_{chunkIndex}`
 * Chunk collection        : `chunks`
 */

import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { ChatGroq }       from "@langchain/groq";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { getAdminDb }     from "./firebase-admin";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Chunk {
  documentId: string;
  fileName:   string;
  content:    string;
  chunkIndex: number;
}

// ── TF-IDF similarity ─────────────────────────────────────────────────────────
function scoreChunk(query: string, content: string): number {
  const stop = new Set(["the","a","an","is","in","of","to","and","or","for","with","on","at","by","from","be","are","was","were"]);

  const tokenise = (s: string) =>
    s.toLowerCase()
     .replace(/[^a-z0-9\s]/g, " ")
     .split(/\s+/)
     .filter((w) => w.length > 2 && !stop.has(w));

  const qTerms   = tokenise(query);
  const cWords   = tokenise(content);
  const cTotal   = cWords.length || 1;

  // Term frequency map for the chunk
  const tf: Record<string, number> = {};
  for (const w of cWords) tf[w] = (tf[w] ?? 0) + 1;

  let score = 0;
  for (const t of qTerms) {
    if (tf[t]) score += (tf[t] / cTotal) * 10;
  }

  // Bonus: exact phrase hit in content
  if (content.toLowerCase().includes(query.toLowerCase())) score += 3;

  return score;
}

// ── Store chunks in Firestore ─────────────────────────────────────────────────
export async function storeChunks(chunks: Chunk[]): Promise<void> {
  const db    = getAdminDb();
  const batch = db.batch();

  for (const chunk of chunks) {
    const id  = `${chunk.documentId}_${chunk.chunkIndex}`;
    const ref = db.collection("chunks").doc(id);
    batch.set(ref, chunk);
  }

  await batch.commit();
  console.log(`[RAG] Stored ${chunks.length} chunks in Firestore`);
}

// ── Delete all chunks for a document ──────────────────────────────────────────
export async function deleteChunks(documentId: string): Promise<void> {
  const db   = getAdminDb();
  const snap = await db
    .collection("chunks")
    .where("documentId", "==", documentId)
    .get();

  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  console.log(`[RAG] Deleted ${snap.size} chunks for documentId=${documentId}`);
}

// ── Count chunks ──────────────────────────────────────────────────────────────
export async function getChunkCount(): Promise<number> {
  const db   = getAdminDb();
  const snap = await db.collection("chunks").count().get();
  return snap.data().count;
}

// ── Index a PDF buffer ────────────────────────────────────────────────────────
export async function indexDocument(
  pdfBuffer: Buffer,
  documentId: string,
  fileName:   string
): Promise<number> {
  console.log(`[RAG] indexDocument — "${fileName}" (${pdfBuffer.length} bytes)`);

  // 1. Extract text — dynamic import avoids Vercel build-trace executing pdf-parse's test fixture
  const { default: pdfParse } = await import("pdf-parse");
  const parsed = await pdfParse(pdfBuffer);
  const text   = parsed.text.trim();
  console.log(`[RAG] Extracted ${text.length} chars`);

  if (!text) throw new Error("No text found in PDF");

  // 2. Split into chunks
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize:    800,
    chunkOverlap: 100,
  });
  const langDocs = await splitter.createDocuments([text]);
  console.log(`[RAG] Created ${langDocs.length} chunks`);

  if (langDocs.length === 0) throw new Error("No chunks created");

  // 3. Store in Firestore
  const chunks: Chunk[] = langDocs.map((d, i) => ({
    documentId,
    fileName,
    content:    d.pageContent,
    chunkIndex: i,
  }));

  await storeChunks(chunks);
  return chunks.length;
}

// ── Query the RAG pipeline ────────────────────────────────────────────────────
export async function queryRAG(
  question: string
): Promise<{ answer: string; sources: { fileName: string; excerpt: string }[] }> {
  console.log(`[RAG] queryRAG — "${question}"`);

  const llm = new ChatGroq({
    model:       "llama-3.3-70b-versatile",
    apiKey:      process.env.GROQ_API_KEY,
    temperature: 0.15,
    maxTokens:   1024,
  });

  // ── 1. Retrieve chunks from Firestore ─────────────────────────────────────
  let allChunks: Chunk[] = [];
  try {
    const db   = getAdminDb();
    const snap = await db
      .collection("chunks")
      .limit(300)   // safety cap — well within Vercel timeout
      .get();

    allChunks = snap.docs.map((d) => d.data() as Chunk);
    console.log(`[RAG] Fetched ${allChunks.length} chunks from Firestore`);
  } catch (err) {
    console.error("[RAG] Firestore fetch error:", (err as Error).message);
  }

  // ── 2. TF-IDF ranking ────────────────────────────────────────────────────
  const ranked = allChunks
    .map((c) => ({ chunk: c, score: scoreChunk(question, c.content) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  console.log(`[RAG] Top-5 scored chunks: ${ranked.map(r => r.score.toFixed(2)).join(", ")}`);

  // ── 3. Answer with context ────────────────────────────────────────────────
  if (ranked.length > 0) {
    const context = ranked
      .map((r, i) => `[Source ${i + 1}] ${r.chunk.content}`)
      .join("\n\n---\n\n");

    const response = await llm.invoke([
      new SystemMessage(`You are MediMind, an intelligent AI medical assistant. Answer questions clearly and accurately based on the provided context from medical documents.

Guidelines:
- Base your answer on the provided context
- Be precise, professional, and concise
- If the answer isn't fully in the context, say so clearly then give a brief general answer
- Use simple, patient-friendly language
- Use bullet points for clarity

Context from medical documents:
${context}`),
      new HumanMessage(question),
    ]);

    const sources = ranked.map((r) => ({
      fileName: r.chunk.fileName,
      excerpt:  r.chunk.content.substring(0, 200) + "…",
    }));
    const uniqueSources = sources.filter(
      (s, i, arr) => arr.findIndex((x) => x.fileName === s.fileName) === i
    );

    return { answer: response.content as string, sources: uniqueSources };
  }

  // ── 4. Fallback — LLM answers from general knowledge ─────────────────────
  const noDocsNote = allChunks.length === 0
    ? "*(No documents indexed yet — answering from general medical knowledge. Upload PDFs in the Admin panel to enable document-specific answers.)*\n\n"
    : "*(No closely matching content found in uploaded documents — answering from general medical knowledge.)*\n\n";

  console.log("[RAG] No relevant chunks — using Groq general-knowledge fallback");

  const fallback = await llm.invoke([
    new SystemMessage(
      "You are MediMind, an AI medical assistant. Answer the user's medical question using your general knowledge. Be accurate, clear, and helpful. Use simple patient-friendly language. Always remind the user to consult a healthcare professional for personal medical advice."
    ),
    new HumanMessage(question),
  ]);

  return { answer: noDocsNote + (fallback.content as string), sources: [] };
}

// ── Legacy exports (kept for backward compat with debug/reindex routes) ────────
export const COLLECTION_NAME = "chunks";

export async function checkChromaHealth(): Promise<boolean> {
  // ChromaDB removed — Firestore is always available if Firebase Admin is configured
  return true;
}

export async function getCollectionStats(): Promise<{ count: number; collections: string[] }> {
  try {
    const count = await getChunkCount();
    return { count, collections: ["chunks (Firestore)"] };
  } catch {
    return { count: 0, collections: [] };
  }
}

/** @deprecated Use deleteChunks() instead */
export async function deleteDocumentFromChroma(documentId: string): Promise<void> {
  return deleteChunks(documentId);
}
