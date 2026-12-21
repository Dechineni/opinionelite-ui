// FILE: src/lib/csec/index.ts
// CSEC (socio-economic class) for the client link: CSEC=<code>.
// Source: BASES_Standard_Demo_Definitions_With_Labels.xlsx, each country sheet's CSEC section.
// Clicking CSEC on a project adds the country's questions to the pre-screener
// (titles CSEC_<country>_<key>); the respondent's answers are turned into the
// country's CSEC code and added to the client link.
import { SHEET_QUESTIONS } from "./sheet-questions";

export type CsecOption = { value: string; en: string; local?: string; points?: number };
export type CsecQuestion = {
  key: string;
  /** GRID: options are the rows, grid.columns the answer for each row; stored as a CHECKBOX
   *  question whose answer is one "row=column" value per row */
  type: "RADIO" | "CHECKBOX" | "GRID";
  en: string;
  local?: string;
  options: CsecOption[];
  grid?: { columns: { value: string; en: string; local?: string }[]; points?: Record<string, number[]> };
};

/** "1=3" -> { row: "1", col: "3" } */
export function parseGridValue(v: string): { row: string; col: string } | null {
  const m = /^([^=]+)=(.+)$/.exec(String(v || ""));
  return m ? { row: m[1], col: m[2] } : null;
}
export type CsecClass = { code: string; label: string };
/** question key -> selected option values */
export type CsecAnswers = Record<string, string[]>;
export type CsecCountry = {
  code: string;
  name: string;
  /** project language codes that get the local-language text */
  localLangs: string[];
  classes: CsecClass[];
  questions: CsecQuestion[];
  /** CSEC code for these answers, or null when it can't be worked out */
  compute: (a: CsecAnswers) => string | null;
};

/* ------------------------------ helpers ------------------------------ */
const sheet = (cc: string, key: string, type: "RADIO" | "CHECKBOX" = "RADIO"): CsecQuestion => {
  const q = SHEET_QUESTIONS[cc]?.[key];
  if (!q) throw new Error(`CSEC: no sheet question ${cc}/${key}`);
  return { key, type, en: q.en, local: q.local, options: q.options.map((o) => ({ ...o })) };
};
const classes = (labels: string[]): CsecClass[] => labels.map((label, i) => ({ code: String(i + 1), label }));
const one = (a: CsecAnswers, key: string): string | null => {
  const v = a[key];
  return Array.isArray(v) && v.length ? String(v[0]) : null;
};
/** points of the chosen option(s); null when the question is unanswered */
function points(q: CsecQuestion, a: CsecAnswers, override?: Record<string, number>): number | null {
  const picked = a[q.key];
  if (!Array.isArray(picked) || picked.length === 0) return null;
  let sum = 0;
  if (q.type === "GRID") {
    // every row needs an answer; points per row from grid.points[row][column index]
    const byRow = new Map<string, string>();
    for (const v of picked) {
      const g = parseGridValue(v);
      if (g) byRow.set(g.row, g.col);
    }
    for (const o of q.options) {
      const col = byRow.get(o.value);
      if (col == null) return null;
      const ci = (q.grid?.columns || []).findIndex((c) => c.value === col);
      if (ci < 0) return null;
      sum += q.grid?.points?.[o.value]?.[ci] ?? 0;
    }
    return sum;
  }
  for (const v of picked) {
    const o = q.options.find((x) => x.value === String(v));
    if (!o) continue;
    sum += override?.[o.value] ?? o.points ?? 0;
  }
  return sum;
}
/** total over all questions (each may have a points override); null if any question is unanswered */
function total(qs: CsecQuestion[], a: CsecAnswers, overrides: Record<string, Record<string, number>> = {}): number | null {
  let t = 0;
  for (const q of qs) {
    const p = points(q, a, overrides[q.key]);
    if (p == null) return null;
    t += p;
  }
  return t;
}
/** first band whose minimum the score reaches: [[min, code], ...] from highest to lowest */
function band(score: number | null, bands: [number, string][]): string | null {
  if (score == null) return null;
  for (const [min, code] of bands) if (score >= min) return code;
  return null;
}
const map = (a: CsecAnswers, key: string, m: Record<string, string>): string | null => {
  const v = one(a, key);
  return v != null && m[v] != null ? m[v] : null;
};

