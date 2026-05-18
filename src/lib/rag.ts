/**
 * RAG pipeline — indexing + retrieval + generation
 *
 * Diagnostic logging is prefixed with [RAG] so you can grep it in the terminal.
 * ChromaDB errors are non-fatal for indexing; if retrieval fails the LLM answers
 * from its own medical knowledge so the chat never shows a dead-end message.
 */

import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { HuggingFaceTransformersEmbeddings } from "@langchain/community/embeddings/huggingface_transformers";
import { Chroma } from "@langchain/community/vectorstores/chroma";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { Document } from "@langchain/core/documents";
import { ChromaClient, DefaultEmbeddingFunction } from "chromadb";
import pdfParse from "pdf-parse";

// ── Config ────────────────────────────────────────────────────────────────────
export const COLLECTION_NAME = "medimind_documents";
const CHROMA_URL = process.env.CHROMA_URL || "http://localhost:8000";

// ── Singleton embeddings ──────────────────────────────────────────────────────
let embeddingsInstance: HuggingFaceTransformersEmbeddings | null = null;

function getEmbeddings(): HuggingFaceTransformersEmbeddings {
  if (!embeddingsInstance) {
    console.log("[RAG] Initialising HuggingFace embeddings (Xenova/all-MiniLM-L6-v2)…");
    embeddingsInstance = new HuggingFaceTransformersEmbeddings({
      model: "Xenova/all-MiniLM-L6-v2",
    });
  }
  return embeddingsInstance;
}

// ── ChromaDB health check ─────────────────────────────────────────────────────
export async function checkChromaHealth(): Promise<boolean> {
  try {
    const client = new ChromaClient({ path: CHROMA_URL });
    await client.heartbeat();
    return true;
  } catch {
    return false;
  }
}

// ── Diagnostic: count chunks in collection ────────────────────────────────────
export async function getCollectionStats(): Promise<{ count: number; collections: string[] }> {
  try {
    const client  = new ChromaClient({ path: CHROMA_URL });
    // listCollections() returns string[] in chromadb v1.10.x
    const allCols: string[] = await client.listCollections();
    console.log("[RAG] All ChromaDB collections:", JSON.stringify(allCols));

    let count = 0;
    try {
      const ef  = new DefaultEmbeddingFunction();
      const col = await client.getCollection({ name: COLLECTION_NAME, embeddingFunction: ef });
      count     = await col.count();
      console.log(`[RAG] Collection "${COLLECTION_NAME}" has ${count} chunks`);
    } catch {
      console.log(`[RAG] Collection "${COLLECTION_NAME}" does not exist yet`);
    }

    return { count, collections: allCols };
  } catch (e) {
    console.error("[RAG] ChromaDB not reachable:", (e as Error).message);
    return { count: 0, collections: [] };
  }
}

// ── Index a PDF buffer ────────────────────────────────────────────────────────
export async function indexDocument(
  pdfBuffer: Buffer,
  documentId: string,
  fileName: string
): Promise<number> {
  console.log(`[RAG] indexDocument called — file: "${fileName}", id: ${documentId}, bufferSize: ${pdfBuffer.length} bytes`);

  // 1. Parse PDF text
  const parsed = await pdfParse(pdfBuffer);
  const text = parsed.text.trim();
  console.log(`[RAG] Extracted ${text.length} chars of text from PDF`);

  if (!text) throw new Error("No text found in PDF");

  // 2. Split into chunks
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize:    800,
    chunkOverlap: 100,
  });

  const docs: Document[] = await splitter.createDocuments(
    [text],
    [{ documentId, fileName, source: fileName }]
  );
  console.log(`[RAG] Created ${docs.length} chunks for "${fileName}"`);

  if (docs.length === 0) throw new Error("No chunks created from PDF text");

  // 3. Store in ChromaDB
  console.log(`[RAG] Storing chunks into ChromaDB collection "${COLLECTION_NAME}" at ${CHROMA_URL}…`);
  await Chroma.fromDocuments(docs, getEmbeddings(), {
    collectionName: COLLECTION_NAME,
    url:            CHROMA_URL,
  });

  // 4. Verify
  const stats = await getCollectionStats();
  console.log(`[RAG] After indexing — total chunks in collection: ${stats.count}`);

  return docs.length;
}

