// Our pre-screener -> Cint target group profiling.
//
// Cint's profile library (questions-translation) uses the same question names as our
// standard qualifications (both follow the Lucid names: STANDARD_PETS, STANDARD_INDUSTRY ...);
// a few core ones drop the prefix (AGE, GENDER, ZIP, STATE, REGION, HISPANIC, ETHNICITY, MSA, DMA).
// A question is sent only when it actually restricts who qualifies, and only when every
// qualifying answer can be matched to a Cint answer: otherwise Cint could exclude people we
// accept, so that question stays on our pre-screener alone.

import { cintApi, cintErrorText, readSetting, writeSetting, type CintConfig } from "./index";

export type CintProfileDef = {
  name: string;
  qid: number;
  kind: "range" | "selection" | "open_ended";
  min?: number | null;
  max?: number | null;
  targets: { t: string; o: string }[];
};

export type OurOption = { label?: string | null; value?: string | null; enabled?: boolean | null; validate?: boolean | null };
export type OurQuestion = {
  title: string;
  controlType: string; // RADIO | DROPDOWN | CHECKBOX | TEXT
  textType?: string | null;
  textMinLength?: number | null;
  textMaxLength?: number | null;
  options: OurOption[];
};

export type CintProfile = {
  object: "regular";
  question_id: number;
  quotas_enabled: boolean;
  targets: { text: string; conditions: any[]; quota: { completes_goal_percentage: number } }[];
};

export type MappedCriteria = { profiles: CintProfile[]; sent: string[]; skipped: { name: string; why: string }[] };

/** Cint's profile library -> compact definitions. */
export function parseProfileLibrary(body: any): CintProfileDef[] {
  const list: any[] = Array.isArray(body?.profiles) ? body.profiles : Array.isArray(body) ? body : [];
  const out: CintProfileDef[] = [];
  for (const p of list) {
    if (p?.object !== "regular") continue;
    const targets: any[] = Array.isArray(p?.targets) ? p.targets : [];
    const c0 = targets[0]?.conditions?.[0];
    const qid = Number(c0?.question_id);
    const kind = c0?.object;
    if (!p?.name || !Number.isFinite(qid) || !["range", "selection", "open_ended"].includes(kind)) continue;
    out.push({
      name: String(p.name),
      qid,
      kind,
      min: p?.constraints?.minimum ?? null,
      max: p?.constraints?.maximum ?? null,
      targets:
        kind === "selection"
          ? targets
              .map((t) => ({ t: String(t?.text ?? ""), o: String(t?.conditions?.[0]?.option ?? "") }))
              .filter((t) => t.o !== "")
          : [],
    });
  }
  return out;
}

/** Cint's profile library for a locale, cached a day. */
export async function cintProfileLibrary(prisma: any, cfg: CintConfig, locale: string): Promise<CintProfileDef[]> {
  const key = `cint_q:${locale}`;
  const cached = await readSetting<{ at: number; list: CintProfileDef[] }>(prisma, key);
  if (cached && Date.now() - cached.at < 24 * 3600 * 1000 && cached.list?.length) return cached.list;
  const r = await cintApi(
    prisma,
    cfg,
    "GET",
    `/demand/accounts/${encodeURIComponent(cfg.accountId)}/questions-translation?locale=${encodeURIComponent(locale)}`
  );
  if (r.status >= 400) throw new Error(cintErrorText(r.body, r.status));
  const list = parseProfileLibrary(r.body);
  if (list.length) await writeSetting(prisma, key, { at: Date.now(), list });
  return list;
}

// our name (without "STANDARD_") -> Cint's name, where they differ (Cint's Standard Qualifications list)
const ALIASES: Record<string, string> = {
  ZIPCODE: "ZIP",
  POSTAL_CODE: "ZIP",
  POSTCODE: "ZIP",
  KIDS: "KIDS_STANDARD",
  CAR_MODEL_US: "CAR_MODEL_US_STANDARD",
  GAMING_PLATFORM: "STANDARD_GAMING_PLATFORMS",
  GAMING_TYPES: "STANDARD_GAMING_TYPE",
  GAMING_TIME: "STANDARD_GAMING_HOURS",
  GAMING_PLAY: "STANDARD_GAMING_PARTNERS",
  GAMING_DEVICES: "STANDARD_GAMING_DEVICE",
  GAMING_PURCHASES: "STANDARD_GAMING_PURCHASE",
  GAMING_LIVE: "STANDARD_GAMING_ONLINE",
};

