// FILE: src/lib/api-module/targeting.ts
//
// Turns a client API survey/quota (Toluna today) into structured targeting
// rules that the API module stores, shows, and (phase 2) the router matches
// respondents against. Pure functions only, so they are easy to unit test.

import type {
  RefBundle,
  TolunaQuota,
  TolunaSurvey,
} from "@/lib/providers/toluna";
import { TOLUNA_AGE_ANSWER_MAP } from "@/lib/providers/toluna";

export type TargetingCondition = {
  questionId: string;
  label: string;
  answerIds: string[];
  answerValues: string[];
  /** human readable answers (from reference data when available) */
  answerLabels: string[];
};

export type TargetingSubQuota = {
  subQuotaId: string;
  /** false when the sub quota already has all the completes it needs */
  open: boolean;
  conditions: TargetingCondition[];
};

export type TargetingLayer = {
  layerId: string;
  layerName: string;
  subQuotas: TargetingSubQuota[];
};

export type TargetingRules = {
  layers: TargetingLayer[];
};

const str = (v: unknown) => String(v ?? "").trim();
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.map((x) => str(x)).filter(Boolean) : [];

const TOLUNA_AGE_QUESTION_ID = "1001538";

export function buildTolunaTargetingRules(
  quota: TolunaQuota | undefined | null,
  refBundle?: RefBundle | null
): TargetingRules {
  const layers: TargetingLayer[] = [];
  const rawLayers = Array.isArray(quota?.Layers) ? quota!.Layers! : [];

  for (const layer of rawLayers) {
    const layerName = str(layer.LayerName);
    const subQuotas: TargetingSubQuota[] = [];

    for (const sub of Array.isArray(layer.SubQuotas) ? layer.SubQuotas : []) {
      const conditions: TargetingCondition[] = [];

      for (const qa of Array.isArray(sub.QuestionsAndAnswers)
        ? sub.QuestionsAndAnswers
        : []) {
        const questionId = str(qa.QuestionID);
        const answerIds = strArr(qa.AnswerIDs);
        const answerValues = strArr(qa.AnswerValues);

        const label =
          questionId === TOLUNA_AGE_QUESTION_ID
            ? "Age"
            : (questionId && refBundle?.questionsById.get(questionId)) ||
              layerName ||
              (questionId ? `Question ${questionId}` : "Targeting");

        const answerLabels = answerIds
          .map(
            (id) =>
              refBundle?.answersById.get(id) ||
              (questionId === TOLUNA_AGE_QUESTION_ID ? TOLUNA_AGE_ANSWER_MAP[id] || "" : "")
          )
          .filter(Boolean);

        if (!questionId && answerIds.length === 0 && answerValues.length === 0) {
          continue;
        }

        conditions.push({
          questionId,
          label,
          answerIds,
          answerValues,
          answerLabels,
        });
      }

      const max = Number(sub.MaxTargetCompletes);
      const current = Number(sub.CurrentCompletes);
      const open =
        Number.isFinite(max) && max > 0 && Number.isFinite(current)
          ? current < max
          : true;

      subQuotas.push({
        subQuotaId: str(sub.SubQuotaID),
        open,
        conditions,
      });
    }

    if (subQuotas.length > 0) {
      layers.push({
        layerId: str(layer.LayerID),
        layerName,
        subQuotas,
      });
    }
  }

  return { layers };
}

/**
 * B2B rule (agreed with the business): a survey is B2B when its targeting
 * asks about anything related to employment — employment status, job title,
 * occupation, industry, company size/revenue, department, decision making.
 */
const B2B_PATTERN =
  /employ|occupation|job|profession|industry|sector|company|business|organi[sz]ation|revenue|turnover|department|decision|purchas(e|ing) (role|authority|influence)|role at work|work(ing)? status|title|b2b|it decision|itdm|seniority|managerial|self[- ]employed/i;

export function isB2BTargeting(rules: TargetingRules): boolean {
  for (const layer of rules.layers) {
    if (B2B_PATTERN.test(layer.layerName)) return true;
    for (const sub of layer.subQuotas) {
      for (const c of sub.conditions) {
        if (B2B_PATTERN.test(c.label)) return true;
      }
    }
  }
  return false;
}

/** Simple label/value list for screens: one line per targeted question, answers merged. */
export function summarizeTargeting(
  rules: TargetingRules
): Array<{ label: string; value: string }> {
  const byLabel = new Map<string, string[]>();

  for (const layer of rules.layers) {
    for (const sub of layer.subQuotas) {
      for (const c of sub.conditions) {
        const values =
          c.answerValues.length > 0
            ? c.answerValues
            : c.answerLabels.length > 0
            ? c.answerLabels
            : c.answerIds;
        if (values.length === 0) continue;
        const list = byLabel.get(c.label) ?? [];
        for (const v of values) if (!list.includes(v)) list.push(v);
        byLabel.set(c.label, list);
      }
    }
  }

  return Array.from(byLabel.entries()).map(([label, values]) => {
    // keep age bands in order (18-24, 25-29, ...)
    const sorted = /^age$/i.test(label)
      ? [...values].sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0))
      : values;
    return { label, value: sorted.join(", ") };
  });
}

export type DeviceFlags = {
  mobile: boolean;
  tablet: boolean;
  desktop: boolean;
};

/** Toluna flags; when the API does not say, every device is allowed. */
export function tolunaDevices(survey: TolunaSurvey | undefined | null): DeviceFlags {
  const flag = (v: unknown) => (typeof v === "boolean" ? v : true);
  return {
    mobile: flag(survey?.IsMobileAllowed),
    tablet: flag(survey?.IsTabletAllowed),
    desktop: flag(survey?.IsNonMobileAllowed),
  };
}

export function parseIrPercent(value: unknown): number {
  const n = Number(String(value ?? "").replace("%", "").trim());
  return Number.isFinite(n) ? n : 0;
}

export function parseMoney(value: unknown): number {
  const n = Number(String(value ?? "").replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}
