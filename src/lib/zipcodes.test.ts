import { describe, expect, it } from "vitest";
import { parseZipList, zipInList, zipSet } from "./zipcodes";

describe("ZIP code list", () => {
  it("parses pasted text and spreadsheet cells", () => {
    const a = parseZipList("ZIP Code\n10001\n10002, 10003;10001\n2134\nabc\n12", "US");
    expect(a.codes.join(" ")).toBe("10001 10002 10003 02134");
    expect(a.skipped.join(" ")).toBe("12");
    const b = parseZipList([["Zip"], ["sw1a 1aa"], ["M5V 3L9"], ["2134.0"]], "GB");
    expect(b.codes.join("|")).toBe("SW1A 1AA|M5V 3L9|2134");
  });
  it("matches answers", () => {
    const s = zipSet([{ value: "10001", enabled: true, validate: true }, { value: "SW1A1AA", enabled: true, validate: true }, { value: "99999", enabled: true, validate: false }]);
    expect(zipInList("10001", s)).toBe(true);
    expect(zipInList(" 10001-1234 ", s)).toBe(true);
    expect(zipInList("sw1a 1aa", s)).toBe(true);
    expect(zipInList("10002", s)).toBe(false);
    expect(zipInList("99999", s)).toBe(false);
    expect(zipInList("", s)).toBe(false);
  });
});
