// FILE: src/lib/api-module/router.ts
//
// Router rules, copied from the PanelIQ sample manager:
//   - fixed 13-question router pre-screener per country-language
//   - never route to a survey under US$0.50 CPI
//   - order: 1) full match  2) only age & gender match  3) only age matches
//            4) closest match
//   - within each step traffic is spread evenly: the qualifying survey with
//     the fewest respondents in the last 24 hours goes first
//   - in fallbacks the client's own screener judges the rest
//
// Pure functions only (no database), so they are unit tested.

import type { RefQuestionAnswerRow } from "@/lib/providers/toluna";
import { TOLUNA_AGE_ANSWER_MAP } from "@/lib/providers/toluna";
import type { TargetingRules } from "./targeting";

export const MIN_ROUTER_CPI = 0.5;

export const TOLUNA_GENDER_QID = "1001007";
export const TOLUNA_AGE_QID = "1001538";

/** Toluna countries and the router locale (language-country) for each. */
export const TOLUNA_LOCALES: Record<string, string> = {
  US: "ENG-US",
  CA: "ENG-CA",
  GB: "ENG-GB",
  IN: "ENG-IN",
  BR: "POR-BR",
  AU: "ENG-AU",
  ES: "SPA-ES",
  MX: "SPA-MX",
  FR: "FRA-FR",
  DE: "DEU-DE",
};

export function localeToCountry(locale: string): string {
  const m = /^[A-Z]{3}-([A-Z]{2})$/.exec(String(locale || "").trim().toUpperCase());
  return m ? m[1] : "";
}

export type SlotKey =
  | "age"
  | "gender"
  | "region"
  | "state"
  | "education"
  | "income"
  | "ethnicity"
  | "employment"
  | "job_title"
  | "industry"
  | "revenue"
  | "department"
  | "decision_maker";

export type SlotDef = {
  slot: number;
  key: SlotKey;
  label: string;
  shownTo: "all" | "employed";
  /** how to find the matching client (Toluna) question */
  fixedQuestionId?: string;
  /** tried in order; the first pattern that finds a question wins */
  patterns?: RegExp[];
  exclude?: RegExp;
};

/** never use questions about someone else, or health/car/household look-alikes */
const ALWAYS_EXCLUDE = /main salary|care provider|member - |child|parent|partner|spouse|car |vehicle|household decision|\bhh\b|mobile phone|financial decision/i;

export const ROUTER_SLOTS: SlotDef[] = [
  { slot: 1, key: "age", label: "Age", shownTo: "all", fixedQuestionId: TOLUNA_AGE_QID },
  { slot: 2, key: "gender", label: "Gender", shownTo: "all", fixedQuestionId: TOLUNA_GENDER_QID },
  { slot: 3, key: "region", label: "Region", shownTo: "all",
    patterns: [/^macro regions?$/i, /^regions?$/i, /\bregions?\b|nuts/i, /^divisions?$/i],
    exclude: /sub.?region|work|health|medical/i },
  { slot: 4, key: "state", label: "State", shownTo: "all",
    patterns: [/^states?$/i, /^provinces?$/i, /\bstates?\b|provinces?|count(y|ies)/i],
    exclude: /employ|marital|status|united states/i },
  { slot: 5, key: "education", label: "Education", shownTo: "all",
    patterns: [/^education( level)?$/i, /educat/i] },
  { slot: 6, key: "income", label: "Income", shownTo: "all",
    patterns: [/annual household income/i, /household income/i, /income/i],
    exclude: /currency/i },
  { slot: 7, key: "ethnicity", label: "Ethnicity", shownTo: "all",
    patterns: [/^ethnicity$/i, /^race and ethnicity$/i, /^race$/i, /ethnic|race/i],
    exclude: /heritage|accultur|dominance|language/i },
  { slot: 8, key: "employment", label: "Employment status", shownTo: "all",
    patterns: [/^employment status$/i, /employment|work.*status/i],
    exclude: /company|employees|position|self/i },
  { slot: 9, key: "job_title", label: "Job title", shownTo: "employed",
    patterns: [/^employment position$/i, /^work position$/i, /job ?title|job level|seniority|position/i] },
  { slot: 10, key: "industry", label: "Industry", shownTo: "employed",
    patterns: [/^company industry$/i, /industry|sector/i] },
  { slot: 11, key: "revenue", label: "Revenue", shownTo: "employed",
    patterns: [/company .*revenue/i, /revenue|turnover/i] },
  { slot: 12, key: "department", label: "Department", shownTo: "employed",
    patterns: [/^work department$/i, /department|job function/i] },
  { slot: 13, key: "decision_maker", label: "Decision maker in department", shownTo: "employed",
    patterns: [/^decision making authority areas$/i, /decision making authority|b2b decision|purchasing authority|it decision/i] },
];

export type RouterOption = { id: string; label: string };

export type BuiltQuestion = {
  slot: number;
  slotKey: SlotKey;
  providerQuestionId: string | null;
  providerName: string | null;
  questionText: string | null;
  controlType: "number" | "single" | "multi";
  options: RouterOption[];
  shownTo: "all" | "employed";
  available: boolean;
};

