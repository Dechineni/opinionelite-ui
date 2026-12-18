import { describe, expect, it } from "vitest";
import { postalCodeError } from "./postal-code";

describe("ZIP / postal code check", () => {
  it("country formats", () => {
    expect(postalCodeError("10001", "US") === null).toBe(true);
    expect(postalCodeError("10001-1234", "US") === null).toBe(true);
    expect(postalCodeError("1000", "US") === null).toBe(false);
    expect(postalCodeError("sw1a 1aa", "GB") === null).toBe(true);
    expect(postalCodeError("SW1A1AA", "UK") === null).toBe(true);
    expect(postalCodeError("12345", "GB") === null).toBe(false);
    expect(postalCodeError("m5v 3l9", "CA") === null).toBe(true);
    expect(postalCodeError("560001", "IN") === null).toBe(true);
    expect(postalCodeError("056000", "IN") === null).toBe(false);
    expect(postalCodeError("01310-100", "BR") === null).toBe(true);
  });
  it("general shape when the country is unknown", () => {
    expect(postalCodeError("10001") === null).toBe(true);
    expect(postalCodeError("SW1A 1AA") === null).toBe(true);
    expect(postalCodeError("H0H 0H0", "") === null).toBe(true);
    expect(postalCodeError("abc") === null).toBe(false);
    expect(postalCodeError("12") === null).toBe(false);
    expect(postalCodeError("   ") === null).toBe(false);
    expect(postalCodeError("1234 5678 90") === null).toBe(false);
  });
});
