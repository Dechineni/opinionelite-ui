// FILE: src/lib/recontact-links.ts
// "Recontact-1": a recontact study where the client gives one survey link per
// respondent. The PM uploads (Excel / CSV / pasted) pairs of
//   respondent ID  ->  client survey link
// The supplier sends id=[identifier] (their session ID) and recid=<respondent ID>.
// We look up the respondent ID, send them to their own link, and when they come
// back we return the supplier's session ID in the supplier redirect.
// The older "Recontact" type is left exactly as it was.

export const RECONTACT_1 = "Recontact-1";

/** Project types whose supplier links carry &recid=[recid] and whose client may call back with recid. */
export function usesRecid(projectType: string | null | undefined): boolean {
  const t = String(projectType || "").trim();
  return t === "Recontact" || t === RECONTACT_1;
}

export type RecontactRow = { recid: string; url: string };

export type ParsedRecontact = {
  rows: RecontactRow[];
  /** lines that could not be read (no ID, no http(s) link) */
  skipped: number;
  /** the same respondent ID more than once: the last link wins */
  duplicates: number;
};

const isUrl = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());

/** Split one CSV / TSV / semicolon line, honouring double quotes. */
export function splitLine(line: string): string[] {
  const sep = line.includes("\t") ? "\t" : line.includes(",") ? "," : line.includes(";") ? ";" : "\t";
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === sep) { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out.map((v) => v.trim());
}

/**
 * Rows from a sheet (array of cell arrays) or text. In each row the link is the
 * cell that starts with http(s); the respondent ID is the first other non-empty
 * cell. A header row (no link) is ignored.
 */
export function parseRecontactRows(input: string | string[][]): ParsedRecontact {
  const table: string[][] =
    typeof input === "string"
      ? input.replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim() !== "").map(splitLine)
      : input.map((r) => r.map((c) => String(c ?? "").trim()));
  const byId = new Map<string, string>();
  let skipped = 0;
  let duplicates = 0;
  let sawData = false;
  for (const cells of table) {
    const urlAt = cells.findIndex((c) => isUrl(c));
    if (urlAt < 0) {
      // first link-less row is the header; later ones are bad lines
      if (sawData || cells.some((c) => c)) {
        if (sawData) skipped++;
      }
      continue;
    }
    sawData = true;
    const recid = cells.find((c, i) => i !== urlAt && c !== "" && !isUrl(c)) || "";
    if (!recid || recid.length > 200) { skipped++; continue; }
    if (byId.has(recid)) duplicates++;
    byId.set(recid, cells[urlAt].trim());
  }
  return { rows: [...byId.entries()].map(([recid, url]) => ({ recid, url })), skipped, duplicates };
}

export type MatchedRedirect = {
  id: string;
  projectId: string | null;
  supplierId: string | null;
  respondentId: string | null;
  externalId: string | null;
  destination: string;
  result: string | null;
  recid: string | null;
};

type RawDb = { $queryRaw: <T = unknown>(q: TemplateStringsArray, ...v: unknown[]) => Promise<T> };

/**
 * Recontact-1 return: the client often sends back its OWN respondent ID (e.g.
 * APID) instead of ours. That value is in the client link we sent the
 * respondent to, so find the Recontact-1 attempt whose link has a parameter
 * with exactly that value (or whose recid is that value).
 * Limited to Recontact-1 projects (and to one project when the return names it);
 * a pending attempt wins over a finished one, then the latest. A value that
 * matches more than one respondent is ignored.
 */
export async function findRecontact1ByClientValue(
  db: RawDb,
  value: string,
  projectRef: string | null | undefined
): Promise<MatchedRedirect | null> {
  const v = String(value || "").trim();
  if (!v || v.length > 200) return null;
  const ref = String(projectRef || "").trim() || null;
  let decoded = v;
  try {
    decoded = decodeURIComponent(v);
  } catch {
    /* keep as is */
  }
  const encoded = encodeURIComponent(decoded);
  const rows = await db.$queryRaw<Array<MatchedRedirect & { people: bigint | number }>>`
    WITH m AS (
      SELECT r.id, r."projectId", r."supplierId", r."respondentId", r."externalId", r.destination,
             r.result::text AS result, r.recid, r."createdAt"
      FROM "SurveyRedirect" r
      JOIN "Project" p ON p.id = r."projectId"
      WHERE p."projectType" = ${RECONTACT_1}
        AND (${ref}::text IS NULL OR p.id = ${ref} OR p.code = ${ref})
        AND r."createdAt" > now() - interval '120 days'
        AND (
          r.recid = ${decoded}
          OR EXISTS (
            SELECT 1 FROM regexp_matches(r.destination, '[?&][^=&#]+=([^&#]*)', 'g') AS x
            WHERE x[1] = ${v} OR x[1] = ${decoded} OR x[1] = ${encoded}
          )
        )
    )
    SELECT m.id, m."projectId", m."supplierId", m."respondentId", m."externalId", m.destination,
           m.result, m.recid,
           (SELECT count(DISTINCT coalesce(m2.recid, m2.id)) FROM m m2) AS people
    FROM m
    ORDER BY (m.result IS NULL) DESC, m."createdAt" DESC
    LIMIT 1`;
  const hit = rows?.[0];
  // a value shared by several respondents (e.g. surveyno, CPART) identifies nobody
  if (!hit || Number(hit.people) !== 1) return null;
  const { people: _people, ...redirect } = hit;
  return redirect;
}