/* ------------------------------ India ------------------------------ */
// Occupation (CDQ4 1-12) x education of main earner (CDQ3 1-8), SEC grid from the India sheet.
const IN_GRID: string[][] = [
  ["E2", "E2", "E2", "E1", "D", "D", "D", "D"], // 1 Unskilled worker
  ["E2", "E1", "E1", "D", "C", "C", "B2", "B2"], // 2 Skilled worker
  ["E2", "D", "D", "D", "C", "C", "B2", "B2"], // 3 Petty trader
  ["D", "D", "D", "C", "B2", "B1", "A2", "A2"], // 4 Shop owner
  ["D", "C", "C", "B2", "B1", "A2", "A2", "A1"], // 5 Businessman, no employees
  ["C", "B2", "B2", "B2", "B1", "A2", "A1", "A1"], // 6 Businessman, 1-9 employees
  ["B1", "B1", "B1", "A2", "A2", "A1", "A1", "A1"], // 7 Businessman, 10+ employees
  ["D", "D", "D", "D", "B2", "B1", "A2", "A1"], // 8 Self-employed professional
  ["D", "D", "D", "D", "C", "B2", "B1", "B1"], // 9 Clerical / salesman
  ["D", "D", "D", "C", "C", "B2", "B1", "A2"], // 10 Supervisory level
  ["C", "C", "C", "C", "B2", "B1", "A2", "A2"], // 11 Officer / executive junior
  ["B1", "B1", "B1", "B1", "B1", "A2", "A1", "A1"], // 12 Officer / executive middle/senior
];
const IN_CODE: Record<string, string> = { A1: "1", A2: "2", B1: "3", B2: "4", C: "5", D: "6", E1: "7", E2: "8" };
export const IN_SEC_GRID = IN_GRID;

/* ------------------------------ Brazil (ABEP) ------------------------------ */
const BR_ITEMS: { key: string; en: string; pt: string; pts: number[] }[] = [
  { key: "MAID", en: "Maids (monthly paid, working at least 5 days a week)", pt: "Empregados domésticos mensalistas", pts: [0, 3, 7, 10, 13] },
  { key: "PC", en: "Personal computer (desktop or laptop)", pt: "Microcomputador (de mesa ou notebook)", pts: [0, 3, 6, 8, 11] },
  { key: "DISHW", en: "Dishwasher", pt: "Máquina de lavar louça", pts: [0, 3, 6, 6, 6] },
  { key: "DVD", en: "DVD player", pt: "Aparelho de DVD", pts: [0, 1, 3, 4, 6] },
  { key: "MICRO", en: "Microwave oven", pt: "Micro-ondas", pts: [0, 2, 4, 4, 4] },
  { key: "MOTO", en: "Motorcycle", pt: "Motocicleta", pts: [0, 1, 3, 3, 3] },
  { key: "DRYER", en: "Clothes dryer", pt: "Secadora de roupa", pts: [0, 2, 2, 2, 2] },
  { key: "BATH", en: "Bathroom", pt: "Banheiro", pts: [0, 3, 7, 10, 14] },
  { key: "CAR", en: "Car", pt: "Automóvel", pts: [0, 3, 5, 8, 11] },
  { key: "FREEZ", en: "Freezer", pt: "Freezer", pts: [0, 2, 4, 6, 6] },
  { key: "WASH", en: "Washing machine", pt: "Máquina de lavar roupa", pts: [0, 2, 3, 5, 5] },
  { key: "FRIDGE", en: "Refrigerator (simple / with freezer)", pt: "Geladeira (simples / duplex)", pts: [0, 2, 3, 5, 5] },
];
const BR_QUESTIONS: CsecQuestion[] = [
  {
    key: "POSS",
    type: "GRID",
    en: "How many of each of the following are there in your home?",
    local: "Quantos de cada um dos itens abaixo há no seu domicílio?",
    options: BR_ITEMS.map((it, i) => ({ value: String(i + 1), en: it.en, local: it.pt })),
    grid: {
      columns: [
        { value: "0", en: "0" },
        { value: "1", en: "1" },
        { value: "2", en: "2" },
        { value: "3", en: "3" },
        { value: "4", en: "4 or more", local: "4 ou mais" },
      ],
      points: Object.fromEntries(BR_ITEMS.map((it, i) => [String(i + 1), it.pts])),
    },
  },
  {
    key: "EDU",
    type: "RADIO",
    en: "What is the education level of the head of the household?",
    local: "Qual é o grau de instrução do chefe da família?",
    options: [
      { value: "1", en: "No schooling / Primary incomplete", local: "Analfabeto / Fundamental I incompleto", points: 0 },
      { value: "2", en: "Primary complete / Secondary incomplete", local: "Fundamental I completo / Fundamental II incompleto", points: 1 },
      { value: "3", en: "Secondary complete / High school incomplete", local: "Fundamental II completo / Médio incompleto", points: 2 },
      { value: "4", en: "High school complete / University incomplete", local: "Médio completo / Superior incompleto", points: 4 },
      { value: "5", en: "University complete", local: "Superior completo", points: 8 },
    ],
  },
];

