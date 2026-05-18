/**
 * POST /api/chat
 *
 * Production-ready chat endpoint for Vercel serverless.
 *
 * Timeout strategy
 * ─────────────────
 *  • Hard Vercel limit  : 30 s  (set in vercel.json)
 *  • Pipeline timeout   : 22 s  — AbortController cancels Firestore + Groq
 *  • Groq call timeout  : 15 s  — second AbortController specifically for LLM
 *
 * On any timeout the route returns a JSON 504 immediately — never hangs.
 */
import { NextRequest, NextResponse } from "next/server";
import { queryRAG } from "@/lib/rag";

export const runtime     = "nodejs";
export const maxDuration = 30;          // matches vercel.json

/** Total pipeline budget before we give up and return a graceful error */
const PIPELINE_TIMEOUT_MS = 22_000;

export async function POST(req: NextRequest) {
  const t0 = Date.now();
  const elapsed = () => `${Date.now() - t0}ms`;

  // ── 1. Parse body ──────────────────────────────────────────────────────────
  let message = "";
  try {
    const body = await req.json();
    message = typeof body?.message === "string" ? body.message.trim() : "";
  } catch {
    console.warn(`[chat] Bad JSON body at ${elapsed()}`);
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!message) {
    return NextResponse.json({ error: "Message is required" }, { status: 400 });
  }

  console.log(`[chat] ▶ START  "${message.substring(0, 100)}"`);

  // ── 2. Pipeline abort controller ──────────────────────────────────────────
  const controller = new AbortController();
  const { signal } = controller;

  const timeoutHandle = setTimeout(() => {
    console.error(`[chat] ✖ PIPELINE TIMEOUT at ${elapsed()} — aborting`);
    controller.abort();
  }, PIPELINE_TIMEOUT_MS);

  // ── 3. Run RAG pipeline ───────────────────────────────────────────────────
  try {
    const result = await queryRAG(message, signal);
    clearTimeout(timeoutHandle);

    console.log(`[chat] ✔ DONE at ${elapsed()} — sources: ${result.sources.length}`);
    return NextResponse.json(result);

  } catch (err) {
    clearTimeout(timeoutHandle);

    const isAbort =
      signal.aborted ||
      (err instanceof Error && (err.name === "AbortError" || err.message.includes("abort")));

    if (isAbort) {
      console.error(`[chat] ✖ ABORTED at ${elapsed()}`);
      return NextResponse.json(
        {
          answer:
            "The response took too long. Please try a shorter or simpler question, or try again in a moment.",
          sources: [],
          timedOut: true,
        },
        { status: 504 }
      );
    }

    // Unexpected error
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`[chat] ✖ ERROR at ${elapsed()} —`, msg);

    return NextResponse.json(
      {
        answer:
          "Something went wrong while processing your question. Please try again.",
        sources: [],
        error: true,
      },
      { status: 500 }
    );
  }
}