// answers worded differently in our library and Cint's (compared without spaces)
const ANSWER_ALIASES: Record<string, string> = {
  yesforbothbusinessandpersonal: "yesforboth",
};

/** Our question name -> Cint profile (exact name, else without "STANDARD_", else alias). */
export function findProfile(lib: CintProfileDef[], title: string): CintProfileDef | null {
  const t = String(title || "").trim().toUpperCase();
  if (!t) return null;
  const byName = new Map(lib.map((p) => [p.name.toUpperCase(), p]));
  const bare = t.replace(/^STANDARD_/, "");
  return byName.get(t) || byName.get(bare) || byName.get(ALIASES[bare] || "") || null;
}

/** Text for matching answers: case, punctuation and "&"/"and" don't matter. */
export function normAnswer(s: unknown): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim();
}

/** "18-24" -> [18,24]; "65+" / "65 or older" -> [65,99]; "Under 18" -> [13,17]. */
export function ageRange(s: unknown): [number, number] | null {
  const t = String(s ?? "").toLowerCase();
  let m = /(\d{1,3})\s*(?:-|–|to)\s*(\d{1,3})/.exec(t);
  if (m) return [Number(m[1]), Number(m[2])];
  m = /(\d{1,3})\s*(?:\+|or (?:older|over|above|more)|and (?:older|over|above))/.exec(t);
  if (m) return [Number(m[1]), 99];
  m = /(?:under|below|less than|younger than)\s*(\d{1,3})/.exec(t);
  if (m) return [13, Number(m[1]) - 1];
  m = /^\s*(\d{1,3})\s*$/.exec(t);
  if (m) return [Number(m[1]), Number(m[1])];
  return null;
}

/** Touching or overlapping ranges joined: [18,24]+[25,34] -> [18,34]. */
export function mergeRanges(rs: [number, number][]): [number, number][] {
  const s = [...rs].sort((a, b) => a[0] - b[0]);
  const out: [number, number][] = [];
  for (const r of s) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1] + 1) last[1] = Math.max(last[1], r[1]);
    else out.push([r[0], r[1]]);
  }
  return out;
}

/** Equal shares of 100 (quotas are off; Cint still wants the shares). */
function shares(n: number): number[] {
  const base = Math.floor(100 / n);
  return Array.from({ length: n }, (_, i) => (i === 0 ? 100 - base * (n - 1) : base));
}

function profileOf(qid: number, targets: { text: string; conditions: any[] }[]): CintProfile {
  const pct = shares(targets.length);
  return {
    object: "regular",
    question_id: qid,
    quotas_enabled: false,
    targets: targets.map((t, i) => ({ ...t, quota: { completes_goal_percentage: pct[i] } })),
  };
}

const ZIP_RE = /^[A-Za-z0-9][A-Za-z0-9 -]{1,9}$/;

/** Our pre-screener questions -> Cint profiles. */
export type OurQuota = { question: string; answer: string; target: number };

/** Quota shares for a profile's targets, when every target has a quota; else null (quotas off). */
function quotaShares(targetAnswers: string[][], quotas: OurQuota[], title: string): number[] | null {
  const mine = quotas.filter((q) => q.question.trim().toUpperCase() === title.trim().toUpperCase() && q.target > 0);
  if (!mine.length) return null;
  const by = new Map(mine.map((q) => [normAnswer(q.answer), q.target]));
  const counts = targetAnswers.map((answers) => answers.reduce((s, a) => s + (by.get(normAnswer(a)) || 0), 0));
  if (counts.some((c) => !(c > 0))) return null;
  const total = counts.reduce((a, b) => a + b, 0);
  const pct = counts.map((c) => Math.max(1, Math.floor((c / total) * 100)));
  let diff = 100 - pct.reduce((a, b) => a + b, 0);
  for (let i = 0; diff !== 0 && i < pct.length * 100; i++) {
    const k = i % pct.length;
    if (diff > 0) { pct[k]++; diff--; } else if (pct[k] > 1) { pct[k]--; diff++; }
  }
  return pct;
}

