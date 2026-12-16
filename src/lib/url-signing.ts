// FILE: src/lib/url-signing.ts
// Secure URLs (hashing) for clients that require it, e.g. MarketVision.
//
// The whole URL (scheme, domain, path and parameters) is signed with
// HMAC-SHA256 and a shared secret; the hex result is added as the last
// parameter "signature".
//  - links we send a respondent to (client survey): we add the signature,
//    the client checks it before letting the respondent in.
//  - links the client sends the respondent back to (our /Thanks/Index): the
//    client adds the signature, we check it before accepting the status.
// Uses Web Crypto, so it runs on Cloudflare (edge) and in Node.

const enc = new TextEncoder();

function subtle(): SubtleCrypto {
  const s = (globalThis as any).crypto?.subtle;
  if (!s) throw new Error("Web Crypto is not available");
  return s;
}

function toHex(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < b.length; i++) s += b[i].toString(16).padStart(2, "0");
  return s;
}

/** HMAC-SHA256 of `message` with `secret`, as lowercase hex. */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await subtle().importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return toHex(await subtle().sign("HMAC", key, enc.encode(message)));
}

/** The URL with "signature=<hmac of the URL>" added as the last parameter. */
export async function signUrl(url: string, secret: string): Promise<string> {
  const unsigned = stripSignature(url);
  const sig = await hmacSha256Hex(secret, unsigned);
  return `${unsigned}${unsigned.includes("?") ? "&" : "?"}signature=${sig}`;
}

/**
 * The URL exactly as received, without its "signature" parameter(s); the rest
 * keeps its order and encoding, because the signature was made over that text.
 */
export function stripSignature(rawUrl: string): string {
  const hashAt = rawUrl.indexOf("#");
  const noHash = hashAt >= 0 ? rawUrl.slice(0, hashAt) : rawUrl;
  const q = noHash.indexOf("?");
  if (q < 0) return noHash;
  const base = noHash.slice(0, q);
  const kept = noHash
    .slice(q + 1)
    .split("&")
    .filter((p) => p !== "" && !/^signature=/i.test(p) && p.toLowerCase() !== "signature");
  return kept.length ? `${base}?${kept.join("&")}` : base;
}

/** The "signature" value in a raw URL, or "" when there is none. */
export function signatureOf(rawUrl: string): string {
  const m = rawUrl.match(/[?&]signature=([^&#]*)/i);
  return m ? decodeURIComponent(m[1]).trim().toLowerCase() : "";
}

function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export type SignatureCheck = "VALID" | "MISSING" | "INVALID";

/** Check a URL the client signed (as received, signature included). */
export async function verifySignedUrl(rawUrl: string, secret: string): Promise<SignatureCheck> {
  const given = signatureOf(rawUrl);
  if (!given) return "MISSING";
  const expected = await hmacSha256Hex(secret, stripSignature(rawUrl));
  return sameText(given, expected) ? "VALID" : "INVALID";
}

/** A new random shared secret to give the client (UUID format, like MarketVision's example). */
export function newHashSecret(): string {
  const c = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** The client's hashing secret when hashing is switched on, else null. */
export function activeHashSecret(client: { urlHashEnabled?: boolean | null; urlHashSecret?: string | null } | null | undefined): string | null {
  const s = (client?.urlHashSecret || "").trim();
  return client?.urlHashEnabled && s ? s : null;
}
