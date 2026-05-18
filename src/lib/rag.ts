/**
 * RAG pipeline — Vercel-compatible, timeout-safe implementation
 *
 * Storage  : Firestore `chunks` collection (no ChromaDB server required)
 * Retrieval: In-process TF-IDF ranking (zero network cost)
 * Generation: Groq LLaMA 3.3 70B via LangChain, with AbortSignal propagation
 *
 * Timeout safety
 * ──────────────
 *  • queryRAG accepts an AbortSignal from the caller (chat route).
 *  • The signal is forwarded into LangChain's RunnableConfig so Groq's
 *    underlying fetch() is cancelled the moment the caller aborts.
 *  • Firestore fetch is raced against an independent 8 s deadline so
 *    a cold Firestore connection never hangs the whole pipeline.
 *  • maxTokens is capped at 512 — enough for a clear answer, fast to generate.
 *
 * Chunk document ID format : `{documentId}_{chunkIndex}`
 * Firestore collection      : `chunks`
 */

import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { ChatGroq }                        from "@langchain/groq";
import { HumanMessage, SystemMessage }     from "@langchain/core/messages";
import { getAdminDb }                      from "./firebase-admin";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Chunk {
  documentId: string;
  fileName:   string;
  content:    string;
  chunkIndex: number;
}

type RagResult = {
  answer:  string;
  sources: { fileName: string; excerpt: string }[];
};

// ── Constants ─────────────────────────────────────────────────────────────────
/**
 * How many chunks to pull from Firestore per request.
 * Lower = faster cold start. 50 gives good recall for typical PDFs (≤ 400 pages).
 * Increase only if retrieval quality suffers on very large document sets.
 */
const FIRESTORE_FETCH_LIMIT = 50;

/**
 * Maximum time (ms) we wait for Firestore before giving up and falling back
 * to general Groq knowledge. Keeps the pipeline predictable on cold starts.
 */
const FIRESTORE_TIMEOUT_MS = 8_000;

/** Maximum Groq output tokens. 512 is enough for a clear answer; fewer = faster. */
const MAX_TOKENS = 512;

// ── TF-IDF similarity ─────────────────────────────────────────────────────────
function scoreChunk(query: string, content: string): number {
  const stop = new Set([
    "the","a","an","is","in","of","to","and","or","for",
    "with","on","at","by","from","be","are","was","were",
    "that","this","it","its","i","you","we","they","he","she",
  ]);

  const tokenise = (s: string) =>
    s.toLowerCase()
     .replace(/[^a-z0-9\s]/g, " ")
     .split(/\s+/)
     .filter((w) => w.length > 2 && !stop.has(w));

  const qTerms = tokenise(query);
  const cWords = tokenise(content);
  const cTotal = cWords.length || 1;

  const tf: Record<string, number> = {};
  for (const w of cWords) tf[w] = (tf[w] ?? 0) + 1;

  let score = 0;
  for (const t of qTerms) {
    if (tf[t]) score += (tf[t] / cTotal) * 10;
  }

  // Bonus for exact phrase presence
  if (content.toLowerCase().includes(query.toLowerCase())) score += 3;

  return score;
}

// ── Firestore helpers ─────────────────────────────────────────────────────────

export async function storeChunks(chunks: Chunk[]): Promise<void> {
  const db    = getAdminDb();
  const batch = db.batch();

  for (const chunk of chunks) {
    const ref = db.collection("chunks").doc(`${chunk.documentId}_${chunk.chunkIndex}`);
    batch.set(ref, chunk);
  }

  await batch.commit();
  console.log(`[RAG] storeChunks — saved ${chunks.length} chunks`);
}

export async function deleteChunks(documentId: string): Promise<void> {
  const db   = getAdminDb();
  const snap = await db
    .collection("chunks")
    .where("documentId", "==", documentId)
    .get();

  const batch = db.batch();
  snap.docs.forEach((d) => batch.delete(d.ref));
  await batch.commit();
  console.log(`[RAG] deleteChunks — removed ${snap.size} chunks for ${documentId}`);
}

export async function getChunkCount(): Promise<number> {
  const db   = getAdminDb();
  const snap = await db.collection("chunks").count().get();
  return snap.data().count;
}

// ── PDF indexing ──────────────────────────────────────────────────────────────

export async function indexDocument(
  pdfBuffer: Buffer,
  documentId: string,
  fileName:   string,
): Promise<number> {
  console.log(`[RAG] indexDocument — "${fileName}" (${pdfBuffer.length} B)`);

  // Dynamic import — avoids Vercel build tracer executing pdf-parse's test fixture
  const { default: pdfParse } = await import("pdf-parse");
  const parsed = await pdfParse(pdfBuffer);
  const text   = parsed.text.trim();
  console.log(`[RAG] indexDocument — extracted ${text.length} chars`);

  if (!text) throw new Error("No text found in PDF");

  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize:    800,
    chunkOverlap: 100,
  });
  const langDocs = await splitter.createDocuments([text]);
  console.log(`[RAG] indexDocument — ${langDocs.length} chunks`);

  if (langDocs.length === 0) throw new Error("No chunks created");

  const chunks: Chunk[] = langDocs.map((d, i) => ({
    documentId,
    fileName,
    content:    d.pageContent,
    chunkIndex: i,
  }));

  await storeChunks(chunks);
  return chunks.length;
}

// ── Core RAG pipeline ─────────────────────────────────────────────────────────

