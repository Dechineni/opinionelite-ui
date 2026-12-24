// FILE: src/lib/respondent-security.ts
// IP hashing and entry checks shared by survey entry and the Vendor API.
//
//  - We never store a respondent's IP on regular projects, only its hash:
//    ipHash = SHA-256 (lower-case hex) of the IP as text (IPv4 dotted, IPv6 as
//    sent, lower case; "::ffff:1.2.3.4" counts as "1.2.3.4"). Vendors hash
//    their own respondents' IPs the same way to match our lists.
//  - Checks on a new survey attempt (only where the project asks for them):
//      BLOCKED_IP      IP is on the system block list
//      DUPLICATE_IP    project has "Unique IP": the IP already entered it
//                      (uniqueIpDepth = entries allowed per IP, default 1)
//      SECURITY_GROUP  project is in a Project Group: this respondent (same
//                      supplier + ID) or this IP already entered another
//                      project of the group
//      SENTRY_FAILED_IP someone on this IP already failed Sentry / Verisoul on
//                      this project (Sentry projects only: stops retries under a new ID)
//  - System block list: an IP with 2+ quality terminations in 30 days is
//    blocked for 30 days.

const enc = new TextEncoder();

export function normalizeIp(raw: string | null | undefined): string | null {
  let ip = String(raw || "").split(",")[0].trim().toLowerCase();
  if (!ip) return null;
  if (ip.startsWith("::ffff:") && /^\d+\.\d+\.\d+\.\d+$/.test(ip.slice(7))) ip = ip.slice(7);
  if (!/^[0-9a-f:.]+$/.test(ip) || ip.length > 45) return null;
  return ip;
}

export async function ipHash(raw: string | null | undefined): Promise<string | null> {
  const ip = normalizeIp(raw);
  if (!ip) return null;
  const d = await globalThis.crypto.subtle.digest("SHA-256", enc.encode(ip));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** The respondent's IP as Cloudflare sees it. */
export function requestIp(req: Request): string | null {
  return req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for") || null;
}

export type SecurityBlock = "BLOCKED_IP" | "DUPLICATE_IP" | "SECURITY_GROUP" | "SENTRY_FAILED_IP";

type RawDb = { $queryRaw: <T = unknown>(q: TemplateStringsArray, ...v: unknown[]) => Promise<T> };

/**
 * One query, three checks. Returns why this new attempt is blocked, or null.
 * Entries of the same respondent (supplier + ID) on this project never count.
 */
export async function checkEntrySecurity(
  db: RawDb,
  a: {
    projectId: string;
    supplierCode: string;
    externalId: string;
    ipHash: string | null;
    uniqueIp: boolean;
    uniqueIpDepth?: number | null;
    groupId: string | null;
    /** project has Sentry switched on: an IP that failed Sentry/Verisoul here can't re-enter */
    sentry?: boolean;
  }
): Promise<SecurityBlock | null> {
  const depth = Math.max(1, Number(a.uniqueIpDepth) || 1);
  const h = a.ipHash;
  if (!h && !a.groupId) return null;
  const rows = await db.$queryRaw<Array<{ blocked: boolean; dup: boolean; grp: boolean; sentry: boolean }>>`
    SELECT
      (${h}::text IS NOT NULL AND EXISTS (
        SELECT 1 FROM "BlockedIp" b WHERE b."ipHash" = ${h} AND b."blockedUntil" > now()
      )) AS blocked,
      (${a.uniqueIp} AND ${h}::text IS NOT NULL AND (
        SELECT count(*) FROM "SupplierEntry" e
        WHERE e."projectId" = ${a.projectId} AND e."ipHash" = ${h}
          AND NOT (e."supplierCode" = ${a.supplierCode} AND e."externalId" = ${a.externalId})
      ) >= ${depth}) AS dup,
      (${a.groupId}::text IS NOT NULL AND EXISTS (
        SELECT 1 FROM "SupplierEntry" e JOIN "Project" p ON p.id = e."projectId"
        WHERE p."groupId" = ${a.groupId} AND p.id <> ${a.projectId}
          AND ((e."supplierCode" = ${a.supplierCode} AND e."externalId" = ${a.externalId})
               OR (${h}::text IS NOT NULL AND e."ipHash" = ${h}))
      )) AS grp,
      (${!!a.sentry} AND ${h}::text IS NOT NULL AND EXISTS (
        SELECT 1 FROM "SupplierEntry" e
        WHERE e."projectId" = ${a.projectId} AND e."ipHash" = ${h} AND e."finalSource" = 'SENTRY_FAIL'
          AND NOT (e."supplierCode" = ${a.supplierCode} AND e."externalId" = ${a.externalId})
      )) AS sentry`;
  const r = rows?.[0];
  if (!r) return null;
  if (r.blocked) return "BLOCKED_IP";
  if (r.sentry) return "SENTRY_FAILED_IP";
  if (r.dup) return "DUPLICATE_IP";
  if (r.grp) return "SECURITY_GROUP";
  return null;
}

/** After a quality termination: block the IP for 30 days once it has 2+ in 30 days. */
export async function blockIpIfRepeated(
  db: { $executeRaw: (q: TemplateStringsArray, ...v: unknown[]) => Promise<number> },
  hash: string | null | undefined
): Promise<void> {
  if (!hash) return;
  try {
    await db.$executeRaw`
      INSERT INTO "BlockedIp" ("ipHash", "reason", "blockedUntil", "createdAt", "updatedAt")
      SELECT ${hash}, 'QUALITY_REPEAT', now() + interval '30 days', now(), now()
      WHERE (SELECT count(*) FROM "SupplierEntry" e
             WHERE e."ipHash" = ${hash} AND e."finalOutcome" = 'QUALITY_TERM'
               AND e."finalOutcomeAt" > now() - interval '30 days') >= 2
      ON CONFLICT ("ipHash") DO UPDATE
        SET "blockedUntil" = now() + interval '30 days', "reason" = 'QUALITY_REPEAT', "updatedAt" = now()`;
  } catch (e) {
    console.error("[respondent-security] could not update the block list:", e);
  }
}