/* ------------------------------ Turkey ------------------------------ */
// Education of household head (columns) x occupation (rows), "NEW SEC (Pure Online Calibrations)".
const TR_EDU = [
  "Primary school incomplete",
  "Primary school graduate",
  "Secondary school graduate",
  "High school graduate",
  "Vocational high school graduate",
  "College (2-year) graduate",
  "University graduate (open education)",
  "University graduate",
  "Post-graduate",
];
// "" = combination not in the grid -> Unknown
const TR_OCC: { en: string; row: string[] }[] = [
  { en: "Unemployed - not working at the moment - no side income - gets state support", row: ["E", "E", "D", "D", "D", "C2", "C2", "C2", "C2"] },
  { en: "Unemployed - not working at the moment - gets regular side income", row: ["D", "D", "C2", "C2", "C2", "C1", "C1", "C1", "C1"] },
  { en: "Housewife - no side income - gets state support", row: ["E", "E", "D", "D", "D", "C2", "C2", "C2", "C2"] },
  { en: "Housewife - has regular side income", row: ["D", "D", "C2", "C2", "C2", "C1", "C1", "C1", "C1"] },
  { en: "Student (has no job getting income)", row: ["", "", "D", "C2", "C2", "C2", "C2", "C2", "C2"] },
  { en: "Worker - has piecework (irregular, works occasionally)", row: ["E", "D", "D", "C2", "C2", "C2", "C1", "C1", "B"] },
  { en: "Worker - has regular work", row: ["D", "C2", "C2", "C1", "C1", "C1", "B", "B", "B"] },
  { en: "Head worker / foreman - has workers working for him/her", row: ["D", "C2", "C2", "C1", "C1", "B", "B", "B", "B"] },
  { en: "Officer / technician / specialist, but not at manager level", row: ["D", "C2", "C2", "C1", "C1", "B", "B", "B", "B"] },
  { en: "Manager (with 1-5 employees)", row: ["C2", "C1", "C1", "C1", "C1", "B", "B", "A", "A"] },
  { en: "Manager (with 6-10 employees)", row: ["C2", "C1", "C1", "C1", "B", "B", "B", "A", "A"] },
  { en: "Manager (with 11-20 employees)", row: ["C1", "C1", "C1", "B", "B", "B", "A", "A", "A"] },
  { en: "Manager (with more than 20 employees)", row: ["C1", "C1", "B", "B", "B", "A", "A", "A", "A"] },
  { en: "Military (specialist, sergeant, officer)", row: ["", "C2", "C2", "C1", "C1", "B", "B", "A", "A"] },
  { en: "Salaried senior qualified specialist (lawyer, doctor, architect, engineer, academic etc.)", row: ["", "", "", "", "", "", "A", "A", "A"] },
  { en: "Farmer (working on own land / with family)", row: ["D", "D", "D", "C2", "C2", "C2", "C1", "B", "B"] },
  { en: "Peddler - self-employed (including freelance), has no office/store", row: ["C2", "C2", "C2", "C1", "C1", "C1", "B", "B", "B"] },
  { en: "Works on own account, has a store/office, artisan (including taxi driver)", row: ["C2", "C1", "C1", "C1", "C1", "B", "B", "A", "A"] },
  { en: "Office/store owner with 1-5 workers (commerce, agriculture, manufacturing, services)", row: ["C2", "C1", "C1", "B", "B", "B", "B", "A", "A"] },
  { en: "Office/store owner with 6-10 workers", row: ["C1", "C1", "C1", "B", "B", "B", "A", "A", "A"] },
  { en: "Office/store owner with 11-20 workers", row: ["C1", "C1", "B", "B", "B", "B", "A", "A", "A"] },
  { en: "Office/store owner with more than 20 workers", row: ["C1", "C1", "B", "B", "B", "A", "A", "A", "A"] },
  { en: "Self-employed qualified specialist (lawyer, engineer, accountant, doctor, pharmacist etc.)", row: ["", "", "", "", "", "", "A", "A", "A"] },
];
const TR_QUESTIONS: CsecQuestion[] = [
  {
    key: "EDU",
    type: "RADIO",
    en: "Which of these best describes the highest level of education of the chief wage earner or head of your household?",
    options: TR_EDU.map((en, i) => ({ value: String(i + 1), en })),
  },
  {
    key: "RET",
    type: "RADIO",
    en: "Is the head of your household retired?",
    options: [
      { value: "1", en: "No" },
      { value: "2", en: "Yes, retired and still working" },
      { value: "3", en: "Yes, retired and not working" },
    ],
  },
  {
    key: "OCC",
    type: "RADIO",
    en: "What is the occupation of the head of your household? If retired, choose the job held before retiring.",
    options: TR_OCC.map((o, i) => ({ value: String(i + 1), en: o.en })),
  },
];
const TR_ORDER = ["A", "B", "C1", "C2", "D", "E"];
const TR_CODE: Record<string, string> = { A: "1", B: "2", C1: "3", C2: "4", D: "5", E: "5" };

