import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { Timestamp } from "firebase-admin/firestore";

/* Per-user fixed-window rate limiter, backed by Firestore so it holds across
   serverless instances (an in-memory Map would only limit per-instance and
   wouldn't protect the shared quota). */

const WINDOW_MS = 60_000;
// Gemini free tier is ~5 req/min PROJECT-WIDE, so cap a single user below that
// to leave headroom for concurrent users; the 429-retry wrapper is the backstop.
const DEFAULT_LIMIT = 3;

export async function checkRateLimit(
  uid: string,
  limit = DEFAULT_LIMIT,
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  const ref = adminDb().collection("rateLimits").doc(uid);
  const now = Date.now();
  return adminDb().runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data();
    const windowStart: number = data?.windowStart?.toMillis?.() ?? 0;
    let start = windowStart;
    let count: number = data?.count ?? 0;
    if (now - windowStart >= WINDOW_MS) {
      start = now;
      count = 0;
    }
    if (count >= limit) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((start + WINDOW_MS - now) / 1000),
      );
      return { allowed: false, retryAfterSec };
    }
    tx.set(
      ref,
      { windowStart: Timestamp.fromMillis(start), count: count + 1 },
      { merge: true },
    );
    return { allowed: true, retryAfterSec: 0 };
  });
}
