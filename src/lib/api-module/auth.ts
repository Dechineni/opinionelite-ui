// OE-SEC-01: verified analyst sessions, with independently scoped sync secret.
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser } from "@/lib/auth/request";
import { sha256Hex } from "@/lib/vendor-api/keys";

function sameHash(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export async function isLoggedIn(req: Request): Promise<boolean> {
  return (await authenticatedUser(req)) !== null;
}

/** Only use for GET /connections?jobs=1 and POST /sync. */
export async function hasSyncSecret(req: Request): Promise<boolean> {
  const got = (req.headers.get("x-sync-secret") || "").trim();
  if (got.length < 16) return false;
  const hashed = await sha256Hex(got);
  const expected = String(process.env.API_SYNC_SECRET || "").trim();
  if (expected.length >= 16 && sameHash(hashed, await sha256Hex(expected))) return true;
  try {
    const row = await getPrisma().apiSetting.findUnique({ where: { key: "sync_secret_hash" } });
    const stored = row ? String(JSON.parse(row.valueJson) || "").trim().toLowerCase() : "";
    return /^[a-f0-9]{64}$/.test(stored) && sameHash(hashed, stored);
  } catch {
    return false;
  }
}

/** General API Module endpoints accept verified analysts, never the sync secret. */
export async function canUseApiModule(req: Request): Promise<boolean> {
  return isLoggedIn(req);
}
