import { describe, expect, it } from "vitest";
import { activeHashSecret, hmacSha256Hex, newHashSecret, signUrl, stripSignature, verifySignedUrl } from "./url-signing";

const SECRET = "fed174c3-8ba2-4aba-5e1d-5bd048d6a166";
const URL1 = "https://survey.viewpointforum.com/survey/?id=1234567&x=test123";
const SIG1 = "e11f570221fac15c34e2de39ec9cb2ec07361b851e4eee8a72aafaec06734816";

describe("MarketVision secure URLs", () => {
  it("matches MarketVision's own example", async () => {
    expect(await hmacSha256Hex(SECRET, URL1)).toBe(SIG1);
    expect(await signUrl(URL1, SECRET)).toBe(`${URL1}&signature=${SIG1}`);
  });
  it("signs a URL without parameters with ?signature=", async () => {
    const s = await signUrl("https://a.example/s", SECRET);
    expect(s.startsWith("https://a.example/s?signature=")).toBe(true);
    expect(await verifySignedUrl(s, SECRET)).toBe("VALID");
  });
  it("re-signing replaces an old signature instead of adding a second one", async () => {
    const twice = await signUrl(`${URL1}&signature=abc`, SECRET);
    expect(twice).toBe(`${URL1}&signature=${SIG1}`);
  });
  it("checks callbacks: valid, missing, tampered, wrong secret", async () => {
    const cb = "https://opinion-elite.com/Thanks/Index?auth=10&rid=AbC123xyz";
    const signed = await signUrl(cb, SECRET);
    expect(await verifySignedUrl(signed, SECRET)).toBe("VALID");
    expect(await verifySignedUrl(signed.toUpperCase().replace("HTTPS://OPINION-ELITE.COM/THANKS/INDEX?AUTH=10&RID=ABC123XYZ", cb), SECRET)).toBe("VALID");
    expect(await verifySignedUrl(cb, SECRET)).toBe("MISSING");
    expect(await verifySignedUrl(signed.replace("auth=10", "auth=20"), SECRET)).toBe("INVALID");
    expect(await verifySignedUrl(signed, "other-secret")).toBe("INVALID");
  });
  it("strips the signature wherever it sits and keeps the rest exactly", () => {
    expect(stripSignature("https://x/y?a=1&signature=ff&b=%20z")).toBe("https://x/y?a=1&b=%20z");
    expect(stripSignature("https://x/y?signature=ff")).toBe("https://x/y");
    expect(stripSignature("https://x/y")).toBe("https://x/y");
  });
  it("is on only when switched on and a secret is set", () => {
    expect(activeHashSecret({ urlHashEnabled: true, urlHashSecret: " s " })).toBe("s");
    expect(activeHashSecret({ urlHashEnabled: false, urlHashSecret: "s" })).toBe(null);
    expect(activeHashSecret({ urlHashEnabled: true, urlHashSecret: "" })).toBe(null);
    expect(activeHashSecret(null)).toBe(null);
    expect(/^[0-9a-f-]{36}$/.test(newHashSecret())).toBe(true);
  });
});