/* ------------------------------ Philippines ------------------------------ */
// Education of chief income earner (CDQ5 1-9) x monthly household income (CMHI 1-8)
function phCompute(a: CsecAnswers): string | null {
  const e = Number(one(a, "CDQ5"));
  const inc = Number(one(a, "CMHI"));
  if (!e || !inc || e === 9 || inc === 8) return null; // not known / refused
  const college = e >= 6; // some college or more
  if (inc <= 3) return college ? "4" : "5"; // D / E
  if (inc <= 5) return college ? "3" : "4"; // C2 (lower middle) / D
  return college ? "1" : "2"; // AB / C1 (upper middle)
}

/* ------------------------------ countries ------------------------------ */
const ES = ["spa", "es", "esp"];

const DO_Q = ["CD1", "CD2", "CD3", "CD4", "CD5", "CD6", "CD7"].map((k) => sheet("DO", k, k === "CD7" ? "CHECKBOX" : "RADIO"));
const CR_Q = ["CCR1", "CCR2", "CCR3", "CCR4", "CCR5", "CCR6", "CCR9", "CC10"].map((k) => sheet("CR", k, k === "CC10" ? "CHECKBOX" : "RADIO"));
const SV_Q = ["CCR1", "CCR2", "CCR3", "CCR4", "CCR5", "CCR6", "CCR9", "CC10"].map((k) => sheet("SV", k, k === "CC10" ? "CHECKBOX" : "RADIO"));
const PA_Q = ["CVAC", "CJEF", "CESC2", "CCAS", "CEMPL", "CCOM", "CVEH"].map((k) => sheet("PA", k, k === "CCAS" ? "CHECKBOX" : "RADIO"));
const PE_Q = ["CSCH2", "CPOSS", "CTAX", "CAMN", "CHEA", "CEXT", "CBTH"].map((k) => sheet("PE", k, k === "CPOSS" || k === "CTAX" ? "CHECKBOX" : "RADIO"));
const ID_Q = ["CB6", "CB7", "CB8", "CB9"].map((k) => sheet("ID", k));

