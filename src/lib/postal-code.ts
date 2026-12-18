// FILE: src/lib/postal-code.ts
// ZIP / postal code check for "ZIPCODE" text questions on the pre-screener.
// With the study's country we apply that country's format; otherwise (or for a
// country we have no rule for) a general postal-code shape.

const RULES: Record<string, { re: RegExp; example: string }> = {
  US: { re: /^\d{5}(-?\d{4})?$/, example: "10001 or 10001-1234" },
  CA: { re: /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/i, example: "M5V 3L9" },
  GB: { re: /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, example: "SW1A 1AA" },
  IN: { re: /^[1-9]\d{5}$/, example: "560001" },
  AU: { re: /^\d{4}$/, example: "2000" },
  DE: { re: /^\d{5}$/, example: "10115" },
  FR: { re: /^\d{5}$/, example: "75001" },
  ES: { re: /^\d{5}$/, example: "28001" },
  IT: { re: /^\d{5}$/, example: "00118" },
  MX: { re: /^\d{5}$/, example: "01000" },
  BR: { re: /^\d{5}-?\d{3}$/, example: "01310-100" },
  JP: { re: /^\d{3}-?\d{4}$/, example: "100-0001" },
  NL: { re: /^\d{4} ?[A-Z]{2}$/i, example: "1012 AB" },
};

/** General shape: 3–10 letters/digits (spaces or dashes inside), with at least one digit. */
const GENERAL = /^(?=.*\d)[A-Z0-9](?:[A-Z0-9 -]{1,8})[A-Z0-9]$/i;

export function normalizePostalCode(raw: string): string {
  return String(raw ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

/** null when the answer is a valid postal code, otherwise a message for the respondent. */
export function postalCodeError(raw: string, country?: string | null): string | null {
  const v = normalizePostalCode(raw);
  if (!v) return "Please enter your ZIP / postal code.";
  const c = String(country || "").trim().toUpperCase().replace(/^UK$/, "GB");
  const rule = RULES[c];
  if (rule) return rule.re.test(v) ? null : `Please enter a valid postal code (for example ${rule.example}).`;
  return GENERAL.test(v) ? null : "Please enter a valid ZIP / postal code.";
}
