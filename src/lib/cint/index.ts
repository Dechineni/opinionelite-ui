// FILE: src/lib/cint/index.ts
// Cint Exchange Demand API (buying sample from Cint): settings, access token,
// API calls, and the respondent outcome sent back to Cint server-to-server.
// Docs: https://developer.cint.com/demand/docs/2025-12-18/getting-started/
//
// Settings, the token and each project's target groups are kept in ApiSetting
// rows (key -> JSON), so no extra tables are needed.

export const CINT_API_BASE = "https://api.cint.com/v1";
export const CINT_AUTH_URL = "https://auth.cint.com/oauth/token";
export const CINT_S2S_BASE = "https://s2s.cint.com/fulfillment/respondents";
export const CINT_CALLBACK = "https://samplicio.us/s/ClientCallBack.aspx";
export const CINT_API_VERSION = "2025-12-18";

export type CintConfig = {
  clientId: string;
  clientSecret: string;
  accountId: string;
  businessUnitId: string;
  projectManagerId: string;
  s2sApiKey: string;
  securityClientId: string;
  /** Opinion Elite supplier code that stands for Cint (e.g. S1050) */
  supplierCode: string;
  /** currency of the Cint business unit (target group CPI) */
  currency: string;
  /** check each RID with Cint when the respondent arrives */
  validateOnEntry: boolean;
  /** SHA-1 HMAC key for hashed return redirects (from the Cint integration consultant) */
  hashKey: string;
  /** where respondents go back to Cint; status, RID and hash are added */
  callbackUrl: string;
  /** Completes go back to a different Cint URL */
  completeCallbackUrl: string;
  /** names of the query parameters on the return link */
  statusParam: string;
  ridParam: string;
  hashParam: string;
};

export const SECRET_FIELDS = ["clientSecret", "s2sApiKey", "hashKey"] as const;
export const EMPTY_CONFIG: CintConfig = {
  clientId: "",
  clientSecret: "",
  accountId: "",
  businessUnitId: "",
  projectManagerId: "",
  s2sApiKey: "",
  securityClientId: "",
  supplierCode: "",
  currency: "USD",
  validateOnEntry: false,
  hashKey: "",
  callbackUrl: "https://samplicio.us/s/ClientCallBack.aspx",
  completeCallbackUrl: "https://www.samplicio.us/router/ClientCallBack.aspx",
  statusParam: "RIS",
  ridParam: "RID",
  hashParam: "hash",
};

const KEY_CONFIG = "cint_config";
const KEY_TOKEN = "cint_token";
const KEY_S2S_LOG = "cint_s2s_log";
export const projectKey = (projectId: string) => `cint_project:${projectId}`;

/* ------------------------------ ApiSetting storage ------------------------------ */
export async function readSetting<T>(prisma: any, key: string): Promise<T | null> {
  const row = await prisma.apiSetting.findUnique({ where: { key } }).catch(() => null);
  if (!row) return null;
  try {
    return JSON.parse(row.valueJson) as T;
  } catch {
    return null;
  }
}
export async function writeSetting(prisma: any, key: string, value: unknown): Promise<void> {
  const valueJson = JSON.stringify(value);
  // a plain upsert in SQL: Prisma's upsert can need a transaction (not on Neon HTTP)
  await prisma.$executeRaw`
    INSERT INTO "ApiSetting" ("key", "valueJson", "updatedAt") VALUES (${key}, ${valueJson}, now())
    ON CONFLICT ("key") DO UPDATE SET "valueJson" = EXCLUDED."valueJson", "updatedAt" = now()`;
}

export async function loadCintConfig(prisma: any): Promise<CintConfig> {
  const v = await readSetting<Partial<CintConfig>>(prisma, KEY_CONFIG);
  return { ...EMPTY_CONFIG, ...(v || {}) };
}
export async function saveCintConfig(prisma: any, cfg: CintConfig): Promise<void> {
  await writeSetting(prisma, KEY_CONFIG, cfg);
  // credentials may have changed: drop the cached token
  await writeSetting(prisma, KEY_TOKEN, null);
}

