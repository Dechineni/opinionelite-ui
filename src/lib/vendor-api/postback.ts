// FILE: src/lib/vendor-api/postback.ts
// Server-to-server (S2S) postback to API vendors.
//
// A vendor gives us a URL template, e.g.
//   https://vendor.example/pb?uid=[identifier]&status=[status]&reason=[reason]&pid=[project_id]&cpi=[cpi]
// On every respondent outcome we send back to that vendor, we fill it in and
// GET it from our server, signed like our redirects: hash = HMAC-SHA256 (hex)
// of the whole URL before "&hash=", keyed with the vendor's secret.
//   [status]  COMPLETE | TERMINATE | OVER_QUOTA | QUALITY_TERM | SURVEY_CLOSE
//   [reason]  a code from GET /termination-reasons
//   [cpi]     payout for a complete, else empty
// Sent in the background (the respondent is never kept waiting), retried once
// on a network error or a 5xx, and logged in VendorEvent ("respondent.postback").

import type { PrismaClient } from "@prisma/client";
import { signUrl } from "./redirects";
import { reasonCode, statusOf } from "./reasons";

export type PostbackFields = {
  identifier: string;
  status: string; // COMPLETE | TERMINATE | OVER_QUOTA | QUALITY_TERM | SURVEY_CLOSE
  reason: string;
  projectId: string;
  cpi?: string | null;
  clientId?: string | null;
};

const TOKENS: Array<[RegExp, keyof PostbackFields]> = [
  [/\[identifier\]/gi, "identifier"],
  [/\[status\]/gi, "status"],
  [/\[reason\]/gi, "reason"],
  [/\[project_id\]/gi, "projectId"],
  [/\[cpi\]/gi, "cpi"],
  [/\[client_id\]/gi, "clientId"],
];

/** The vendor's template with every placeholder filled (URL-encoded), not yet signed. */
export function fillPostbackUrl(template: string, f: PostbackFields): string {
  let out = template.trim();
  for (const [re, key] of TOKENS) out = out.replace(re, encodeURIComponent(String(f[key] ?? "")));
  return out;
}

export function validPostbackTemplate(t: string): string | null {
  const v = (t || "").trim();
  if (!v) return null;
  try {
    const u = new URL(v.replace(/\[[a-z_]+\]/gi, "x"));
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  } catch {
    return null;
  }
  return /\[identifier\]/i.test(v) ? v : null;
}

/** Run work after the response when the platform allows it (Cloudflare waitUntil). */
export async function inBackground(work: Promise<unknown>): Promise<void> {
  const safe = work.catch((e) => console.error("[postback] background error:", e));
  try {
    const mod: any = await import("@cloudflare/next-on-pages");
    const ctx = mod?.getRequestContext?.()?.ctx;
    if (ctx?.waitUntil) {
      ctx.waitUntil(safe);
      return;
    }
  } catch {
    /* not on Cloudflare (tests, local): fall through */
  }
  await safe;
}

async function getOnce(url: string, ms: number): Promise<{ ok: boolean; status: number; retry: boolean }> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { method: "GET", redirect: "manual", signal: ac.signal, headers: { "User-Agent": "OpinionElite-Postback/1" } });
    return { ok: r.status < 400, status: r.status, retry: r.status >= 500 };
  } catch {
    return { ok: false, status: 0, retry: true };
  } finally {
    clearTimeout(t);
  }
}

/** Fill, sign, send (one retry) and log one postback. */
export async function sendPostback(
  prisma: PrismaClient,
  a: { supplierId: string; template: string; secret: string | null; fields: PostbackFields; fetchOnce?: typeof getOnce }
): Promise<{ ok: boolean; status: number; url: string }> {
  const filled = fillPostbackUrl(a.template, a.fields);
  const url = a.secret ? await signUrl(filled, a.secret) : filled;
  const send = a.fetchOnce || getOnce;
  let attempts = 1;
  let res = await send(url, 5000);
  if (!res.ok && res.retry) {
    attempts = 2;
    res = await send(url, 5000);
  }
  try {
    await prisma.vendorEvent.create({
      data: {
        supplierId: a.supplierId,
        type: "respondent.postback",
        projectCode: a.fields.projectId,
        payloadJson: JSON.stringify({ ...a.fields, url: filled, httpStatus: res.status }),
        status: res.ok ? "SENT" : "FAILED",
        attempts,
        error: res.ok ? null : res.status ? `HTTP ${res.status}` : "network error or timeout",
        sentAt: res.ok ? new Date() : null,
      },
    });
  } catch (e) {
    console.error("[postback] could not log:", e);
  }
  return { ok: res.ok, status: res.status, url };
}

/** The respondent's recorded reason, for the postback's [reason]. */
export async function lookupReason(
  prisma: PrismaClient,
  a: { projectId: string; supplierCode: string; identifier: string; outcome: string }
): Promise<string> {
  try {
    const e = await prisma.supplierEntry.findUnique({
      where: { projectId_supplierCode_externalId: { projectId: a.projectId, supplierCode: a.supplierCode, externalId: a.identifier } },
      select: { finalSource: true },
    });
    return reasonCode(e?.finalSource, a.outcome);
  } catch {
    return reasonCode(null, a.outcome);
  }
}

export { statusOf };
