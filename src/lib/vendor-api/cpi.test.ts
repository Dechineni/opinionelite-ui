import { describe, expect, it } from "vitest";
import { vendorCpi } from "./cpi";

const settings = { defaultPayoutPct: 30 };

describe("vendor CPI", () => {
  it("standard: 30% of client CPI by default, client CPI hidden", () => {
    expect(vendorCpi(4, { cpiMode: "STANDARD", payoutPct: null, shownClientCpiPct: 50 }, settings)).toEqual({ cpi: 1.2, shownClientCpi: null, payoutPct: 30 });
  });
  it("standard with a vendor-specific percentage", () => {
    expect(vendorCpi(4, { cpiMode: "STANDARD", payoutPct: 40, shownClientCpiPct: 50 }, settings).cpi).toBe(1.6);
  });
  it("shared: vendor sees 50% of client CPI and gets its % of that", () => {
    expect(vendorCpi(4, { cpiMode: "SHARED", payoutPct: 60, shownClientCpiPct: 50 }, settings)).toEqual({ cpi: 1.2, shownClientCpi: 2, payoutPct: 60 });
  });
});
