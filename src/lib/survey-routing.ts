// FILE: src/lib/survey-routing.ts
// Which client survey link a respondent gets:
//  - multi-country studies: the respondent's country (from a per-country supplier
//    link, else detected from IP at entry) must be one of the study's countries;
//    the client link is the country's own link or one link for all countries.
//  - multi-link projects: each respondent claims the next unused client link
//    (a re-entering respondent gets the same link back).

/** Country codes Cloudflare uses for "unknown" / Tor; never a real study country. */
const NOT_A_COUNTRY = new Set(["XX", "T1", "A1", "A2", "O1", "EU", "AP"]);

export function normCountry(v: unknown): string | null {
  const c = String(v ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || NOT_A_COUNTRY.has(c)) return null;
  return c === "UK" ? "GB" : c;
}

/** Respondent's country: supplier link (&country=XX) first, then what was saved at entry, then IP. */
export function respondentCountry(args: { param?: unknown; stored?: unknown; ip?: unknown }): string | null {
  return normCountry(args.param) ?? normCountry(args.stored) ?? normCountry(args.ip);
}

export type CountryRow = { countryCode: string; surveyLiveUrl?: string | null };

/** All countries of a study: the project's own country plus any extra ones, without duplicates. */
export function studyCountries(primary: string | null | undefined, extra: CountryRow[]): string[] {
  const out: string[] = [];
  for (const c of [primary, ...extra.map((e) => e.countryCode)]) {
    const n = normCountry(c);
    if (n && !out.includes(n)) out.push(n);
  }
  return out;
}

export type RouteDecision =
  | { ok: true; country: string | null; template: string; claimCountry: string | null }
  | { ok: false; reason: "COUNTRY_NOT_IN_STUDY" | "NO_COUNTRY" };

/**
 * Pick the client link template before any multi-link claim.
 * A study is multi-country when it has more than one country.
 */
export function routeRespondent(args: {
  primaryCountry: string | null | undefined;
  extraCountries: CountryRow[];
  countryLinkMode: string | null | undefined;
  baseTemplate: string;
  respondentCountry: string | null;
}): RouteDecision {
  const countries = studyCountries(args.primaryCountry, args.extraCountries);
  const perCountry = args.countryLinkMode === "PER_COUNTRY";
  if (countries.length <= 1) {
    return { ok: true, country: countries[0] ?? null, template: args.baseTemplate, claimCountry: null };
  }
  const c = args.respondentCountry;
  if (!c) return { ok: false, reason: "NO_COUNTRY" };
  if (!countries.includes(c)) return { ok: false, reason: "COUNTRY_NOT_IN_STUDY" };
  if (!perCountry) return { ok: true, country: c, template: args.baseTemplate, claimCountry: null };
  const own = args.extraCountries.find((e) => normCountry(e.countryCode) === c)?.surveyLiveUrl?.trim();
  return { ok: true, country: c, template: own || args.baseTemplate, claimCountry: c };
}

/** Pasted text -> unique http(s) links, plus how many lines were skipped. */
export function parseLinkList(text: string): { links: string[]; skipped: number; duplicates: number } {
  const links: string[] = [];
  const seen = new Set<string>();
  let skipped = 0;
  let duplicates = 0;
  for (const raw of String(text || "").split(/\r?\n|,(?=\s*https?:)/)) {
    const line = raw.trim().replace(/^["']|["']$/g, "");
    if (!line) continue;
    let ok = false;
    try {
      const u = new URL(line);
      ok = u.protocol === "http:" || u.protocol === "https:";
    } catch {
      ok = false;
    }
    if (!ok) {
      skipped++;
      continue;
    }
    if (seen.has(line)) {
      duplicates++;
      continue;
    }
    seen.add(line);
    links.push(line);
  }
  return { links, skipped, duplicates };
}

/**
 * Claim the next unused client link for this respondent (pid). One atomic SQL
 * statement: two respondents arriving at the same moment never get the same
 * link. A respondent who already holds a link gets it back.
 * claimCountry null = the shared pool (links uploaded for any country).
 * Returns null when no unused link is left.
 */
export async function claimSurveyLink(
  prisma: any,
  args: { projectId: string; pid: string; claimCountry: string | null; supplierCode: string; externalId: string }
): Promise<string | null> {
  const held = await prisma.projectSurveyLink.findUnique({ where: { claimedPid: args.pid }, select: { url: true } });
  if (held?.url) return held.url;

  const rows: { url: string }[] = args.claimCountry
    ? await prisma.$queryRaw`
        UPDATE "ProjectSurveyLink" SET "claimedAt" = now(), "claimedPid" = ${args.pid},
               "supplierCode" = ${args.supplierCode || null}, "externalId" = ${args.externalId || null}
        WHERE "id" = (
          SELECT "id" FROM "ProjectSurveyLink"
          WHERE "projectId" = ${args.projectId} AND "claimedAt" IS NULL AND "countryCode" = ${args.claimCountry}
          ORDER BY "createdAt", "id" LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING "url"`
    : await prisma.$queryRaw`
        UPDATE "ProjectSurveyLink" SET "claimedAt" = now(), "claimedPid" = ${args.pid},
               "supplierCode" = ${args.supplierCode || null}, "externalId" = ${args.externalId || null}
        WHERE "id" = (
          SELECT "id" FROM "ProjectSurveyLink"
          WHERE "projectId" = ${args.projectId} AND "claimedAt" IS NULL AND "countryCode" IS NULL
          ORDER BY "createdAt", "id" LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING "url"`;
  return rows[0]?.url ?? null;
}

/** Supplier entry links for a multi-country study: one single link plus one per country. */
export function supplierCountryLinks(singleLink: string, countries: string[]): { country: string | null; url: string }[] {
  const out: { country: string | null; url: string }[] = [{ country: null, url: singleLink }];
  if (countries.length <= 1) return out;
  for (const c of countries) {
    const sep = singleLink.includes("?") ? "&" : "?";
    out.push({ country: c, url: `${singleLink}${sep}country=${c}` });
  }
  return out;
}

/**
 * Change a study's country list (Project Detail page). `wanted` is the full list the
 * user picked; the project's own country is always kept. Returns which extra-country
 * rows to add and remove. A single-country study keeps no rows, so when only the
 * project's own country is left every row is removed.
 */
export function planCountryChange(
  primary: string | null | undefined,
  currentRows: string[],
  wanted: unknown[],
): { countries: string[]; add: string[]; remove: string[]; multiCountry: boolean } {
  const countries = studyCountries(
    primary,
    wanted.map((w) => ({ countryCode: String(w ?? "") })),
  );
  const multiCountry = countries.length > 1;
  const keep = multiCountry ? countries : [];
  const current = currentRows.map((c) => normCountry(c)).filter((c): c is string => !!c);
  return {
    countries,
    multiCountry,
    add: keep.filter((c) => !current.includes(c)),
    remove: current.filter((c) => !keep.includes(c)),
  };
}
