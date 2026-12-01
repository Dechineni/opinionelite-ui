// FILE: src/lib/api-module/auth.ts
//
// API module endpoints are not covered by middleware.ts (it only guards
// pages), so each endpoint checks access itself:
//   - a logged-in user (OE_AUTH cookie), or
//   - the scheduled sync job, which sends header  x-sync-secret: <key>
//     The key matches either the API_SYNC_SECRET env variable, or its SHA-256
//     stored in ApiSetting "sync_secret_hash" (so no Cloudflare change is needed).

import { getPrisma } from "@/lib/prisma";
import { sha256Hex } from "@/lib/vendor-api/keys";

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

export async function hasSyncSecret(req: Request): Promise<boolean> {
  const got = (req.headers.get("x-sync-secret") || "").trim();
  if (got.length < 16) return false;

  const expected = String(process.env.API_SYNC_SECRET || "").trim();
  if (expected && got === expected) return true;

  try {
    const row = await getPrisma().apiSetting.findUnique({ where: { key: "sync_secret_hash" } });
    const stored = row ? String(JSON.parse(row.valueJson) || "").trim().toLowerCase() : "";
    if (!stored) return false;
    return (await sha256Hex(got)) === stored;
  } catch {
    return false;
  }
}

export async function canUseApiModule(req: Request): Promise<boolean> {
  return isLoggedIn(req) || (await hasSyncSecret(req));
}
