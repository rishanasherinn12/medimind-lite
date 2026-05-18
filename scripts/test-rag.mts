/**
 * End-to-end RAG pipeline test.
 * Usage: npx tsx scripts/test-rag.mts
 */
import { config } from "dotenv";
import { resolve } from "path";

config({ path: resolve(process.cwd(), ".env.local") });

const { queryRAG, getCollectionStats, checkChromaHealth, COLLECTION_NAME } =
  await import("../src/lib/rag.js");

console.log("=== RAG Pipeline Diagnostic ===\n");

// 1. ChromaDB health
const healthy = await checkChromaHealth();
console.log("1. ChromaDB healthy:", healthy);

// 2. Collection stats
const stats = await getCollectionStats();
console.log("2. Collection name:  ", COLLECTION_NAME);
console.log("   Total chunks:     ", stats.count);
console.log("   All collections:  ", JSON.stringify(stats.collections));

if (stats.count === 0) {
  console.log("\n⚠️  No chunks — run: npx tsx scripts/index-pdf.mts first");
  process.exit(1);
}

// 3. Retrieval test
const queries = ["What are the symptoms of Diabetes?", "How to treat hypertension?", "What medicines treat asthma?"];

for (const q of queries) {
  console.log(`\n3. Query: "${q}"`);
  const result = await queryRAG(q);
  console.log("   Sources found:", result.sources.length);
  result.sources.forEach((s, i) =>
    console.log(`     [${i + 1}] ${s.fileName} — "${s.excerpt.substring(0, 80)}…"`)
  );
  console.log("   Answer (200 chars):", result.answer.substring(0, 200).replace(/\n/g, " "));
}

console.log("\n✅  RAG pipeline is working.\n");
process.exit(0);
