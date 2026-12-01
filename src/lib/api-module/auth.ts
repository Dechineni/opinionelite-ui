// FILE: src/lib/api-module/auth.ts
//
// API module endpoints are not covered by middleware.ts (it only guards
// pages), so each endpoint checks access itself:
//   - a logged-in user (OE_AUTH cookie), or
//   - the scheduled sync job, which sends header  x-sync-secret: <API_SYNC_SECRET>

function readCookie(req: Request, name: string): string {
  const header = req.headers.get("cookie") || "";
  for (const part of header.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

export function isLoggedIn(req: Request): boolean {
  return !!readCookie(req, "OE_AUTH");
}

export function hasSyncSecret(req: Request): boolean {
  const expected = String(process.env.API_SYNC_SECRET || "").trim();
  if (!expected) return false;
  return (req.headers.get("x-sync-secret") || "").trim() === expected;
}

export function canUseApiModule(req: Request): boolean {
  return isLoggedIn(req) || hasSyncSecret(req);
}
