// FILE: src/lib/vendor-api/cpi.ts
//
// What an API vendor is paid, and what client CPI (if any) it may see.
//   STANDARD (default): vendor CPI = payout% x client CPI. The client CPI is never shown.
//   SHARED:             shown client CPI = shownClientCpi% x real client CPI,
//                       vendor CPI = payout% x shown client CPI.
// payout% is per vendor; when blank the default (API -> Vendor API, 30%) is used.
// Always per project: each project's own client CPI is the base.

import type { PrismaClient } from "@prisma/client";

export type VendorCpiSettings = { defaultPayoutPct: number };
export const DEFAULT_VENDOR_CPI: VendorCpiSettings = { defaultPayoutPct: 30 };
export const VENDOR_CPI_KEY = "vendor_cpi";

export type VendorCpiRule = {
  cpiMode: string;
  payoutPct: number | null;
  shownClientCpiPct: number;
};

export async function loadVendorCpiSettings(prisma: PrismaClient): Promise<VendorCpiSettings> {
  try {
    const row = await prisma.apiSetting.findUnique({ where: { key: VENDOR_CPI_KEY } });
    const v = row ? JSON.parse(row.valueJson) : {};
    const pct = Number(v?.defaultPayoutPct);
    return { defaultPayoutPct: Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : DEFAULT_VENDOR_CPI.defaultPayoutPct };
  } catch {
    return DEFAULT_VENDOR_CPI;
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * `projectOverride`: a fixed vendor CPI typed on the project page. It replaces
 * the vendor's % for that project; a shared client CPI is still shown as usual.
 */
export function vendorCpi(
  clientCpi: number,
  rule: VendorCpiRule,
  settings: VendorCpiSettings,
  projectOverride?: number | string | null | { toString(): string }
): { cpi: number; shownClientCpi: number | null; payoutPct: number; overridden: boolean } {
  const real = Number(clientCpi) || 0;
  const payoutPct = rule.payoutPct != null ? Number(rule.payoutPct) : settings.defaultPayoutPct;
  const fixed = projectOverride == null || String(projectOverride).trim() === "" ? null : Number(projectOverride);
  const overridden = fixed != null && Number.isFinite(fixed) && fixed >= 0;

  if (rule.cpiMode === "SHARED") {
    const shown = r2((real * (Number(rule.shownClientCpiPct) || 0)) / 100);
    return { cpi: overridden ? r2(fixed!) : r2((shown * payoutPct) / 100), shownClientCpi: shown, payoutPct, overridden };
  }
  return { cpi: overridden ? r2(fixed!) : r2((real * payoutPct) / 100), shownClientCpi: null, payoutPct, overridden };
}

export const DEFAULT_ROUTER_PAYOUT_PCT = 50;

/**
 * Router (Toluna) studies for API vendors: the full client CPI is shown as is,
 * and the vendor is paid its router payout (API -> Router & supplier links:
 * PERCENT = % of client CPI, FIXED = $). Blank payout = 50% of client CPI.
 * A fixed vendor CPI typed on the project still wins.
 * Example: client CPI $4 -> clientCpi 4.00, cpi 2.00.
 */
export function routerVendorCpi(
  clientCpi: number,
  rs: { payoutType: string; payoutValue: unknown } | null | undefined,
  projectOverride?: number | string | null | { toString(): string }
): { cpi: number; shownClientCpi: number; overridden: boolean } {
  const real = r2(Number(clientCpi) || 0);
  const fixed = projectOverride == null || String(projectOverride).trim() === "" ? null : Number(projectOverride);
  if (fixed != null && Number.isFinite(fixed) && fixed >= 0) return { cpi: r2(fixed), shownClientCpi: real, overridden: true };
  const v = rs ? Number(rs.payoutValue) || 0 : 0;
  const cpi = v > 0 ? (rs!.payoutType === "PERCENT" ? r2((real * v) / 100) : r2(v)) : r2((real * DEFAULT_ROUTER_PAYOUT_PCT) / 100);
  return { cpi, shownClientCpi: real, overridden: false };
}