export const CSEC_COUNTRIES: Record<string, CsecCountry> = {
  IN: {
    code: "IN",
    name: "India",
    localLangs: [],
    classes: classes(["SEC A1", "SEC A2", "SEC B1", "SEC B2", "SEC C", "SEC D", "SEC E1", "SEC E2"]),
    questions: [sheet("IN", "CDQ3"), sheet("IN", "CDQ4")],
    compute: (a) => {
      const edu = Number(one(a, "CDQ3"));
      const occ = Number(one(a, "CDQ4"));
      const cell = IN_GRID[occ - 1]?.[edu - 1];
      return cell ? IN_CODE[cell] : null;
    },
  },
  ID: {
    code: "ID",
    name: "Indonesia",
    localLangs: ["ind", "id"],
    classes: classes(["SEC A (Upper I)", "SEC B (Upper II)", "SEC C (Middle I)", "SEC D (Middle II)", "SEC E1 (Lower I)", "SEC E2 (Lower II)"]),
    questions: ID_Q,
    compute: (a) => band(total(ID_Q, a), [[20, "1"], [17, "2"], [14, "3"], [11, "4"], [7, "5"], [0, "6"]]),
  },
  BR: {
    code: "BR",
    name: "Brazil",
    localLangs: ["por", "pt"],
    classes: classes(["A", "B1", "B2", "C1", "C2", "D"]),
    questions: BR_QUESTIONS,
    compute: (a) => band(total(BR_QUESTIONS, a), [[45, "1"], [38, "2"], [29, "3"], [23, "4"], [17, "5"], [0, "6"]]),
  },
  DO: {
    code: "DO",
    name: "Dominican Republic",
    localLangs: ES,
    classes: classes(["ABC+", "C/C-", "D", "E"]),
    questions: DO_Q,
    compute: (a) =>
      band(
        total(DO_Q, a, {
          CD3: { "1": 2, "2": 1, "3": 0 },
          CD4: { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4, "6": 5 },
          CD5: { "1": 0, "2": 1, "3": 1, "4": 2, "5": 2, "6": 0 },
          CD6: { "1": 1, "2": 4, "3": 3, "4": 0 },
          CD7: { "1": 1, "2": 1, "3": 1, "4": 1, "5": 1, "6": 0 },
        }),
        [[24, "1"], [13, "2"], [7, "3"], [0, "4"]]
      ),
  },
  CR: {
    code: "CR",
    name: "Costa Rica",
    localLangs: ES,
    classes: classes(["A/B", "C", "D", "E"]),
    questions: CR_Q,
    compute: (a) => band(total(CR_Q, a, { CCR3: { "1": 2, "2": 1, "3": 0 } }), [[26, "1"], [13, "2"], [8, "3"], [0, "4"]]),
  },
  SV: {
    code: "SV",
    name: "El Salvador",
    localLangs: ES,
    classes: classes(["ABC+", "C/C-", "D"]),
    questions: SV_Q,
    compute: (a) => {
      const t = total(SV_Q, a);
      if (t == null) return null;
      // Cable TV (item 4) counts one extra point
      const extra = (a.CC10 || []).includes("4") ? 1 : 0;
      return band(t + extra, [[22, "1"], [12, "2"], [0, "3"]]);
    },
  },
  PA: {
    code: "PA",
    name: "Panama",
    localLangs: ES,
    classes: classes(["AB", "C+", "C/C-", "D", "E"]),
    questions: PA_Q,
    compute: (a) => band(total(PA_Q, a), [[26, "1"], [22, "2"], [15, "3"], [10, "4"], [0, "5"]]),
  },
  PE: {
    code: "PE",
    name: "Peru",
    localLangs: ES,
    classes: classes(["SEC E", "SEC D", "SEC C2", "SEC C1", "SEC B2", "SEC B1", "SEC A2", "SEC A1"]),
    questions: PE_Q,
    compute: (a) =>
      band(
        total(PE_Q, a, {
          CSCH2: { "1": 0, "2": 1, "3": 2, "4": 3, "5": 4, "6": 5, "7": 7 },
          CPOSS: { "1": 2, "2": 2, "3": 2, "4": 2, "5": 0 },
          CTAX: { "1": 5, "2": 5, "3": 0 },
          CAMN: { "1": 0, "2": 3, "3": 5, "4": 7, "5": 8 },
          CHEA: { "1": 0, "2": 2, "3": 4, "4": 6 },
          CEXT: { "1": 0, "2": 2, "3": 4, "4": 6 },
          CBTH: { "1": 0, "2": 1, "3": 3, "4": 5 },
        }),
        [[48, "8"], [40, "7"], [34, "6"], [29, "5"], [23, "4"], [20, "3"], [13, "2"], [0, "1"]]
      ),
  },
  TR: {
    code: "TR",
    name: "Turkey",
    localLangs: [],
    classes: classes(["A", "B", "C1", "C2", "DE", "Unknown"]),
    questions: TR_QUESTIONS,
    compute: (a) => {
      const edu = Number(one(a, "EDU"));
      const occ = Number(one(a, "OCC"));
      const ret = one(a, "RET");
      if (!edu || !occ || !ret) return null;
      let cls = TR_OCC[occ - 1]?.row[edu - 1] || "";
      if (!cls) return "6"; // not in the grid -> Unknown
      // retired and not working: one level down from the previous job
      if (ret === "3") cls = TR_ORDER[Math.min(TR_ORDER.indexOf(cls) + 1, TR_ORDER.length - 1)];
      return TR_CODE[cls] ?? "6";
    },
  },
  GB: {
    code: "GB",
    name: "United Kingdom",
    localLangs: [],
    classes: classes(["SEC A", "SEC B", "SEC C1", "SEC C2", "SEC D", "SEC E"]),
    questions: [sheet("GB", "CWRK")],
    compute: (a) => map(a, "CWRK", { "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6" }),
  },
  FR: {
    code: "FR",
    name: "France",
    localLangs: ["fre", "fra", "fr"],
    classes: classes(["High (A/B)", "Medium (C)", "Low (D)"]),
    questions: [sheet("FR", "COCC2")],
    compute: (a) => map(a, "COCC2", { "1": "1", "2": "1", "3": "2", "4": "2", "5": "3", "6": "3", "7": "3", "8": "3", "9": "3" }),
  },
  VN: {
    code: "VN",
    name: "Vietnam",
    localLangs: ["vie", "vi"],
    classes: classes(["AB", "C", "DE"]),
    questions: [sheet("VN", "CINC")],
    compute: (a) => map(a, "CINC", { "1": "1", "2": "1", "3": "1", "4": "2", "5": "3", "6": "3" }),
  },
  SA: {
    code: "SA",
    name: "Saudi Arabia",
    localLangs: ["ara", "ar"],
    classes: classes(["AB", "C1", "C2", "D"]),
    questions: [sheet("SA", "CINC")],
    compute: (a) =>
      map(a, "CINC", { "1": "4", "2": "4", "3": "4", "4": "4", "5": "4", "6": "3", "7": "2", "8": "2", "9": "1", "10": "1", "11": "1", "12": "1" }),
  },
  EG: {
    code: "EG",
    name: "Egypt",
    localLangs: ["ara", "ar"],
    classes: classes(["E", "D", "C2", "C1", "B", "A2", "A1"]),
    questions: [sheet("EG", "CINC")],
    compute: (a) => map(a, "CINC", { "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7" }),
  },
  MY: {
    code: "MY",
    name: "Malaysia",
    localLangs: ["msa", "may", "ms"],
    classes: classes(["SEC A (RM 5001+)", "SEC B (RM 3001-5000)", "SEC C (RM 2001-3000)", "SEC D (RM 1001-2000)", "SEC E (up to RM 1000)"]),
    questions: [sheet("MY", "CM3")],
    compute: (a) =>
      map(a, "CM3", {
        "1": "5", "2": "4", "3": "4", "4": "3", "5": "3", "6": "2", "7": "2", "8": "2", "9": "2",
        "10": "1", "11": "1", "12": "1", "13": "1", "14": "1",
      }),
  },
  PH: {
    code: "PH",
    name: "Philippines",
    localLangs: [],
    classes: classes(["Upper (AB)", "Upper Middle (C1)", "Lower Middle (C2)", "Lower (D)", "E"]),
    questions: [sheet("PH", "CDQ5"), sheet("PH", "CMHI")],
    compute: phCompute,
  },
};

