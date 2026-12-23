// FILE: src/lib/piping.ts
//
// Profile answers passed on the entry link, so the respondent is not asked
// again:  ...&p_AGE=34&p_GENDER=Female&p_STANDARD_INDUSTRY_HR=Recruitment
//
//   key    p_<questionKey>, any case; the key is the question's title with
//          non-letters as "_" (see GET /api/v1/vendor/questions)
//   value  the answer's code or its text, any case; several answers "|"-joined
//
// A value that matches no answer is ignored and the question is asked as usual.

import { isAgeKey, parseAgeRange, questionKey } from "@/lib/vendor-api/targeting";

export const PIPE_PREFIX = "p_";

/** p_* parameters, keyed by question key (upper case). */
export function readPiped(params: URLSearchParams | Iterable<[string, string]>): Map<string, string> {
  const out = new Map<string, string>();
  const entries = params instanceof URLSearchParams ? Array.from(params.entries()) : Array.from(params);
  for (const [k, v] of entries) {
    if (!k.toLowerCase().startsWith(PIPE_PREFIX)) continue;
    const key = questionKey(k.slice(PIPE_PREFIX.length));
    const val = String(v ?? "").trim();
    if (key && val) out.set(key, val);
  }
  return out;
}

// plain parameters vendors commonly send instead of p_<key>
const PLAIN: Record<string, string> = {
  age: "AGE",
  gender: "GENDER",
  sex: "GENDER",
  zip: "ZIP",
  zipcode: "ZIP",
  zip_code: "ZIP",
  postal: "ZIP",
  postalcode: "ZIP",
  postal_code: "ZIP",
};

/** Age in years from a birth date (YYYY-MM-DD, YYYYMMDD or a year), or null. */
export function ageFromBirthDate(raw: string, now = new Date()): number | null {
  const s = String(raw || "").trim();
  let y: number, m = 1, d = 1;
  let mm = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(s);
  if (mm) { y = +mm[1]; m = +mm[2]; d = +mm[3]; }
  else if ((mm = /^(\d{4})$/.exec(s))) y = +mm[1];
  else return null;
  let age = now.getUTCFullYear() - y;
  if (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d)) age--;
  return age >= 10 && age <= 110 ? age : null;
}

/**
 * The p_* parameters to carry from one page to the next; plain age / gender / zip / birthDate
 * parameters are carried too, as p_AGE / p_GENDER / p_ZIP (unless a p_ one is already there).
 */
export function pipedParams(params: URLSearchParams): Array<[string, string]> {
  const out: Array<[string, string]> = Array.from(params.entries()).filter(([k]) => k.toLowerCase().startsWith(PIPE_PREFIX));
  const have = new Set(out.map(([k]) => questionKey(k.slice(PIPE_PREFIX.length))));
  for (const [k, v] of params.entries()) {
    const val = String(v ?? "").trim();
    if (!val) continue;
    const lk = k.toLowerCase();
    let key = PLAIN[lk];
    let value = val;
    if (!key && (lk === "birthdate" || lk === "dob" || lk === "birth_date")) {
      const a = ageFromBirthDate(val);
      if (a == null) continue;
      key = "AGE";
      value = String(a);
    }
    if (key && !have.has(key)) {
      out.push([`${PIPE_PREFIX}${key}`, value]);
      have.add(key);
    }
  }
  return out;
}

const isGenderKey = (key: string) => /(^|_)(GENDER|SEX)(_|$)/.test(key);

/**
 * The piped value for a pre-screener question: by its key, the key without "STANDARD_",
 * ZIP for a ZIP code question, AGE for an age question, GENDER for a gender question.
 */
export function pipedFor(
  given: Map<string, string>,
  q: { title?: string | null; question?: string | null; textType?: string | null }
): string | undefined {
  const keys: string[] = [];
  for (const k of [questionKey(q.title), questionKey(q.question)]) {
    if (!k) continue;
    const bare = k.replace(/^STANDARD_/, "");
    keys.push(k, bare, `STANDARD_${bare}`);
  }
  const t = questionKey(q.title);
  if (String(q.textType || "").toUpperCase() === "ZIPCODE" || /(^|_)ZIP(CODE)?(_|$)/.test(t)) keys.push("ZIP", "ZIPCODE", "STANDARD_ZIPCODE");
  if (isAgeKey(t)) keys.push("AGE");
  if (isGenderKey(t)) keys.push("GENDER");
  for (const k of keys) {
    const v = given.get(k);
    if (v) return v;
  }
  return undefined;
}

/**
 * A piped answer for a single-choice question: by code or text; an age in years picks the
 * bracket it falls in; a gender as text, M/F or 1/2 picks Male / Female.
 */
export function matchPipedChoice(
  options: Array<{ code: string; label: string }>,
  raw: string,
  q: { title?: string | null }
): string | null {
  const direct = matchChoice(options, raw);
  if (direct != null) return direct;
  const key = questionKey(q.title);
  if (isAgeKey(key)) {
    const n = pipedAge(raw);
    if (n == null) return null;
    const hit = options.find((o) => {
      const r = parseAgeRange(o.label);
      return r && n >= r.min && (r.max == null || n <= r.max);
    });
    return hit ? hit.code : null;
  }
  if (isGenderKey(key)) {
    const v = norm(raw);
    const g = v === "1" ? "Male" : v === "2" ? "Female" : pipedGender(raw);
    return g ? matchChoice(options, g) : null;
  }
  return null;
}

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

/** The code of the option that the raw value names (by code, then by text), or null. */
export function matchChoice(options: Array<{ code: string; label: string }>, raw: string): string | null {
  const v = norm(raw);
  if (!v) return null;
  const byCode = options.find((o) => norm(o.code) === v);
  if (byCode) return byCode.code;
  const byLabel = options.find((o) => norm(o.label) === v);
  return byLabel ? byLabel.code : null;
}

/** Codes for a "|"-joined value; null when any part matches nothing. */
export function matchChoices(options: Array<{ code: string; label: string }>, raw: string): string[] | null {
  const parts = String(raw).split("|").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const codes: string[] = [];
  for (const p of parts) {
    const c = matchChoice(options, p);
    if (c == null) return null;
    if (!codes.includes(c)) codes.push(c);
  }
  return codes;
}

/** An age in years, 10 to 110, or null. */
export function pipedAge(raw: string): number | null {
  const n = Number(String(raw).trim());
  return Number.isInteger(n) && n >= 10 && n <= 110 ? n : null;
}

/** "Male" / "Female" from a piped gender (text, M/F, or the client's answer code), else "". */
export function pipedGender(raw: string): "Male" | "Female" | "" {
  const v = norm(raw);
  if (/^(male|man|m|homme|hombre|masculino|männlich|2000246)$/.test(v)) return "Male";
  if (/^(female|woman|f|w|femme|mujer|femenino|feminino|weiblich|2000247)$/.test(v)) return "Female";
  return "";
}
