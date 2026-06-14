import "server-only";
import { cookies } from "next/headers";
import { adminAuth } from "@/lib/firebase/admin";
import { SESSION_COOKIE } from "./cookie";

/* Server-side session verification. The session cookie is the security
   boundary — middleware only does a coarse redirect. uid is always derived
   here from the verified cookie, never trusted from the client. */

export { SESSION_COOKIE };

export interface SessionUser {
  uid: string;
  email?: string;
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const cookie = store.get(SESSION_COOKIE)?.value;
  if (!cookie) return null;
  try {
    const decoded = await adminAuth().verifySessionCookie(cookie, true);
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}