/** Settings without the secrets, for the settings page. */
export function maskConfig(cfg: CintConfig) {
  const { clientSecret, s2sApiKey, hashKey, ...rest } = cfg;
  return { ...rest, hasClientSecret: !!clientSecret, hasS2sApiKey: !!s2sApiKey, hasHashKey: !!hashKey };
}

/** Which settings are still missing for buying (api) and for outcomes (s2s). */
export function missingSettings(cfg: CintConfig): { api: string[]; s2s: string[] } {
  const api: string[] = [];
  if (!cfg.clientId) api.push("Client ID");
  if (!cfg.clientSecret) api.push("Client secret");
  if (!cfg.accountId) api.push("Account ID");
  if (!cfg.businessUnitId) api.push("Business unit ID");
  if (!cfg.projectManagerId) api.push("Project manager ID");
  if (!cfg.supplierCode) api.push("Cint supplier (click Set up Cint supplier)");
  // outcomes go back by a hashed redirect (SHA-1 key) or server-to-server (S2S key)
  const s2s: string[] = [];
  if (!cfg.hashKey && !cfg.s2sApiKey) s2s.push("SHA-1 hash key");
  return { api, s2s };
}

/** Supplier codes of the API partners we buy sample from (Cint today). */
export async function apiPartnerSupplierCodes(prisma: any): Promise<Set<string>> {
  const cfg = await loadCintConfig(prisma);
  return new Set([cfg.supplierCode].filter(Boolean));
}

/* ------------------------------ access token ------------------------------ */
export async function cintToken(prisma: any, cfg: CintConfig, force = false): Promise<string> {
  if (!force) {
    const cached = await readSetting<{ token: string; expiresAt: number } | null>(prisma, KEY_TOKEN);
    if (cached?.token && cached.expiresAt - Date.now() > 60 * 60 * 1000) return cached.token;
  }
  const r = await fetch(CINT_AUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      grant_type: "client_credentials",
      audience: "https://api.luc.id",
    }),
  });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok || !j?.access_token) {
    throw new CintError(`Cint sign-in failed (${r.status}): ${j?.error_description || j?.error || "no token"}`, r.status, j);
  }
  const expiresAt = Date.now() + Number(j.expires_in || 86400) * 1000;
  await writeSetting(prisma, KEY_TOKEN, { token: j.access_token, expiresAt });
  return j.access_token;
}