// ── Query the RAG pipeline ────────────────────────────────────────────────────
export async function queryRAG(
  question: string
): Promise<{ answer: string; sources: { fileName: string; excerpt: string }[] }> {
  console.log(`[RAG] queryRAG called — question: "${question}"`);

  const llm = new ChatGroq({
    model:       "llama-3.3-70b-versatile",
    apiKey:      process.env.GROQ_API_KEY,
    temperature: 0.15,
    maxTokens:   1024,
  });

  // ── 1. Try ChromaDB retrieval ─────────────────────────────────────────────
  let relevantDocs: Document[] = [];
  let chromaAvailable = false;

  try {
    const healthy = await checkChromaHealth();
    if (!healthy) throw new Error("ChromaDB not reachable");
    chromaAvailable = true;

    // Check collection exists and has documents before similarity search
    const stats = await getCollectionStats();
    console.log(`[RAG] Pre-query stats — chunks: ${stats.count}, collections: ${JSON.stringify(stats.collections)}`);

    if (stats.count > 0) {
      const vectorStore = new Chroma(getEmbeddings(), {
        collectionName: COLLECTION_NAME,
        url:            CHROMA_URL,
      });

      relevantDocs = await vectorStore.similaritySearch(question, 5);
      console.log(`[RAG] similaritySearch returned ${relevantDocs.length} docs for "${question}"`);
      relevantDocs.forEach((d, i) =>
        console.log(`  [${i + 1}] file=${d.metadata.fileName} excerpt="${d.pageContent.substring(0, 80)}…"`)
      );
    } else {
      console.log("[RAG] Collection is empty — skipping vector search, using LLM fallback");
    }
  } catch (err) {
    console.error("[RAG] Vector retrieval error:", (err as Error).message);
  }

  // ── 2. Answer with context if we have chunks ──────────────────────────────
  if (relevantDocs.length > 0) {
    const context = relevantDocs
      .map((doc, i) => `[Source ${i + 1}] ${doc.pageContent}`)
      .join("\n\n---\n\n");

    const response = await llm.invoke([
      new SystemMessage(`You are MediMind, an intelligent AI medical assistant. Answer questions accurately and clearly based ONLY on the provided context from medical documents.

Guidelines:
- Answer based strictly on the provided context
- Be precise, professional, and concise
- If the answer is not in the context, say: "This specific information is not in the uploaded documents, but based on general medical knowledge: ..." and provide a brief answer
- Use simple, patient-friendly language
- Structure longer answers with bullet points

Context from medical documents:
${context}`),
      new HumanMessage(question),
    ]);

    const sources = relevantDocs.map((doc) => ({
      fileName: doc.metadata.fileName || "Medical Document",
      excerpt:  doc.pageContent.substring(0, 200) + "…",
    }));

    const uniqueSources = sources.filter(
      (s, i, arr) => arr.findIndex((x) => x.fileName === s.fileName) === i
    );

    return { answer: response.content as string, sources: uniqueSources };
  }

  // ── 3. Fallback: LLM answers from general medical knowledge ──────────────
  // This runs when: (a) ChromaDB is down, (b) collection is empty, or
  // (c) no relevant chunks found. Never show a dead-end error to the user.
  console.log("[RAG] No context available — using Groq direct answer (general medical knowledge)");

  const fallbackNote = chromaAvailable
    ? "*(Answer based on general medical knowledge — upload more documents to get document-specific answers.)*\n\n"
    : "*(ChromaDB is offline — answering from general knowledge. Start ChromaDB to enable document search.)*\n\n";

  const fallbackResponse = await llm.invoke([
    new SystemMessage(`You are MediMind, an AI medical assistant. Answer the user's medical question using your general medical knowledge. Be accurate, clear, and helpful. Use simple patient-friendly language. Structure answers with bullet points when appropriate. Always remind the user to consult a healthcare professional for personal medical advice.`),
    new HumanMessage(question),
  ]);

  return {
    answer:  fallbackNote + (fallbackResponse.content as string),
    sources: [],
  };
}

// ── Delete document chunks from ChromaDB ──────────────────────────────────────
export async function deleteDocumentFromChroma(documentId: string): Promise<void> {
  try {
    const client = new ChromaClient({ path: CHROMA_URL });
    const ef     = new DefaultEmbeddingFunction();
    const col    = await client.getCollection({ name: COLLECTION_NAME, embeddingFunction: ef });
    await col.delete({ where: { documentId: { $eq: documentId } } });
    console.log(`[RAG] Deleted chunks for documentId=${documentId}`);
  } catch (e) {
    console.warn("[RAG] deleteDocumentFromChroma skipped:", (e as Error).message);
  }
}