const AGE_BANDS: RouterOption[] = Object.entries(TOLUNA_AGE_ANSWER_MAP).map(([id, label]) => ({
  id,
  label,
}));

function rowName(r: RefQuestionAnswerRow) {
  return `${r.InternalName || ""} ${r.TranslatedQuestion?.DisplayNameTranslation || ""}`;
}

function rowOptions(r: RefQuestionAnswerRow): RouterOption[] {
  return (Array.isArray(r.TranslatedAnswers) ? r.TranslatedAnswers : [])
    .map((a) => ({
      id: String(a.AnswerID ?? "").trim(),
      label: String(a.Translation ?? a.AnswerInternalName ?? "").trim(),
    }))
    .filter((o) => o.id && o.label);
}

/** Toluna questions where a person can pick several answers. */
const MULTI_PATTERN = /decision making|authority|influence|select all/i;

/**
 * Builds the 13 router questions for one country from Toluna's reference
 * data. `overrides` lets an admin pin a slot to a specific Toluna question.
 */
export function buildRouterQuestions(
  rows: RefQuestionAnswerRow[],
  overrides: Partial<Record<SlotKey, string>> = {}
): BuiltQuestion[] {
  const usable = rows.filter(
    (r) => r.TranslatedQuestion?.QuestionID != null && rowOptions(r).length > 0
  );
  const byId = new Map(usable.map((r) => [String(r.TranslatedQuestion!.QuestionID), r]));
  const used = new Set<string>();

  return ROUTER_SLOTS.map((def): BuiltQuestion => {
    if (def.key === "age") {
      const ageRow = byId.get(TOLUNA_AGE_QID);
      return {
        slot: def.slot,
        slotKey: def.key,
        providerQuestionId: TOLUNA_AGE_QID,
        providerName: ageRow?.InternalName || "AGE",
        questionText: "What is your age?",
        controlType: "number",
        options: AGE_BANDS,
        shownTo: def.shownTo,
        available: true,
      };
    }

    let row: RefQuestionAnswerRow | undefined;
    const pinned = overrides[def.key];
    if (pinned) row = byId.get(String(pinned));
    if (!row && def.fixedQuestionId) row = byId.get(def.fixedQuestionId);
    for (const pattern of def.patterns ?? []) {
      if (row) break;
      row = usable.find((r) => {
        const id = String(r.TranslatedQuestion!.QuestionID);
        const name = r.InternalName || r.TranslatedQuestion?.DisplayNameTranslation || "";
        return (
          !used.has(id) &&
          pattern.test(name) &&
          !ALWAYS_EXCLUDE.test(name) &&
          !(def.exclude && def.exclude.test(name))
        );
      });
    }

    if (!row) {
      return {
        slot: def.slot,
        slotKey: def.key,
        providerQuestionId: null,
        providerName: null,
        questionText: null,
        controlType: "single",
        options: [],
        shownTo: def.shownTo,
        available: false,
      };
    }

    const id = String(row.TranslatedQuestion!.QuestionID);
    used.add(id);
    const text = String(row.TranslatedQuestion?.DisplayNameTranslation || def.label).trim();

    return {
      slot: def.slot,
      slotKey: def.key,
      providerQuestionId: id,
      providerName: row.InternalName || null,
      questionText: text,
      controlType: MULTI_PATTERN.test(rowName(row)) ? "multi" : "single",
      options: rowOptions(row),
      shownTo: def.shownTo,
      available: true,
    };
  });
}

// ----------------------------------------------------------------- respondents

export type RespondentProfile = {
  age: number | null;
  /** provider question id -> answer ids */
  answers: Record<string, string[]>;
};

/** Toluna age band id(s) for an age in years. */
export function ageBandIds(age: number): string[] {
  const out: string[] = [];
  for (const [id, label] of Object.entries(TOLUNA_AGE_ANSWER_MAP)) {
    const m = /^(\d+)\s*-\s*(\d+)$/.exec(label);
    if (m && age >= Number(m[1]) && age <= Number(m[2])) out.push(id);
    else if (/and older/i.test(label) && age >= parseInt(label, 10)) out.push(id);
  }
  return out;
}

const EMPLOYED = /full|part|self|employ|work|freelance|contract/i;
const NOT_EMPLOYED = /unemploy|not employ|not work|retire|student|homemaker|home ?maker|disab|looking/i;

export function isEmployedLabel(label: string) {
  return EMPLOYED.test(label) && !NOT_EMPLOYED.test(label);
}

function ageMatches(age: number, answerIds: string[], answerValues: string[]): boolean {
  if (answerValues.length > 0) {
    for (const v of answerValues) {
      const range = /^(\d+)\s*-\s*(\d+)$/.exec(v);
      if (range && age >= Number(range[1]) && age <= Number(range[2])) return true;
      if (/^\d+$/.test(v) && Number(v) === age) return true;
    }
    if (answerIds.length === 0) return false;
  }
  const bands = ageBandIds(age);
  return answerIds.some((id) => bands.includes(id));
}

