import { describe, expect, it } from "vitest";
import {
  ageBandIds,
  birthDateForAge,
  buildRouterQuestions,
  detectDevice,
  isEmployedLabel,
  matchSurvey,
  pickSurvey,
  type RouterCandidate,
} from "./router";
import type { TargetingRules } from "./targeting";

const rule = (layers: Array<Array<{ q: string; a: string[]; open?: boolean }>>): TargetingRules => ({
  layers: layers.map((subs, i) => ({
    layerId: String(i),
    layerName: `L${i}`,
    subQuotas: subs.map((s, j) => ({
      subQuotaId: `${i}-${j}`,
      open: s.open ?? true,
      conditions: [{ questionId: s.q, label: s.q, answerIds: s.a, answerValues: [], answerLabels: [] }],
    })),
  })),
});

const AGE = "1001538";
const GENDER = "1001007";
const EDU = "5000";

// 30 year old male (2000246), education answer 7
const resp = { age: 30, answers: { [GENDER]: ["2000246"], [EDU]: ["7"] } };

describe("router matching", () => {
  it("maps ages to Toluna bands", () => {
    expect(ageBandIds(30)).toEqual(["2006354"]);
    expect(ageBandIds(70)).toEqual(["2006361"]);
  });

  it("finds the match level", () => {
    expect(matchSurvey(rule([[{ q: AGE, a: ["2006354"] }], [{ q: EDU, a: ["7"] }]]), resp).level).toBe("FULL");
    expect(matchSurvey(rule([[{ q: AGE, a: ["2006354"] }], [{ q: GENDER, a: ["2000246"] }], [{ q: EDU, a: ["9"] }]]), resp).level).toBe("AGE_GENDER");
    expect(matchSurvey(rule([[{ q: AGE, a: ["2006354"] }], [{ q: GENDER, a: ["2000247"] }]]), resp).level).toBe("AGE");
    expect(matchSurvey(rule([[{ q: AGE, a: ["2006352"] }]]), resp).level).toBe("CLOSEST");
    // a question we did not ask never blocks a full match
    expect(matchSurvey(rule([[{ q: "999", a: ["1"] }]]), resp).level).toBe("FULL");
    // every cell full -> not routable
    expect(matchSurvey(rule([[{ q: AGE, a: ["2006354"], open: false }]]), resp).level).toBeNull();
  });

  const cand = (id: string, cpi: number, recent: number, rules: TargetingRules, extra: Partial<RouterCandidate> = {}): RouterCandidate => ({
    projectId: id, projectCode: id, cpi, recent24h: recent, rules, mobile: true, tablet: true, desktop: true, ...extra,
  });

  it("never routes under $0.50, respects devices, spreads evenly within a step", () => {
    const full = rule([[{ q: AGE, a: ["2006354"] }]]);
    const picked = pickSurvey(
      [
        cand("cheap", 0.49, 0, full),
        cand("busy", 5, 10, full),
        cand("quiet", 1, 2, full),
        cand("mobileOnly", 9, 0, full, { desktop: false }),
        cand("ageOnly", 9, 0, rule([[{ q: AGE, a: ["2006354"] }], [{ q: GENDER, a: ["2000247"] }]])),
      ],
      resp,
      "desktop"
    );
    expect(picked?.candidate.projectId).toBe("quiet");
    expect(picked?.level).toBe("FULL");
  });

  it("falls back step by step", () => {
    const picked = pickSurvey(
      [cand("ageOnly", 2, 0, rule([[{ q: AGE, a: ["2006354"] }], [{ q: GENDER, a: ["2000247"] }]]))],
      resp,
      "mobile"
    );
    expect(picked?.level).toBe("AGE");
    expect(pickSurvey([], resp, "mobile")).toBeNull();
  });

  it("helpers", () => {
    expect(detectDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile")).toBe("mobile");
    expect(detectDevice("Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe("tablet");
    expect(detectDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
    expect(isEmployedLabel("Employed full-time")).toBe(true);
    expect(isEmployedLabel("Unemployed")).toBe(false);
    expect(isEmployedLabel("Retired")).toBe(false);
    expect(birthDateForAge(30, new Date("2026-12-01T00:00:00Z"))).toBe("1996-06-01");
  });

  it("builds the 13 router questions from Toluna reference data", () => {
    const qs = buildRouterQuestions([
      { InternalName: "Gender", TranslatedQuestion: { QuestionID: 1001007, DisplayNameTranslation: "Are you…?" }, TranslatedAnswers: [{ AnswerID: 2000246, Translation: "Male" }, { AnswerID: 2000247, Translation: "Female" }] },
      { InternalName: "Education Level", TranslatedQuestion: { QuestionID: 5000, DisplayNameTranslation: "Highest education?" }, TranslatedAnswers: [{ AnswerID: 7, Translation: "College" }] },
      { InternalName: "Industry", TranslatedQuestion: { QuestionID: 6000, DisplayNameTranslation: "Which industry?" }, TranslatedAnswers: [{ AnswerID: 1, Translation: "IT" }] },
    ]);
    expect(qs).toHaveLength(13);
    expect(qs[0]).toMatchObject({ slotKey: "age", controlType: "number", available: true });
    expect(qs[1]).toMatchObject({ slotKey: "gender", providerQuestionId: "1001007" });
    expect(qs[4]).toMatchObject({ slotKey: "education", providerQuestionId: "5000" });
    expect(qs[9]).toMatchObject({ slotKey: "industry", shownTo: "employed", available: true });
    expect(qs[6]).toMatchObject({ slotKey: "ethnicity", available: false });
  });

  it("prefers the right Toluna questions and skips look-alikes", () => {
    const row = (id: number, name: string) => ({
      InternalName: name,
      TranslatedQuestion: { QuestionID: id, DisplayNameTranslation: name },
      TranslatedAnswers: [{ AnswerID: id * 10, Translation: "x" }],
    });
    const qs = buildRouterQuestions([
      row(1, "Online shopping P12M frequency"),
      row(2, "Position of main salary earner if not you"),
      row(3, "Employment position"),
      row(4, "Hispanic Acculturation"),
      row(5, "Ethnicity"),
      row(6, "Monthly net income - Member"),
      row(7, "Annual Household Income"),
      row(8, "Car purchasing decision maker"),
      row(9, "Decision making authority areas"),
      row(10, "Macro Regions"),
      row(11, "States"),
      row(12, "Employment status"),
    ]);
    const by = Object.fromEntries(qs.map((q) => [q.slotKey, q.providerQuestionId]));
    expect(by).toMatchObject({
      region: "10", state: "11", income: "7", ethnicity: "5", employment: "12", job_title: "3", decision_maker: "9",
    });
  });
});
