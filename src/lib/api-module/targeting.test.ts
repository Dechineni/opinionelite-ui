import { describe, expect, it } from "vitest";
import {
  buildTolunaTargetingRules,
  isB2BTargeting,
  parseMoney,
  summarizeTargeting,
  tolunaDevices,
} from "./targeting";
import { toDesiredSurveys } from "./sync";

const ref = {
  questionsById: new Map([
    ["1001007", "Gender"],
    ["2000100", "Employment Status"],
  ]),
  answersById: new Map([
    ["2000246", "Male"],
    ["3000001", "Full time"],
  ]),
};

describe("API module targeting", () => {
  const quota = {
    QuotaID: 11,
    EstimatedCompletesRemaining: 40,
    Layers: [
      {
        LayerID: 1,
        LayerName: "Gender",
        SubQuotas: [
          {
            SubQuotaID: 5,
            CurrentCompletes: 3,
            MaxTargetCompletes: 10,
            QuestionsAndAnswers: [{ QuestionID: 1001007, AnswerIDs: [2000246] }],
          },
          {
            SubQuotaID: 6,
            CurrentCompletes: 10,
            MaxTargetCompletes: 10,
            QuestionsAndAnswers: [{ QuestionID: 1001007, AnswerIDs: [2000247] }],
          },
        ],
      },
    ],
  };

  it("builds layers with open/closed sub quotas and readable labels", () => {
    const rules = buildTolunaTargetingRules(quota, ref);
    expect(rules.layers).toHaveLength(1);
    expect(rules.layers[0].subQuotas[0]).toMatchObject({
      open: true,
      conditions: [{ questionId: "1001007", label: "Gender", answerLabels: ["Male"] }],
    });
    expect(rules.layers[0].subQuotas[1].open).toBe(false);
    // answers for the same question are merged on one line
    expect(summarizeTargeting(rules)).toEqual([{ label: "Gender", value: "Male, 2000247" }]);

    // age codes are translated even without reference data, in order
    const age = buildTolunaTargetingRules(
      { Layers: [{ LayerName: "Age", SubQuotas: [
        { QuestionsAndAnswers: [{ QuestionID: 1001538, AnswerIDs: [2006353] }] },
        { QuestionsAndAnswers: [{ QuestionID: 1001538, AnswerIDs: [2006352] }] },
      ] }] },
      null
    );
    expect(summarizeTargeting(age)).toEqual([{ label: "Age", value: "18-24, 25-29" }]);
  });

  it("flags B2B only when targeting is employment related", () => {
    expect(isB2BTargeting(buildTolunaTargetingRules(quota, ref))).toBe(false);

    const b2b = buildTolunaTargetingRules(
      {
        Layers: [
          {
            LayerName: "Layer 1",
            SubQuotas: [{ QuestionsAndAnswers: [{ QuestionID: 2000100, AnswerIDs: [3000001] }] }],
          },
        ],
      },
      ref
    );
    expect(isB2BTargeting(b2b)).toBe(true);

    // without reference data, the layer name still identifies it
    const byLayer = buildTolunaTargetingRules(
      { Layers: [{ LayerName: "Job Title", SubQuotas: [{ QuestionsAndAnswers: [{ QuestionID: 9, AnswerIDs: [1] }] }] }] },
      null
    );
    expect(isB2BTargeting(byLayer)).toBe(true);
  });

  it("reads device flags, defaulting to allowed", () => {
    expect(tolunaDevices({})).toEqual({ mobile: true, tablet: true, desktop: true });
    expect(tolunaDevices({ IsMobileAllowed: false, IsNonMobileAllowed: true })).toEqual({
      mobile: false,
      tablet: true,
      desktop: true,
    });
  });

  it("flattens surveys to one row per quota", () => {
    const rows = toDesiredSurveys(
      [
        {
          SurveyID: 123,
          SurveyName: "Shoppers",
          LOI: 12.4,
          IR: 35,
          Price: { Amount: 1.256 },
          Quotas: [quota, { ...quota, QuotaID: 12 }],
        },
      ],
      ref
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      surveyCode: "123",
      quotaId: "11",
      loi: 12,
      ir: 35,
      cpi: 1.26,
      remaining: 40,
      isB2B: false,
    });
    expect(parseMoney("$0.49")).toBe(0.49);
  });
});
