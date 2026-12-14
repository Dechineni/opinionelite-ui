// OE-SEC-01: request-scoped helpers for verified internal authentication.
import { validateInternalSession } from "@/lib/auth/internal-session";

export function cookieValue(req: Request, name: string): string | null {
  const header = req.headers.get("cookie") || "";
  for (const fragment of header.split(";")) {
    const at = fragment.indexOf("=");
    if (at < 0 || fragment.slice(0, at).trim() !== name) continue;
    const value = fragment.slice(at + 1).trim();
    try { return decodeURIComponent(value); } catch { return null; }
  }
  return null;
}

export async function authenticatedUser(req: Request) {
  return validateInternalSession(cookieValue(req, "OE_AUTH"));
}

/** Cookie-authenticated mutations must originate from this application. */
export function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false; // fail closed for cookie-based writes
  try {
    return new URL(origin).origin === new URL(req.url).origin;
  } catch {
    return false;
  }
}
