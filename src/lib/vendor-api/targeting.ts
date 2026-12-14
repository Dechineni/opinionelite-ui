// FILE: src/lib/vendor-api/targeting.ts
// Helpers for how targeting and quotas are described to vendors.

/** Stable key for a question: its title in capitals, non-letters as "_" (e.g. "Age" -> AGE). */
export function questionKey(titleOrText: string | null | undefined): string {
  return String(titleOrText || "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
}

export function isAgeKey(key: string): boolean {
  return /(^|_)AGE(_|$)/.test(key);
}

export type AgeRange = { min: number; max: number | null };

/**
 * Reads an age answer as numbers. "25-34" / "25 - 34" / "25 to 34" -> 25..34,
 * "65+" / "65 and over" / "65 or older" -> 65..null, "Under 18" -> 0..17,
 * a single "30" -> 30..30. Anything else -> null.
 */
export function parseAgeRange(label: string): AgeRange | null {
  const s = String(label || "").trim().toLowerCase();
  let m = s.match(/^(\d{1,3})\s*(?:-|–|—|to)\s*(\d{1,3})(?:\s*(?:years?|yrs?))?$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    return a <= b ? { min: a, max: b } : null;
  }
  m = s.match(/^(\d{1,3})\s*(?:\+|plus|and (?:over|above|older)|or (?:over|above|older))(?:\s*(?:years?|yrs?))?$/);
  if (m) return { min: Number(m[1]), max: null };
  m = s.match(/^(?:under|below|less than)\s*(\d{1,3})(?:\s*(?:years?|yrs?))?$/);
  if (m) return Number(m[1]) > 0 ? { min: 0, max: Number(m[1]) - 1 } : null;
  m = s.match(/^(\d{1,3})$/);
  if (m) return { min: Number(m[1]), max: Number(m[1]) };
  return null;
}

/** Age ranges for a list of answers, only when every answer can be read. */
export function ageRanges(answers: string[]): AgeRange[] | undefined {
  if (answers.length === 0) return undefined;
  const out: AgeRange[] = [];
  for (const a of answers) {
    const r = parseAgeRange(a);
    if (!r) return undefined;
    out.push(r);
  }
  return out;
}

/** Country codes as ISO 3166: our "UK" is "GB". */
export function isoCountry(code: string | null | undefined): string {
  const c = String(code || "").trim().toUpperCase();
  return c === "UK" ? "GB" : c;
}