export function mapQualifications(lib: CintProfileDef[], questions: OurQuestion[], quotas: OurQuota[] = []): MappedCriteria {
  const profiles: CintProfile[] = [];
  const sent: string[] = [];
  const skipped: { name: string; why: string }[] = [];
  const used = new Set<number>();

  for (const q of questions) {
    const name = q.title;
    const def = findProfile(lib, name);
    if (!def) {
      skipped.push({ name, why: "no matching Cint question" });
      continue;
    }
    if (used.has(def.qid)) continue;
    const ctl = String(q.controlType || "").toUpperCase();
    const opts = (q.options || []).filter((o) => o.enabled !== false);

    // ---- ZIP / postal list ----
    if (def.kind === "open_ended") {
      const isZip = String(q.textType || "").toUpperCase() === "ZIPCODE";
      const values = isZip
        ? Array.from(new Set((q.options || []).map((o) => String(o.value ?? o.label ?? "").trim().toUpperCase()).filter((v) => ZIP_RE.test(v))))
        : [];
      if (!values.length) {
        skipped.push({ name, why: "no list set (everyone qualifies)" });
        continue;
      }
      profiles.push(
        profileOf(def.qid, [
          {
            text: `${values.length} codes`,
            conditions: [{ object: "open_ended", question_id: def.qid, allow_all_values: false, open_ended_values: values }],
          },
        ])
      );
      sent.push(`${name} (${values.length})`);
      used.add(def.qid);
      continue;
    }

    // ---- numeric range (age) ----
    if (def.kind === "range") {
      let ranges: [number, number][] = [];
      if (ctl === "TEXT") {
        const lo = Number(q.textMinLength || 0);
        const hi = Number(q.textMaxLength || 0);
        if (lo || hi) ranges = [[lo || 18, hi || 99]];
      } else {
        const allowed = opts.filter((o) => o.validate);
        if (allowed.length && allowed.length < opts.length) {
          const rs = allowed.map((o) => ageRange(o.value) || ageRange(o.label));
          if (rs.some((r) => !r)) {
            skipped.push({ name, why: "an answer couldn't be read as an age range" });
            continue;
          }
          ranges = mergeRanges(rs as [number, number][]);
        }
      }
      const lo0 = Number(def.min ?? 13);
      const hi0 = Number(def.max ?? 99);
      ranges = ranges
        .map(([a, b]) => [Math.max(a, lo0), Math.min(b, hi0)] as [number, number])
        .filter(([a, b]) => a <= b);
      if (!ranges.length) {
        skipped.push({ name, why: "no restriction" });
        continue;
      }
      profiles.push(
        profileOf(
          def.qid,
          ranges.map(([a, b]) => ({ text: `${a}-${b}`, conditions: [{ object: "range", question_id: def.qid, min: a, max: b }] }))
        )
      );
      sent.push(`${name} (${ranges.map(([a, b]) => `${a}-${b}`).join(", ")})`);
      used.add(def.qid);
      continue;
    }

    // ---- single / multi choice ----
    if (ctl === "TEXT") {
      skipped.push({ name, why: "text answer, Cint question is a choice" });
      continue;
    }
    const allowed = opts.filter((o) => o.validate);
    if (!allowed.length || allowed.length === opts.length) {
      skipped.push({ name, why: "no restriction" });
      continue;
    }
    const byText = new Map<string, { t: string; o: string }>();
    const tight = (x: unknown) => normAnswer(x).replace(/ /g, "");
    for (const t of def.targets) {
      byText.set(normAnswer(t.t), t);
      byText.set(tight(t.t), t);
    }
    const look = (x: unknown) => byText.get(normAnswer(x)) || byText.get(tight(x)) || byText.get(ANSWER_ALIASES[tight(x)] || "\u0000");
    const byCode = new Map(def.targets.map((t) => [t.o, t]));
    const hits: { t: string; o: string }[] = [];
    const missing: string[] = [];
    for (const o of allowed) {
      const hit =
        look(o.label) || look(o.value) || byCode.get(String(o.value ?? "").trim()) || null;
      if (hit) {
        if (!hits.some((h) => h.o === hit.o)) hits.push(hit);
      } else missing.push(String(o.label || o.value || ""));
    }
    if (missing.length) {
      skipped.push({ name, why: `answers not on Cint: ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : ""}` });
      continue;
    }
    if (hits.length >= def.targets.length) {
      skipped.push({ name, why: "no restriction on Cint's answers" });
      continue;
    }
    // which of our answers landed on each Cint answer (for quotas)
    const answersFor = hits.map((h) =>
      allowed.filter((o) => (look(o.label) || look(o.value) || byCode.get(String(o.value ?? "").trim()))?.o === h.o).map((o) => String(o.label || o.value || ""))
    );
    const pct = quotaShares(answersFor, quotas, name);
    const prof = profileOf(
      def.qid,
      hits.map((h) => ({ text: h.t, conditions: [{ object: "selection", question_id: def.qid, option: h.o }] }))
    );
    if (pct) {
      (prof as any).quotas_enabled = true;
      prof.targets.forEach((t, i) => (t.quota.completes_goal_percentage = pct[i]));
    }
    profiles.push(prof);
    sent.push(`${name} (${hits.length} of ${def.targets.length}${pct ? ", with quotas" : ""})`);
    used.add(def.qid);
  }
  return { profiles, sent, skipped };
}


