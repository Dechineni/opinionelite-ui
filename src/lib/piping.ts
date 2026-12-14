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

import { questionKey } from "@/lib/vendor-api/targeting";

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

/** The p_* parameters as they came, to carry from one page to the next. */
export function pipedParams(params: URLSearchParams): Array<[string, string]> {
  return Array.from(params.entries()).filter(([k]) => k.toLowerCase().startsWith(PIPE_PREFIX));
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
