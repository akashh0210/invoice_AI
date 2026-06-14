import "server-only";
import { generateObject } from "ai";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createOpenAI } from "@ai-sdk/openai";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { aiInvoiceSchema, type AiInvoice } from "@/lib/invoice/schema";
import { buildSystemPrompt, type PromptContext } from "./prompt";

/* ============================================================
   extractInvoice.ts — the ONLY place the LLM is called.
   Provider is auto-selected from whichever API key is in .env.
   Isolated so a future AI SDK v6 migration is a one-file change.
   ============================================================ */

function getModel() {
  const override = process.env.INVOICE_MODEL?.trim();
  // Priority: prefer Gemini when present (free tier) so paid keys aren't billed.
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    const google = createGoogleGenerativeAI({
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    });
    return google(override || "gemini-2.5-flash");
  }
  if (process.env.ANTHROPIC_API_KEY) {
    const anthropic = createAnthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    return anthropic(override || "claude-haiku-4-5-20251001");
  }
  if (process.env.OPENAI_API_KEY) {
    const openai = createOpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return openai(override || "gpt-4o-mini");
  }
  throw new Error(
    "No AI provider key set. Add GOOGLE_GENERATIVE_AI_API_KEY, ANTHROPIC_API_KEY or OPENAI_API_KEY to .env.",
  );
}

/* Free-tier Gemini rate-limits (~5 req/min) and occasionally 503s. AI SDK's
   built-in retries are short and Gemini sends no Retry-After header — it puts the
   wait in a RetryInfo body field ("retryDelay": "49s"). So we own retries here:
   retry on 429 + 503, and honor the body-provided delay. */
function isRetryable(err: unknown): boolean {
  const e = err as { statusCode?: number; status?: number; message?: string };
  const code = e?.statusCode ?? e?.status;
  if (code === 429 || code === 503) return true;
  const m = (e?.message || "").toLowerCase();
  return (
    m.includes("429") ||
    m.includes("rate limit") ||
    m.includes("resource_exhausted") ||
    m.includes("too many requests") ||
    m.includes("503") ||
    m.includes("unavailable") ||
    m.includes("overloaded")
  );
}

function retryDelayMs(err: unknown, fallback: number): number {
  const e = err as {
    responseHeaders?: Record<string, string>;
    responseBody?: string;
    message?: string;
  };
  // 1. Standard Retry-After header (other providers send it; Gemini doesn't).
  const header = e?.responseHeaders?.["retry-after"];
  if (header && !Number.isNaN(Number(header))) return Number(header) * 1000;
  // 2. Google RetryInfo: `"retryDelay": "49s"` in the body, or "retry in 49.2s".
  const blob = `${e?.responseBody ?? ""} ${e?.message ?? ""}`;
  const match =
    blob.match(/retryDelay"?\s*:?\s*"?(\d+(?:\.\d+)?)s/i) ||
    blob.match(/retry in (\d+(?:\.\d+)?)\s*s/i);
  if (match && !Number.isNaN(Number(match[1]))) {
    // cushion + cap so a single call can't stall the request indefinitely.
    return Math.min(Math.ceil(Number(match[1]) * 1000) + 1000, 65_000);
  }
  return fallback;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function extractInvoice(
  text: string,
  ctx: PromptContext,
): Promise<AiInvoice> {
  const model = getModel();
  const maxAttempts = 5;
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const { object } = await generateObject({
        model,
        schema: aiInvoiceSchema,
        system: buildSystemPrompt(ctx),
        prompt: text,
        temperature: 0,
        maxRetries: 0, // our loop owns retries (free-tier RPM needs longer backoff)
      });
      return object;
    } catch (err) {
      lastErr = err;
      if (!isRetryable(err) || attempt === maxAttempts - 1) throw err;
      // Honor Gemini's RetryInfo body delay; else 2s → 4s → 8s → 16s.
      await sleep(retryDelayMs(err, 2000 * 2 ** attempt));
    }
  }
  throw lastErr;
}