/** Countries in the sheet whose CSEC can't be worked out from it (and why). */
export const CSEC_NOT_SUPPORTED: Record<string, string> = {
  AR: "Argentina: the SEC formula is in a separate document the sheet links to",
  CO: "Colombia: the SEC formula is in a separate document the sheet links to",
  MX: "Mexico: the sheet's AMAI table doesn't match its CSEC codes (new SEC still being worked on)",
  KE: "Kenya: the sheet refers to a separate Nielsen instruction sheet",
  GT: "Guatemala: the sheet has the questions but no point ranges for each SEC",
  BO: "Bolivia: CSEC is only passed in by the panel; no questions in the sheet",
  CL: "Chile: CSEC is only passed in by the panel; no questions in the sheet",
  EC: "Ecuador: CSEC is only passed in by the panel; no questions in the sheet",
  UY: "Uruguay: CSEC is only passed in by the panel; no questions in the sheet",
};

/* ------------------------------ titles & lookups ------------------------------ */
export const CSEC_TITLE_PREFIX = "CSEC_";
export const csecTitle = (cc: string, key: string) => `${CSEC_TITLE_PREFIX}${cc}_${key}`;
/** "CSEC_IN_CDQ3" (optionally with a display suffix "_1001") -> { cc: "IN", key: "CDQ3" } */
export function parseCsecTitle(title: string | null | undefined): { cc: string; key: string } | null {
  const m = /^CSEC_([A-Z]{2})_(.+?)(?:_\d{4,})?$/.exec(String(title || "").trim());
  if (!m || !CSEC_COUNTRIES[m[1]]) return null;
  const country = CSEC_COUNTRIES[m[1]];
  const key = country.questions.find((q) => q.key === m[2]) ? m[2] : null;
  return key ? { cc: m[1], key } : null;
}