/**
 * Query the RAG pipeline.
 *
 * @param question  User's question string
 * @param signal    AbortSignal from the calling route (propagated into Groq fetch)
 */
export async function queryRAG(
  question: string,
  signal?: AbortSignal,
): Promise<RagResult> {
  const t0      = Date.now();
  const lap     = (label: string) =>
    console.log(`[RAG] ${label} — ${Date.now() - t0}ms`);

  console.log(`[RAG] queryRAG ▶ "${question.substring(0, 80)}"`);

  // ── LLM (shared between context and fallback paths) ───────────────────────
  const llm = new ChatGroq({
    model:       "llama-3.3-70b-versatile",
    apiKey:      process.env.GROQ_API_KEY,
    temperature: 0.15,
    maxTokens:   MAX_TOKENS,
  });

  // ── Step 1: Fetch chunks from Firestore (with independent timeout) ─────────
  let allChunks: Chunk[] = [];
  try {
    const firestorePromise = (async () => {
      const db   = getAdminDb();
      const snap = await db
        .collection("chunks")
        .limit(FIRESTORE_FETCH_LIMIT)
        .get();
      return snap.docs.map((d) => d.data() as Chunk);
    })();

    // Race against a hard deadline so a slow cold-start doesn't kill the budget
    const timeoutPromise = new Promise<Chunk[]>((_, reject) =>
      setTimeout(
        () => reject(new Error(`Firestore timeout after ${FIRESTORE_TIMEOUT_MS}ms`)),
        FIRESTORE_TIMEOUT_MS,
      )
    );

    allChunks = await Promise.race([firestorePromise, timeoutPromise]);
    lap(`Step 1 — Firestore fetched ${allChunks.length} chunks`);
  } catch (err) {
    // Non-fatal: fall through to general-knowledge fallback
    console.warn(`[RAG] Firestore error/timeout — ${(err as Error).message}`);
    lap("Step 1 — Firestore FAILED (falling back)");
  }

  // Abort early if the calling route already cancelled us
  if (signal?.aborted) throw new DOMException("Aborted before TF-IDF", "AbortError");

  // ── Step 2: TF-IDF ranking ────────────────────────────────────────────────
  const ranked = allChunks
    .map((c) => ({ chunk: c, score: scoreChunk(question, c.content) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  lap(`Step 2 — TF-IDF ranked, top score: ${ranked[0]?.score.toFixed(2) ?? "n/a"}`);

  // Abort check before the expensive Groq call
  if (signal?.aborted) throw new DOMException("Aborted before Groq", "AbortError");

  // ── Step 3a: Answer with retrieved context ────────────────────────────────
  if (ranked.length > 0) {
    const context = ranked
      .map((r, i) => `[Source ${i + 1}]\n${r.chunk.content}`)
      .join("\n\n---\n\n");

    console.log(`[RAG] Step 3 — invoking Groq with ${ranked.length} source chunks`);

    const response = await llm.invoke(
      [
        new SystemMessage(
          `You are MediMind, an intelligent AI medical assistant. Answer questions clearly and accurately based on the provided context from medical documents.

Guidelines:
- Base your answer primarily on the provided context
- Be precise, professional, and concise
- If the context doesn't fully cover the question, say so briefly then give a short general answer
- Use simple, patient-friendly language
- Use bullet points for lists
- Keep answers under 300 words

Context:
${context}`
        ),
        new HumanMessage(question),
      ],
      // Forward the AbortSignal so Groq's fetch() is cancelled if the route times out
      { signal },
    );

    lap("Step 3 — Groq responded (context path)");

    const uniqueSources = ranked
      .map((r) => ({
        fileName: r.chunk.fileName,
        excerpt:  r.chunk.content.substring(0, 200) + "…",
      }))
      .filter((s, i, arr) => arr.findIndex((x) => x.fileName === s.fileName) === i);

    return { answer: response.content as string, sources: uniqueSources };
  }

  // ── Step 3b: General-knowledge fallback (no matching chunks) ─────────────
  const note =
    allChunks.length === 0
      ? "*(No documents indexed yet — answering from general medical knowledge. Upload PDFs in the Admin panel for document-grounded answers.)*\n\n"
      : "*(No closely matching content found in uploaded documents — answering from general medical knowledge.)*\n\n";

  console.log("[RAG] Step 3 — no matching chunks, invoking Groq general-knowledge fallback");

  const fallback = await llm.invoke(
    [
      new SystemMessage(
        "You are MediMind, an AI medical assistant. Answer the user's medical question clearly using your general knowledge. Be concise (under 250 words), patient-friendly, and accurate. Always remind the user to consult a qualified healthcare professional for personal medical advice."
      ),
      new HumanMessage(question),
    ],
    { signal },
  );

  lap("Step 3 — Groq responded (fallback path)");

  return { answer: note + (fallback.content as string), sources: [] };
}

// ── Legacy exports (backward compat with debug / reindex routes) ──────────────
export const COLLECTION_NAME = "chunks";

export async function checkChromaHealth(): Promise<boolean> {
  return true; // ChromaDB removed; Firestore is always the backend
}

export async function getCollectionStats(): Promise<{ count: number; collections: string[] }> {
  try {
    const count = await getChunkCount();
    return { count, collections: ["chunks (Firestore)"] };
  } catch {
    return { count: 0, collections: [] };
  }
}

/** @deprecated Use deleteChunks() */
export async function deleteDocumentFromChroma(documentId: string): Promise<void> {
  return deleteChunks(documentId);
}