type CondKind = "age" | "gender" | "other";

function kindOf(questionId: string): CondKind {
  if (questionId === TOLUNA_AGE_QID) return "age";
  if (questionId === TOLUNA_GENDER_QID) return "gender";
  return "other";
}

/** true = matches, false = does not, null = we did not ask it (client screens it). */
function evalCondition(
  c: { questionId: string; answerIds: string[]; answerValues: string[] },
  r: RespondentProfile
): boolean | null {
  if (c.questionId === TOLUNA_AGE_QID) {
    return r.age == null ? null : ageMatches(r.age, c.answerIds, c.answerValues);
  }
  const given = r.answers[c.questionId];
  if (!given || given.length === 0) return null;
  if (c.answerIds.length === 0) return null;
  return c.answerIds.some((id) => given.includes(id));
}

export type MatchLevel = "FULL" | "AGE_GENDER" | "AGE" | "CLOSEST";
export const LEVEL_ORDER: MatchLevel[] = ["FULL", "AGE_GENDER", "AGE", "CLOSEST"];

function scopeFor(level: MatchLevel): CondKind[] {
  if (level === "FULL") return ["age", "gender", "other"];
  if (level === "AGE_GENDER") return ["age", "gender"];
  if (level === "AGE") return ["age"];
  return [];
}

/**
 * Best match level for one survey, plus a closeness score (more matching
 * answers = closer) used for the "closest match" step.
 * Returns level null when every quota cell is already full.
 */
export function matchSurvey(
  rules: TargetingRules,
  r: RespondentProfile
): { level: MatchLevel | null; score: number } {
  const layers = rules.layers.filter((l) => l.subQuotas.length > 0);
  let score = 0;

  for (const layer of layers) {
    if (!layer.subQuotas.some((s) => s.open)) return { level: null, score: 0 };
    let best = -Infinity;
    for (const sub of layer.subQuotas) {
      if (!sub.open) continue;
      let s = 0;
      for (const c of sub.conditions) {
        const v = evalCondition(c, r);
        if (v === true) s += 1;
        else if (v === false) s -= 1;
      }
      best = Math.max(best, s);
    }
    score += best === -Infinity ? 0 : best;
  }

  for (const level of LEVEL_ORDER) {
    if (level === "CLOSEST") return { level, score };
    const scope = scopeFor(level);
    const ok = layers.every((layer) =>
      layer.subQuotas.some(
        (sub) =>
          sub.open &&
          sub.conditions.every(
            (c) => !scope.includes(kindOf(c.questionId)) || evalCondition(c, r) !== false
          )
      )
    );
    if (ok) return { level, score };
  }

  return { level: "CLOSEST", score };
}

export type RouterCandidate = {
  projectId: string;
  projectCode: string;
  cpi: number;
  rules: TargetingRules;
  mobile: boolean;
  tablet: boolean;
  desktop: boolean;
  /** respondents routed to this survey in the last 24 hours */
  recent24h: number;
};

export type Device = "mobile" | "tablet" | "desktop";

export function detectDevice(userAgent: string): Device {
  const ua = String(userAgent || "");
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

/**
 * Picks the survey for a respondent. Candidates must already exclude surveys
 * this respondent tried before.
 */
export function pickSurvey(
  candidates: RouterCandidate[],
  r: RespondentProfile,
  device: Device
): { candidate: RouterCandidate; level: MatchLevel } | null {
  const eligible = candidates.filter(
    (c) => c.cpi >= MIN_ROUTER_CPI && c[device] !== false
  );

  const scored = eligible
    .map((c) => ({ c, ...matchSurvey(c.rules, r) }))
    .filter((x) => x.level !== null) as Array<{
    c: RouterCandidate;
    level: MatchLevel;
    score: number;
  }>;

  for (const level of LEVEL_ORDER) {
    let pool = scored.filter((x) => x.level === level);
    if (level === "CLOSEST" && pool.length > 0) {
      const top = Math.max(...pool.map((x) => x.score));
      pool = pool.filter((x) => x.score === top);
    }
    if (pool.length === 0) continue;

    // spread evenly: fewest respondents in the last 24h first; tie -> higher CPI
    pool.sort((a, b) => a.c.recent24h - b.c.recent24h || b.c.cpi - a.c.cpi);
    return { candidate: pool[0].c, level };
  }

  return null;
}

/** Approximate birth date (YYYY-MM-DD) for an age, for the client member profile. */
export function birthDateForAge(age: number, today = new Date()): string {
  const d = new Date(Date.UTC(today.getUTCFullYear() - age, today.getUTCMonth(), 1));
  d.setUTCMonth(d.getUTCMonth() - 6);
  return d.toISOString().slice(0, 10);
}

export function randomKey(len = 12): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(len);
  globalThis.crypto.getRandomValues(bytes);
  let s = "";
  for (let i = 0; i < len; i++) s += abc[bytes[i] % abc.length];
  return s;
}