/**
 * The project's Desktop / Mobile / Tablet switches as Cint device qualifications
 * (Cint's guide: desktop only = MS_is_mobile false; phones only = MS_is_mobile true + MS_is_tablet false; ...).
 */
export function mapDevices(
  lib: CintProfileDef[],
  d: { desktop?: boolean | null; mobile?: boolean | null; tablet?: boolean | null }
): MappedCriteria {
  const desk = d.desktop !== false, mob = d.mobile !== false, tab = d.tablet !== false;
  const out: MappedCriteria = { profiles: [], sent: [], skipped: [] };
  if ((desk && mob && tab) || (!desk && !mob && !tab)) return out;
  const isMobile = lib.find((p) => p.name === "MS_is_mobile" && p.kind === "selection");
  const isTablet = lib.find((p) => p.name === "MS_is_tablet" && p.kind === "selection");
  const cond = (p: CintProfileDef | undefined, v: boolean) => {
    const t = p?.targets.find((x) => x.o.toLowerCase() === String(v));
    return p && t ? profileOf(p.qid, [{ text: t.t, conditions: [{ object: "selection", question_id: p.qid, option: t.o }] }]) : null;
  };
  let want: [CintProfileDef | undefined, boolean][] = [];
  let label = "";
  if (desk && !mob && !tab) { want = [[isMobile, false]]; label = "desktop only"; }
  else if (!desk && mob && tab) { want = [[isMobile, true]]; label = "mobile and tablet"; }
  else if (!desk && mob && !tab) { want = [[isMobile, true], [isTablet, false]]; label = "mobile only"; }
  else if (!desk && !mob && tab) { want = [[isTablet, true]]; label = "tablet only"; }
  else if (desk && mob && !tab) { want = [[isTablet, false]]; label = "no tablets"; }
  else {
    out.skipped.push({ name: "DEVICES", why: "desktop and tablet without mobile can't be set on Cint" });
    return out;
  }
  const profs = want.map(([p, v]) => cond(p, v));
  if (profs.some((p) => !p)) {
    out.skipped.push({ name: "DEVICES", why: "Cint's device questions weren't found" });
    return out;
  }
  out.profiles = profs as CintProfile[];
  out.sent.push(`DEVICES (${label})`);
  return out;
}
