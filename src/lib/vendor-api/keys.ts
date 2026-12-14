// FILE: src/lib/vendor-api/keys.ts
// Vendor API keys: shown once on creation; only a SHA-256 hash is stored.

import type { PrismaClient } from "@prisma/client";

export async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function newApiKey(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  const body = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return `oev_${body}`;
}

export function newSecret(): string {
  const bytes = new Uint8Array(24);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function readApiKey(req: Request): string {
  return (
    (req.headers.get("x-api-key") || "").trim() ||
    (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "").trim()
  );
}

export type VendorContext = {
  accessId: string;
  supplierId: string;
  supplierCode: string;
  supplierName: string;
  regularEnabled: boolean;
  routerEnabled: boolean;
  /** Toluna studies: each study's own link instead of the router link */
  routerDirectLinks?: boolean;
  cpiMode: string;
  payoutPct: number | null;
  shownClientCpiPct: number;
};

/** Resolves the calling vendor from its API key, or null. */
export async function authVendor(prisma: PrismaClient, req: Request): Promise<VendorContext | null> {
  const key = readApiKey(req);
  if (!key || !key.startsWith("oev_")) return null;

  const access = await prisma.vendorApiAccess.findUnique({ where: { keyHash: await sha256Hex(key) } });
  if (!access || !access.enabled) return null;

  const supplier = await prisma.supplier.findUnique({
    where: { id: access.supplierId },
    select: { id: true, code: true, name: true },
  });
  if (!supplier) return null;

  // light touch: remember when the vendor last called (ignore failures)
  prisma.vendorApiAccess
    .update({ where: { id: access.id }, data: { lastUsedAt: new Date() } })
    .catch(() => undefined);

  return {
    accessId: access.id,
    supplierId: supplier.id,
    supplierCode: supplier.code,
    supplierName: supplier.name,
    regularEnabled: access.regularEnabled,
    routerEnabled: access.routerEnabled,
    routerDirectLinks: !!access.routerDirectLinks,
    cpiMode: access.cpiMode,
    payoutPct: access.payoutPct == null ? null : Number(access.payoutPct),
    shownClientCpiPct: Number(access.shownClientCpiPct),
  };
}