export class CintError extends Error {
  status: number;
  body: any;
  constructor(message: string, status: number, body?: any) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

/** Readable message from a Cint error body ({ detail, invalid_params: [{ name, reason }] }). */
export function cintErrorText(body: any, status: number): string {
  if (!body || typeof body !== "object") return `Cint returned ${status}`;
  const parts: string[] = [];
  if (body.detail) parts.push(String(body.detail));
  else if (body.title) parts.push(String(body.title));
  else if (body.message) parts.push(String(body.message));
  const ip = Array.isArray(body.invalid_params) ? body.invalid_params : [];
  for (const p of ip.slice(0, 8)) parts.push(`${p?.name ?? p?.field ?? "?"}: ${p?.reason ?? p?.message ?? ""}`.trim());
  return `Cint returned ${status}${parts.length ? ": " + parts.join("; ") : ""}`;
}

/** One Demand API call. Retries once with a fresh token on 401. */
export async function cintApi(
  prisma: any,
  cfg: CintConfig,
  method: string,
  path: string,
  opts: { body?: unknown; headers?: Record<string, string>; idempotencyKey?: string } = {}
): Promise<{ status: number; body: any; headers: Headers }> {
  const go = async (token: string) => {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      "Cint-API-Version": CINT_API_VERSION,
      Accept: "application/json",
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(opts.idempotencyKey ? { "idempotency-key": opts.idempotencyKey } : {}),
      ...(opts.headers || {}),
    };
    const r = await fetch(`${CINT_API_BASE}${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const text = await r.text();
    let body: any = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    return { status: r.status, body, headers: r.headers };
  };
  let res = await go(await cintToken(prisma, cfg));
  if (res.status === 401) res = await go(await cintToken(prisma, cfg, true));
  return res;
}

/* ------------------------------ respondent outcome (S2S) ------------------------------ */
/** Opinion Elite outcome -> Cint S2S status: Complete 5, Screenout 2, Quota full 3, Quality 4. */
export function s2sStatusFor(outcome: string | null | undefined): number | null {
  switch (String(outcome || "").toUpperCase()) {
    case "COMPLETE":
      return 5;
    case "TERMINATE":
      return 2;
    case "OVER_QUOTA":
    case "OVERQUOTA":
    case "SURVEY_CLOSE":
    case "CLOSE":
      return 3;
    case "QUALITY_TERM":
    case "QUALITYTERM":
    case "SECURITY_TERM":
      return 4;
    default:
      return null;
  }
}

/** Opinion Elite outcome -> Cint redirect status (RIS): Complete 10, Terminate 20, Quality 30, Over quota 40. */
export function risFor(outcome: string | null | undefined): number | null {
  switch (String(outcome || "").toUpperCase()) {
    case "COMPLETE":
      return 10;
    case "TERMINATE":
      return 20;
    case "QUALITY_TERM":
    case "QUALITYTERM":
    case "SECURITY_TERM":
      return 30;
    case "OVER_QUOTA":
    case "OVERQUOTA":
    case "SURVEY_CLOSE":
    case "CLOSE":
      return 40;
    default:
      return null;
  }
}

/** Cint / Lucid hash: HMAC-SHA1 of the URL (including its trailing "&"), base64, URL-safe, no padding. */
export async function cintHash(key: string, url: string): Promise<string> {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(url)));
  let bin = "";
  for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Return link to Cint with the status (and the hash when a key is set):
 *   <callbackUrl>?RIS=10&RID=<rid>&hash=<HMAC-SHA1 of everything before "hash=">
 */
export async function cintReturnUrl(cfg: CintConfig, rid: string, ris: number | null): Promise<string> {
  const base = (
    ris === 10 ? cfg.completeCallbackUrl || EMPTY_CONFIG.completeCallbackUrl : cfg.callbackUrl || EMPTY_CONFIG.callbackUrl
  ).trim();
  const sep = base.includes("?") ? (base.endsWith("?") || base.endsWith("&") ? "" : "&") : "?";
  const sp = cfg.statusParam || "RIS";
  const rp = cfg.ridParam || "RID";
  let url = `${base}${sep}${ris != null ? `${encodeURIComponent(sp)}=${ris}&` : ""}${encodeURIComponent(rp)}=${encodeURIComponent(rid)}`;
  if (!cfg.hashKey) return url;
  url += "&";
  const h = await cintHash(cfg.hashKey, url);
  return `${url}${encodeURIComponent(cfg.hashParam || "hash")}=${h}`;
}

/** Status from the return link ("s=complete" etc.) -> outcome name. */
export function outcomeFromParam(s: string | null | undefined): string | null {
  const v = String(s || "").trim().toLowerCase();
  if (v === "complete" || v === "c") return "COMPLETE";
  if (v === "terminate" || v === "t") return "TERMINATE";
  if (v === "overquota" || v === "oq") return "OVER_QUOTA";
  if (v === "quality" || v === "qt") return "QUALITY_TERM";
  if (v === "close" || v === "closed") return "SURVEY_CLOSE";
  return null;
}

/**
 * Outcome to report: what Opinion Elite recorded for the respondent wins. Without a
 * recorded outcome the link's status is used, except Complete (never trusted from a link).
 */
export function outcomeToReport(recorded: string | null | undefined, fromLink: string | null): string | null {
  if (recorded) return recorded;
  if (fromLink && fromLink !== "COMPLETE") return fromLink;
  return null;
}

export async function s2sTransition(cfg: CintConfig, rid: string, status: number): Promise<{ ok: boolean; status: number; text: string }> {
  const r = await fetch(`${CINT_S2S_BASE}/transition`, {
    method: "POST",
    headers: { Authorization: cfg.s2sApiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ id: rid, status }),
  });
  const text = (await r.text().catch(() => "")).slice(0, 300);
  // 422 includes "already in that status": treat as done
  return { ok: r.ok || r.status === 422, status: r.status, text };
}

export async function s2sValidate(cfg: CintConfig, rid: string): Promise<{ ok: boolean; status: number; cintStatus: number | null }> {
  const r = await fetch(`${CINT_S2S_BASE}/${encodeURIComponent(rid)}`, {
    method: "GET",
    headers: { Authorization: cfg.s2sApiKey },
  });
  const j: any = await r.json().catch(() => null);
  const cintStatus = j && typeof j.status === "number" ? j.status : null;
  return { ok: r.ok && cintStatus === 1, status: r.status, cintStatus };
}

/** Exit links of the Cint supplier: our return endpoint, which reports to Cint and sends the respondent back. */
export function cintExitLinks(origin: string) {
  const u = (s: string) => `${origin.replace(/\/+$/, "")}/api/cint/return?s=${s}&rid=[identifier]`;
  return {
    completeUrl: u("complete"),
    terminateUrl: u("terminate"),
    overQuotaUrl: u("overquota"),
    qualityTermUrl: u("quality"),
    surveyCloseUrl: u("close"),
  };
}

export function cintCallbackUrl(rid: string): string {
  return `${CINT_CALLBACK}?RID=${encodeURIComponent(rid)}`;
}

/** Keep the last 300 outcome reports for the settings page. */
export async function logS2s(
  prisma: any,
  e: { rid: string; outcome: string | null; s2s: number | null; httpStatus: number | null; ok: boolean; note?: string }
): Promise<void> {
  try {
    const cur = (await readSetting<any[]>(prisma, KEY_S2S_LOG)) || [];
    cur.unshift({ ...e, at: new Date().toISOString() });
    await writeSetting(prisma, KEY_S2S_LOG, cur.slice(0, 300));
  } catch {
    /* log only */
  }
}
export async function readS2sLog(prisma: any): Promise<any[]> {
  return (await readSetting<any[]>(prisma, KEY_S2S_LOG)) || [];
}

/* ------------------------------ target groups ------------------------------ */
export type CintGroup = {
  id: string; // Cint target group id
  name: string;
  locale: string;
  countryCode: string | null;
  completesGoal: number;
  cpi: number;
  currency: string;
  loi: number;
  ir: number; // percent 1-100
  startAt: string;
  endAt: string;
  status: "DRAFT" | "LAUNCHING" | "LIVE" | "PAUSED" | "COMPLETED" | "FAILED";
  launchJobId?: string | null;
  fieldingRunId?: string | null;
  lastError?: string | null;
  /** traffic only from Cint's test supplier (980) */
  test?: boolean;
  /** pre-screener questions sent to Cint as targeting, and the ones kept on our side only */
  criteria?: string[];
  criteriaSkipped?: { name: string; why: string }[];
  createdAt: string;
  updatedAt: string;
};
export type CintProjectState = { cintProjectId: string | null; groups: CintGroup[] };

export async function loadProjectState(prisma: any, projectId: string): Promise<CintProjectState> {
  return (await readSetting<CintProjectState>(prisma, projectKey(projectId))) || { cintProjectId: null, groups: [] };
}
export async function saveProjectState(prisma: any, projectId: string, s: CintProjectState): Promise<void> {
  await writeSetting(prisma, projectKey(projectId), s);
}

/** Opinion Elite entry link for Cint respondents, with Cint's RID placeholder. */
export function cintLiveUrl(origin: string, projectCode: string, supplierCode: string, test = false, country?: string | null): string {
  let u =
    `${origin.replace(/\/+$/, "")}/Survey?projectId=${encodeURIComponent(projectCode)}` +
    `&supplierId=${encodeURIComponent(supplierCode)}&id=[%RID%]`;
  // a Cint target group is one country: pass it so routing doesn't depend on the respondent's IP
  const cc = String(country || "").trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(cc)) u += `&country=${cc}`;
  return test ? `${u}&test=1` : u;
}

/** Country of a Cint locale code such as "eng_us" -> "US". */
export function localeCountry(locale: string | null | undefined): string | null {
  const m = /_([a-z]{2})$/i.exec(String(locale || "").trim());
  return m ? m[1].toUpperCase() : null;
}

/** Body for creating a draft target group. */
export function targetGroupBody(
  cfg: CintConfig,
  g: { name: string; locale: string; completesGoal: number; cpi: number; currency: string; loi: number; ir: number; startAt: string; endAt: string },
  liveUrl: string,
  testUrl: string,
  opts: { testSupplier?: boolean; profiles?: any[] } = {}
) {
  // the project's qualifications (mapped from our pre-screener); Cint needs at least an age profile
  const extra = Array.isArray(opts.profiles) ? opts.profiles : [];
  const hasAge = extra.some((p) => Number(p?.question_id) === CINT_AGE_QUESTION);
  const ageProfile = {
    object: "regular",
    question_id: CINT_AGE_QUESTION,
    quotas_enabled: false,
    targets: [
      {
        text: "18-99",
        conditions: [{ object: "range", question_id: CINT_AGE_QUESTION, min: 18, max: 99 }],
        quota: { completes_goal_percentage: 100 },
      },
    ],
  };
  return {
    name: g.name.slice(0, 128),
    business_unit_id: cfg.businessUnitId,
    project_manager_id: cfg.projectManagerId,
    study_type_code: "adhoc",
    industry_code: "other",
    cost_per_interview: { value: g.cpi.toFixed(2), currency_code: g.currency },
    collects_pii: false,
    expected_length_of_interview_minutes: g.loi,
    expected_incidence_rate: Math.min(1, Math.max(0.01, g.ir / 100)),
    fielding_specification: { start_at: g.startAt, end_at: g.endAt },
    live_url: liveUrl,
    test_url: testUrl,
    locale: g.locale,
    completes_goal: g.completesGoal,
    ...(cfg.securityClientId ? { client_id: cfg.securityClientId } : {}),
    // general population 18-99 unless the pre-screener sets an age; plus the other mapped qualifications
    profiling: {
      profile_adjustment_type: "percentage",
      profiles: hasAge ? extra : [ageProfile, ...extra],
    },
    // required by Cint; "prevent overfill" is Cint's recommended module for API projects
    fielding_assistant_assignment: { quota_overlay: { prevent_overfill: true, balance_fill: false } },
    // test: all traffic from Cint's test supplier (980), no real respondents
    ...(opts.testSupplier
      ? {
          // as in Cint's test-supplier guide: one group with supplier 980, open exchange at 0%
          allocations: {
            open_exchange_allocations: {
              blocked_supplier_ids: [],
              groups: [{ max_percentage: 100, min_percentage: 0, group_name: "Test supplier only", suppliers: [CINT_TEST_SUPPLIER] }],
              exchange_max_percentage: 0,
              exchange_min_percentage: 0,
            },
          },
        }
      : {}),
  };
}

export const CINT_TEST_SUPPLIER = "980";
/** Cint's standard age question */
export const CINT_AGE_QUESTION = 42;

/** Body for a feasibility estimate. */
export function feasibilityBody(
  cfg: CintConfig,
  g: { locale: string; completesGoal: number; loi: number; ir: number; startAt: string; endAt: string; cpi?: number | null; currency: string }
) {
  return {
    business_unit_id: cfg.businessUnitId,
    locale: g.locale,
    collects_pii: false,
    expected_incidence_rate: Math.min(1, Math.max(0.01, g.ir / 100)),
    expected_length_of_interview_minutes: g.loi,
    completes_goal: g.completesGoal,
    fielding_specification: { start_at: g.startAt, end_at: g.endAt },
    step_days: 0,
    ...(g.cpi ? { cost_per_interview: { value: g.cpi.toFixed(2), currency_code: g.currency } } : {}),
  };
}

/* ------------------------------ locales ------------------------------ */
export type CintLocale = { code: string; name: string; country: string | null };

/** Cint locales ("<lang>_<country>"), cached for a day. */
export async function cintLocales(prisma: any, cfg: CintConfig): Promise<CintLocale[]> {
  const cached = await readSetting<{ at: number; list: CintLocale[] }>(prisma, "cint_locales");
  if (cached && Date.now() - cached.at < 24 * 3600 * 1000 && cached.list?.length) return cached.list;
  const r = await cintApi(prisma, cfg, "GET", "/locales");
  if (r.status >= 400) throw new CintError(cintErrorText(r.body, r.status), r.status, r.body);
  const list = parseLocales(r.body);
  if (list.length) await writeSetting(prisma, "cint_locales", { at: Date.now(), list });
  return list;
}

/** Cint: { locales: [{ country: { code, name }, languages: [{ code, name }] }] } -> flat list. */
export function parseLocales(body: any): CintLocale[] {
  let raw: any[] = [];
  if (Array.isArray(body)) raw = body;
  else if (body && typeof body === "object") {
    for (const k of ["locales", "data", "items", "results"]) if (Array.isArray(body[k])) { raw = body[k]; break; }
  }
  const list: CintLocale[] = [];
  for (const l of raw) {
    const cc = String(l?.country?.code ?? l?.country_code ?? "").toLowerCase();
    const cname = String(l?.country?.name ?? "");
    if (Array.isArray(l?.languages) && cc) {
      for (const lang of l.languages) {
        const lc = String(lang?.code ?? "").toLowerCase();
        if (lc) list.push({ code: `${lc}_${cc}`, name: `${cname} - ${lang?.name ?? lc}`, country: cc.toUpperCase() });
      }
    } else {
      const code = String(l?.code ?? l?.locale ?? "");
      if (code) list.push({ code, name: String(l?.name ?? code), country: cc ? cc.toUpperCase() : null });
    }
  }
  return list.sort((a, b) => a.name.localeCompare(b.name));
}

/** Locale for a country in the project's language (3-letter, e.g. "eng"), else English, else the first. */
export function pickLocale(list: CintLocale[], countryCode: string, languageCode?: string | null): string | null {
  const cc = String(countryCode || "").toLowerCase() === "uk" ? "gb" : String(countryCode || "").toLowerCase();
  const inCountry = list.filter((l) => l.code.toLowerCase().endsWith(`_${cc}`));
  if (!inCountry.length) return null;
  const lang = String(languageCode || "").toLowerCase().slice(0, 3);
  return (
    inCountry.find((l) => lang && l.code.toLowerCase().startsWith(`${lang}_`))?.code ||
    inCountry.find((l) => l.code.toLowerCase().startsWith("eng_"))?.code ||
    inCountry[0].code
  );
}

/** A money object from Cint ({ value, currency_code, currency_scale? }) as text. */
export function moneyText(m: any): string | null {
  if (!m || m.value == null) return null;
  let v = Number(m.value);
  if (m.currency_scale != null && Number.isFinite(Number(m.currency_scale)) && Number.isInteger(v) && Number(m.currency_scale) > 0 && !String(m.value).includes(".")) {
    v = v / Math.pow(10, Number(m.currency_scale));
  }
  return `${Number.isFinite(v) ? v.toFixed(2) : m.value} ${m.currency_code || ""}`.trim();
}