export function normCsecCountry(cc: string | null | undefined): string | null {
  const c = String(cc || "").trim().toUpperCase();
  const n = c === "UK" ? "GB" : c;
  return /^[A-Z]{2}$/.test(n) ? n : null;
}

/** The grid (rows/columns) of a stored CSEC question, if it is a grid. */
export function csecGridFor(title: string, storedQuestion?: string | null): { columns: { value: string; label: string }[] } | null {
  const p = parseCsecTitle(title);
  if (!p) return null;
  const q = CSEC_COUNTRIES[p.cc].questions.find((x) => x.key === p.key);
  if (!q || q.type !== "GRID" || !q.grid) return null;
  // same language as the question text that was put on the project
  const local = !!q.local && String(storedQuestion || "").trim() === q.local.trim();
  return { columns: q.grid.columns.map((c) => ({ value: c.value, label: (local && c.local) || c.en })) };
}

/** Use the local-language text for this project's language? */
export function useLocalText(country: CsecCountry, languageCode: string | null | undefined): boolean {
  const l = String(languageCode || "").trim().toLowerCase();
  return !!l && country.localLangs.includes(l);
}

/** The CSEC code for a country from answers keyed by question key; null if it can't be worked out. */
export function computeCsec(cc: string, answers: CsecAnswers): string | null {
  const country = CSEC_COUNTRIES[normCsecCountry(cc) || ""];
  if (!country) return null;
  try {
    return country.compute(answers);
  } catch {
    return null;
  }
}

/** Group a respondent's saved pre-screen answers (by question title) into CSEC answers per country. */
export function csecAnswersByCountry(rows: { title: string; answerValue?: string | null; selectedValues?: string[] | null }[]) {
  const out: Record<string, CsecAnswers> = {};
  for (const r of rows) {
    const p = parseCsecTitle(r.title);
    if (!p) continue;
    const vals = Array.isArray(r.selectedValues) && r.selectedValues.length ? r.selectedValues : r.answerValue != null && r.answerValue !== "" ? [String(r.answerValue)] : [];
    (out[p.cc] ||= {})[p.key] = vals.map(String);
  }
  return out;
}

/** Pick the CSEC code for a respondent: the country they answered every CSEC question for. */
export function csecForRespondent(
  rows: { title: string; answerValue?: string | null; selectedValues?: string[] | null }[],
  preferCountry?: string | null
): { country: string; code: string } | null {
  const by = csecAnswersByCountry(rows);
  const order = Object.keys(by).sort((x, y) => (x === preferCountry ? -1 : y === preferCountry ? 1 : 0));
  for (const cc of order) {
    const code = computeCsec(cc, by[cc]);
    if (code) return { country: cc, code };
  }
  return null;
}

/** Add or replace CSEC=<code> on a client link. */
export function withCsecParam(url: URL, code: string | null | undefined): URL {
  if (!code) return url;
  // keep any existing spelling of the parameter (CSEC / csec)
  const existing = [...url.searchParams.keys()].find((k) => k.toLowerCase() === "csec");
  url.searchParams.set(existing || "CSEC", code);
  return url;
}
