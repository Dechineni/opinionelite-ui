import { describe, expect, it } from "vitest";
import { vendorCpi } from "./cpi";

const settings = { defaultPayoutPct: 30 };
const standard = { cpiMode: "STANDARD", payoutPct: null, shownClientCpiPct: 50 };

describe("vendor CPI", () => {
  it("standard: 30% of client CPI by default, client CPI hidden", () => {
    expect(vendorCpi(4, standard, settings)).toEqual({ cpi: 1.2, shownClientCpi: null, payoutPct: 30, overridden: false });
  });

  it("standard with a vendor-specific percentage", () => {
    expect(vendorCpi(4, { ...standard, payoutPct: 40 }, settings).cpi).toBe(1.6);
  });

  it("shared: vendor sees 50% of client CPI and gets its % of that", () => {
    expect(vendorCpi(4, { cpiMode: "SHARED", payoutPct: 60, shownClientCpiPct: 50 }, settings)).toEqual({
      cpi: 1.2,
      shownClientCpi: 2,
      payoutPct: 60,
      overridden: false,
    });
  });

  it("a project override replaces the percentage, in both modes", () => {
    expect(vendorCpi(4, standard, settings, "2.5")).toMatchObject({ cpi: 2.5, overridden: true });
    expect(vendorCpi(4, { cpiMode: "SHARED", payoutPct: 60, shownClientCpiPct: 50 }, settings, 0.9)).toMatchObject({
      cpi: 0.9,
      shownClientCpi: 2,
    });
    expect(vendorCpi(4, standard, settings, null).cpi).toBe(1.2);
    expect(vendorCpi(4, standard, settings, "").cpi).toBe(1.2);
  });
});
