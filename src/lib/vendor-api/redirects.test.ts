import { describe, expect, it } from "vitest";
import { addParams, fillIdentifier, hmacSha256Hex, signUrl, verifySignedUrl } from "./redirects";

describe("vendor redirects", () => {
  it("fills the respondent id", () => {
    expect(fillIdentifier("https://eureka.example/c?rid=[identifier]", "EUR-1")).toBe("https://eureka.example/c?rid=EUR-1");
  });

  it("adds project_id and cpi and keeps the vendor's own parameters", () => {
    const u = addParams("https://eureka.example/c?rid=EUR-1&src=oe", { project_id: "SR2934", cpi: "1.50", empty: "" });
    expect(u).toBe("https://eureka.example/c?rid=EUR-1&src=oe&project_id=SR2934&cpi=1.50");
  });

  it("signs the whole URL and appends hash last", async () => {
    const base = "https://eureka.example/c?rid=EUR-1&project_id=SR2934&cpi=1.50";
    const signed = await signUrl(base, "s3cret");
    expect(signed.startsWith(base + "&hash=")).toBe(true);
    expect(signed.slice(base.length + 6)).toBe(await hmacSha256Hex("s3cret", base));
    expect(await verifySignedUrl(signed, "s3cret")).toBe(true);
    expect(await verifySignedUrl(signed.replace("EUR-1", "EUR-2"), "s3cret")).toBe(false);
    expect(await verifySignedUrl(signed, "other")).toBe(false);
  });

  it("uses ? when the URL has no parameters, and never signs a hash already there", async () => {
    expect(await verifySignedUrl(await signUrl("https://eureka.example/done", "k"), "k")).toBe(true);
    const s = await signUrl("https://eureka.example/c?rid=1&hash=old", "k");
    expect(s).toMatch(/^https:\/\/eureka\.example\/c\?rid=1&hash=[0-9a-f]{64}$/);
  });

  it("matches a known HMAC-SHA256 value", async () => {
    // RFC 4231 test case 2
    expect(await hmacSha256Hex("Jefe", "what do ya want for nothing?")).toBe(
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"
    );
  });
});
