/**
 * Pre-index a PDF file into ChromaDB.
 * Usage:  npx tsx scripts/index-pdf.mts [path-to-pdf]
 * Default path: docs/medi_mind_knowledge_base.pdf
 */
import { readFileSync, existsSync } from "fs";
import { resolve } from "path";
import { config } from "dotenv";

// Load .env.local
config({ path: resolve(process.cwd(), ".env.local") });

const filePath = process.argv[2] ?? resolve(process.cwd(), "docs/medi_mind_knowledge_base.pdf");

if (!existsSync(filePath)) {
  console.error(`File not found: ${filePath}`);
  process.exit(1);
}

console.log(`\nIndexing: ${filePath}`);
console.log(`ChromaDB: ${process.env.CHROMA_URL ?? "http://localhost:8000"}\n`);

const buffer     = readFileSync(filePath);
const documentId = "preset-" + Date.now();
const fileName   = filePath.split(/[\\/]/).pop()!;

// Dynamically import to let dotenv load first
const { indexDocument, getCollectionStats, COLLECTION_NAME } = await import("../src/lib/rag.js");

try {
  const chunkCount = await indexDocument(buffer, documentId, fileName);
  console.log(`\n✅  Indexed ${chunkCount} chunks`);

  const stats = await getCollectionStats();
  console.log(`\nCollection:   "${COLLECTION_NAME}"`);
  console.log(`Total chunks: ${stats.count}`);
  console.log(`Collections:  ${JSON.stringify(stats.collections)}`);
  process.exit(0);
} catch (err) {
  console.error("\n❌  Indexing failed:", (err as Error).message);
  process.exit(1);
}
