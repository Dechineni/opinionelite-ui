// FILE: src/lib/vendor-api/redirects.ts
//
// Redirects back to a supplier.
//
//   fillIdentifier()   puts the respondent's own ID into the supplier's URL.
//   vendorRedirect()   for API vendors (Vendor API key switched on) also adds
//                        project_id = our project ID (e.g. SR2934)
//                        client_id  = the masked buyer ID, as in the feed (never a name)
//                        cpi        = their payout for that project (COMPLETE only)
//                        hash       = HMAC-SHA256 of the full URL, with their
//                                     webhook secret, added last
//                      Other suppliers get their URL unchanged.
//
// What is hashed: the whole redirect URL exactly as we send it, up to but not
// including "&hash=" (or "?hash=" when it is the only parameter). The supplier
// strips the trailing hash parameter from the URL it received and compares.

import type { PrismaClient } from "@prisma/client";
import { loadVendorCpiSettings, routerVendorCpi, vendorCpi } from "./cpi";
import { maskedClientId } from "./client-id";
import { inBackground, lookupReason, sendPostback, statusOf } from "./postback";

export type RedirectOutcome = "COMPLETE" | "TERMINATE" | "OVERQUOTA" | "QUALITYTERM" | "CLOSE";

export function fillIdentifier(rawUrl: string, identifier: string): string {
  try {
    const u = new URL(rawUrl);
    u.searchParams.forEach((v, k) => {
      if (/\[identifier\]/i.test(v)) u.searchParams.set(k, v.replace(/\[identifier\]/gi, identifier));
      if (["id", "rid"].includes(k.toLowerCase()) && v.toLowerCase() === "identifier") u.searchParams.set(k, identifier);
    });
    return u.toString().replace(/\[identifier\]/gi, identifier);
  } catch {
    return rawUrl.replace(/\[identifier\]/gi, identifier).replace(/(id|rid)=identifier/gi, `$1=${identifier}`);
  }
}

/** Adds (or replaces) query parameters, keeping everything else as it was. */
export function addParams(rawUrl: string, params: Record<string, string | null | undefined>): string {
  let u: URL;
  try {
    u = new URL(rawUrl);
  } catch {
    return rawUrl;
  }
  for (const [k, v] of Object.entries(params)) {
    if (v == null || v === "") continue;
    u.searchParams.set(k, v);
  }
  return u.toString();
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Appends hash=<HMAC-SHA256 hex of the URL as it stands> as the last parameter. */
export async function signUrl(rawUrl: string, secret: string): Promise<string> {
  // drop a hash parameter that may already be in the template, so it is never signed
  let base = rawUrl;
  try {
    const u = new URL(rawUrl);
    if (u.searchParams.has("hash")) {
      u.searchParams.delete("hash");
      base = u.toString();
    }
  } catch {
    /* keep as is */
  }
  const hash = await hmacSha256Hex(secret, base);
  return `${base}${base.includes("?") ? "&" : "?"}hash=${hash}`;
}

/** The supplier's check, also used by our tests: true when the URL's hash is ours. */
export async function verifySignedUrl(fullUrl: string, secret: string): Promise<boolean> {
  const m = fullUrl.match(/^(.*)[?&]hash=([0-9a-f]{64})$/);
  if (!m) return false;
  return (await hmacSha256Hex(secret, m[1])) === m[2];
}

/**
 * Final redirect URL for a supplier. `url` already has the respondent ID in it.
 * `supplier` is the supplier's database id or code; `projectId` our project's id or code.
 */
export async function vendorRedirect(
  prisma: PrismaClient,
  args: {
    url: string;
    supplier: string | null | undefined;
    projectId?: string | null;
    outcome: RedirectOutcome;
    /** the respondent's ID at the supplier: needed for the S2S postback */
    identifier?: string | null;
  }
): Promise<string> {
  const { url, outcome } = args;
  const supplierKey = String(args.supplier || "").trim();
  if (!url || !supplierKey) return url;

  try {
    const supplier = await prisma.supplier.findFirst({
      where: { OR: [{ id: supplierKey }, { code: supplierKey }] },
      select: { id: true, code: true },
    });
    if (!supplier) return url;

    const access = await prisma.vendorApiAccess.findUnique({
      where: { supplierId: supplier.id },
      select: { enabled: true, cpiMode: true, payoutPct: true, shownClientCpiPct: true, webhookSecret: true, postbackUrl: true },
    });
    if (!access || !access.enabled) return url;

    const params: Record<string, string | null> = {};
    let projectRef: { id: string; code: string } | null = null;
    if (args.projectId) {
      const project = await prisma.project.findFirst({
        where: { OR: [{ id: args.projectId }, { code: args.projectId }] },
        select: { id: true, code: true, clientId: true, projectCpi: true, vendorCpiOverride: true, apiSurveySelection: { select: { id: true } } },
      });
      if (project) {
        projectRef = { id: project.id, code: project.code };
        params.project_id = project.code;
        params.client_id = await maskedClientId(project.clientId);
        if (outcome === "COMPLETE" && project.apiSurveySelection) {
          // router (Toluna) study: router payout of the full client CPI
          const rs = await prisma.routerSupplier.findUnique({
            where: { supplierId: supplier.id },
            select: { payoutType: true, payoutValue: true },
          });
          params.cpi = routerVendorCpi(Number(project.projectCpi) || 0, rs, project.vendorCpiOverride).cpi.toFixed(2);
        } else if (outcome === "COMPLETE") {
          const settings = await loadVendorCpiSettings(prisma);
          const v = vendorCpi(
            Number(project.projectCpi) || 0,
            {
              cpiMode: access.cpiMode,
              payoutPct: access.payoutPct == null ? null : Number(access.payoutPct),
              shownClientCpiPct: Number(access.shownClientCpiPct),
            },
            settings,
            project.vendorCpiOverride
          );
          params.cpi = v.cpi.toFixed(2);
        }
      }
    }

    // S2S postback, in the background: the respondent's redirect does not wait for it
    const identifier = String(args.identifier || "").trim();
    if (access.postbackUrl && identifier && projectRef) {
      const p = projectRef;
      const supplierCode = supplier.code;
      await inBackground(
        (async () => {
          const reason = await lookupReason(prisma, { projectId: p.id, supplierCode, identifier, outcome });
          await sendPostback(prisma, {
            supplierId: supplier.id,
            template: access.postbackUrl as string,
            secret: access.webhookSecret,
            fields: {
              identifier,
              status: statusOf(outcome),
              reason,
              projectId: p.code,
              cpi: outcome === "COMPLETE" ? params.cpi ?? "" : "",
              clientId: params.client_id ?? "",
            },
          });
        })()
      );
    }

    const withParams = addParams(url, params);
    return access.webhookSecret ? await signUrl(withParams, access.webhookSecret) : withParams;
  } catch (err) {
    // a redirect must never fail because of the extras
    console.error("[vendor-redirect] could not add project_id/cpi/hash:", err);
    return url;
  }
}

/** True when this supplier (database id or code) has a Vendor API key switched on. */
export async function isApiVendor(prisma: PrismaClient, supplier: string | null | undefined): Promise<boolean> {
  const key = String(supplier || "").trim();
  if (!key) return false;
  try {
    const s = await prisma.supplier.findFirst({ where: { OR: [{ id: key }, { code: key }] }, select: { id: true } });
    if (!s) return false;
    const a = await prisma.vendorApiAccess.findUnique({ where: { supplierId: s.id }, select: { enabled: true } });
    return !!a?.enabled;
  } catch {
    return false;
  }
}
