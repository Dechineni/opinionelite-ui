// FILE: src/lib/vendor-api/events.ts
//
// Notifications to vendors. Every event is logged in VendorEvent; vendors with
// a webhook URL also get it POSTed right away, signed with HMAC-SHA256:
//   header  X-OE-Signature: sha256=<hex of HMAC(secret, body)>
// Vendors without a webhook see the same changes through GET /api/v1/vendor/changes.

import type { PrismaClient } from "@prisma/client";

export type VendorEventType =
  | "project.published"
  | "project.unpublished"
  | "project.paused"
  | "project.resumed"
  | "project.closed"
  | "reconciliation.completed";

async function hmacHex(secret: string, body: string) {
  const key = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function deliver(url: string, secret: string | null, body: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers["X-OE-Signature"] = `sha256=${await hmacHex(secret, body)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(url, { method: "POST", headers, body, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Logs (and delivers) one event to each listed vendor. Never throws:
 * a vendor being down must not break the action that triggered it.
 */
export async function notifyVendors(
  prisma: PrismaClient,
  args: {
    supplierIds: string[];
    type: VendorEventType;
    projectCode?: string | null;
    data: Record<string, unknown>;
  }
) {
  if (args.supplierIds.length === 0) return;
  try {
    const accesses = await prisma.vendorApiAccess.findMany({
      where: { supplierId: { in: args.supplierIds }, enabled: true },
    });

    for (const a of accesses) {
      const payload = {
        event: args.type,
        projectId: args.projectCode ?? null,
        occurredAt: new Date().toISOString(),
        data: args.data,
      };
      const body = JSON.stringify(payload);
      const row = await prisma.vendorEvent.create({
        data: {
          supplierId: a.supplierId,
          type: args.type,
          projectCode: args.projectCode ?? null,
          payloadJson: body,
          status: a.webhookUrl ? "PENDING" : "NO_WEBHOOK",
        },
        select: { id: true },
      });

      if (!a.webhookUrl) continue;
      try {
        await deliver(a.webhookUrl, a.webhookSecret, body);
        await prisma.vendorEvent.update({
          where: { id: row.id },
          data: { status: "SENT", attempts: 1, sentAt: new Date() },
        });
      } catch (e: any) {
        await prisma.vendorEvent.update({
          where: { id: row.id },
          data: { status: "FAILED", attempts: 1, error: String(e?.message || e).slice(0, 500) },
        });
      }
    }
  } catch (err) {
    console.error("[vendor-api] notify failed:", err);
  }
}

/** Vendors that receive a regular project (API access on, regular feed on). */
export async function regularFeedVendorIds(prisma: PrismaClient): Promise<string[]> {
  const rows = await prisma.vendorApiAccess.findMany({
    where: { enabled: true, regularEnabled: true },
    select: { supplierId: true },
  });
  return rows.map((r) => r.supplierId);
}

/** Maps a project status change to a vendor event. */
export function eventForStatus(prev: string, next: string): VendorEventType | null {
  if (prev === next) return null;
  if (next === "ACTIVE") return "project.resumed";
  if (next === "INACTIVE" || next === "PAUSED") return "project.paused";
  if (next === "CLOSED" || next === "INVOICED") return "project.closed";
  return "project.paused";
}
