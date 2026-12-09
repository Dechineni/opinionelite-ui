import { describe, expect, it } from "vitest";
import { routerVendorCpi, vendorCpi } from "./cpi";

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

describe("Eureka: sees 50% of client CPI, paid 50% of that", () => {
  const eureka = { cpiMode: "SHARED", payoutPct: 50, shownClientCpiPct: 50 };
  it("client pays $4 -> Eureka sees $2, gets $1", () => {
    expect(vendorCpi(4, eureka, settings)).toEqual({ cpi: 1, shownClientCpi: 2, payoutPct: 50, overridden: false });
  });
  it("other prices, rounded to cents", () => {
    expect(vendorCpi(10, eureka, settings)).toMatchObject({ cpi: 2.5, shownClientCpi: 5 });
    expect(vendorCpi(1.5, eureka, settings)).toMatchObject({ cpi: 0.38, shownClientCpi: 0.75 });
    expect(vendorCpi(0, eureka, settings)).toMatchObject({ cpi: 0, shownClientCpi: 0 });
  });
  it("a blank vendor % would fall back to the 30% default (so 50 must be typed in)", () => {
    expect(vendorCpi(4, { ...eureka, payoutPct: null }, settings).cpi).toBe(0.6);
  });
  it("a fixed vendor CPI on the project still wins", () => {
    expect(vendorCpi(4, eureka, settings, "1.25")).toMatchObject({ cpi: 1.25, shownClientCpi: 2, overridden: true });
  });
});

describe("Toluna (router) studies: full client CPI shown, paid 50%", () => {
  const rs = { payoutType: "PERCENT", payoutValue: "50" };
  it("$4 -> sees $4, gets $2", () => {
    expect(routerVendorCpi(4, rs)).toEqual({ cpi: 2, shownClientCpi: 4, overridden: false });
    expect(routerVendorCpi(3.33, rs)).toMatchObject({ cpi: 1.67, shownClientCpi: 3.33 });
  });
  it("blank router payout -> 50%; fixed $ payout; project override wins", () => {
    expect(routerVendorCpi(4, null).cpi).toBe(2);
    expect(routerVendorCpi(4, { payoutType: "PERCENT", payoutValue: "0" }).cpi).toBe(2);
    expect(routerVendorCpi(4, { payoutType: "FIXED", payoutValue: "1.5" }).cpi).toBe(1.5);
    expect(routerVendorCpi(4, rs, "1.25")).toMatchObject({ cpi: 1.25, shownClientCpi: 4, overridden: true });
  });
});
