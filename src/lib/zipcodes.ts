// FILE: src/lib/zipcodes.ts
// Qualifying ZIP / postal codes for a ZIPCODE text question on the pre-screener.
// The list is stored as the question's options (enabled + validate), like the
// qualifying answers of a choice question, so the pass/fail check and the vendor
// API targeting read it the same way.

/** Comparable form: upper case, no spaces or dashes ("sw1a 1aa" -> "SW1A1AA", "10001-1234" -> "100011234"). */
export function compactZip(raw: unknown): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[\s\-]+/g, "");
}

/** Shown form: upper case, single spaces. */
function displayZip(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, " ");
}

/**
 * Parse pasted text or spreadsheet cells into a de-duplicated list of codes.
 * Separators: new lines, commas, semicolons, tabs. Header words (e.g. "ZIP Code")
 * and anything without a digit are skipped. For US projects, Excel's lost leading
 * zeros are put back ("2134" -> "02134").
 */
export function parseZipList(input: string | string[][] | string[], country?: string | null): { codes: string[]; skipped: string[] } {
  const cells: string[] = Array.isArray(input)
    ? (input as any[]).flat().map((c) => String(c ?? ""))
    : String(input ?? "").split(/[\r\n,;\t]+/);
  const us = String(country || "").trim().toUpperCase() === "US";
  const seen = new Set<string>();
  const codes: string[] = [];
  const skipped: string[] = [];
  for (const cell of cells) {
    let v = String(cell).trim().replace(/^"(.*)"$/, "$1").trim();
    if (!v) continue;
    if (/^\d+\.0+$/.test(v)) v = v.replace(/\.0+$/, ""); // 2134.0 from a spreadsheet
    if (us && /^\d{3,4}$/.test(v)) v = v.padStart(5, "0");
    const c = compactZip(v);
    if (!/\d/.test(c) || c.length < 3 || c.length > 10 || !/^[A-Z0-9]+$/.test(c)) {
      if (/\d/.test(v)) skipped.push(v);
      continue;
    }
    if (seen.has(c)) continue;
    seen.add(c);
    codes.push(displayZip(v));
  }
  return { codes, skipped };
}

/** Is the respondent's answer in the list? ZIP+4 answers match their 5-digit ZIP. */
export function zipInList(answer: unknown, allowed: Set<string>): boolean {
  const a = compactZip(answer);
  if (!a) return false;
  if (allowed.has(a)) return true;
  if (/^\d{9}$/.test(a) && allowed.has(a.slice(0, 5))) return true;
  return false;
}

/** Build the comparable set from stored option rows. */
export function zipSet(options: { value?: string | null; label?: string | null; enabled?: boolean; validate?: boolean }[]): Set<string> {
  const s = new Set<string>();
  for (const o of options) {
    if (o.enabled === false || o.validate === false) continue;
    const c = compactZip(o.value || o.label);
    if (c) s.add(c);
  }
  return s;
}
