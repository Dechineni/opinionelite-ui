// FILE: src/lib/providers/toluna.ts

import { TOLUNA_EXTRA_CULTURES, parsePanelGuids } from "./toluna-cultures";
export { TOLUNA_EXTRA_CULTURES, parsePanelGuids };

export type ProviderSurveyRow = {
  surveyCode: string;
  quotaId: string;
  surveyName: string;
  quota: string;
  loi: string;
  ir: string;
  cpi: string;
};

export type ProviderSurveyResult = {
  source: "toluna";
  countryCode: string;
  items: ProviderSurveyRow[];
};

export type ProviderSurveyDetail = {
  clientId: string;
  clientName: string;
  countryCode: string;
  surveyCode: string;
  quotaId: string;
  surveyName: string;
  quota: string;
  loi: string;
  ir: string;
  cpi: string;
  liveUrl: string;
  testUrl: string;
  targeting: Array<{ label: string; value: string }>;
  rawSurvey?: unknown;
};

export type TolunaClientConfig = {
  id: string;
  code: string;
  name: string;
  apiUrl: string | null;
  apiKey: string | null;
  memberApiUrl?: string | null;
  refDataUrl?: string | null;
  partnerAuthKey?: string | null;
  partnerGuid?: string | null;
  panelGuidEnUs: string | null;
  panelGuidEnCa?: string | null;
  panelGuidEnIn?: string | null;
  panelGuidEnGb: string | null;
  panelGuidPtBr?: string | null;
  /** JSON map of extra countries -> panel GUID, e.g. {"AU":"…","DE":"…"} */
  panelGuidsJson?: string | null;
};

export type TolunaQuestionAnswerRef = {
  QuestionID?: number;
  AnswerIDs?: number[];
  AnswerValues?: string[];
  IsRoutable?: boolean;
};

export type TolunaSubQuota = {
  SubQuotaID?: number;
  CurrentCompletes?: number;
  MaxTargetCompletes?: number;
  QuestionsAndAnswers?: TolunaQuestionAnswerRef[];
};

export type TolunaLayer = {
  LayerID?: number;
  LayerName?: string;
  SubQuotas?: TolunaSubQuota[];
};

export type TolunaQuota = {
  QuotaID?: number;
  EstimatedCompletesRemaining?: number;
  CompletesRequired?: number;
  Layers?: TolunaLayer[];
};

type TolunaPrice = {
  Amount?: number;
};

export type TolunaSurvey = {
  SurveyID?: number;
  IsMobileAllowed?: boolean;
  IsNonMobileAllowed?: boolean;
  IsTabletAllowed?: boolean;
  SurveyName?: string;
  WaveID?: number;
  LOI?: number;
  IR?: number;
  Price?: TolunaPrice;
  Quotas?: TolunaQuota[];
};

export type TolunaGetQuotasResponse = {
  Surveys?: TolunaSurvey[];
  Result?: string;
  ResultCode?: number;
};

export type TolunaLaunchProfile = {
  memberCode: string;
  birthDate: string; // YYYY-MM-DD
  gender: "Male" | "Female";
  countryCode: string;
};

type TolunaEnsureMemberArgs = {
  client: TolunaClientConfig;
  profile: TolunaLaunchProfile;
  /** extra profile answers (e.g. from the router pre-screener) */
  extraAnswers?: Array<{ QuestionID: number; AnswerID: number }>;
};

function memberAnswers(args: TolunaEnsureMemberArgs, gender: "Male" | "Female") {
  const list: Array<{ QuestionID: number; AnswerID: number }> = [
    { QuestionID: 1001007, AnswerID: getTolunaGenderAnswerId(gender) },
  ];
  const seen = new Set(list.map((a) => `${a.QuestionID}:${a.AnswerID}`));
  for (const a of args.extraAnswers || []) {
    if (!Number.isFinite(a.QuestionID) || !Number.isFinite(a.AnswerID)) continue;
    if (a.QuestionID === 1001007) continue;
    const k = `${a.QuestionID}:${a.AnswerID}`;
    if (seen.has(k)) continue;
    seen.add(k);
    list.push(a);
  }
  return list;
}

type TolunaGenerateInviteArgs = {
  client: TolunaClientConfig;
  countryCode: string;
  memberCode: string;
  quotaId: string;
};

type TolunaInviteResponse = {
  SurveyURL?: string;
  Url?: string;
  InviteURL?: string;
  Result?: string;
  ResultCode?: number;
};

export type RefQuestionAnswerRow = {
  IsRoutable?: boolean;
  InternalName?: string;
  TranslatedQuestion?: {
    QuestionID?: number;
    CultureID?: number;
    DisplayNameTranslation?: string;
  } | null;
  ChildQuestions?: Array<{
    QuestionID?: number;
    CultureID?: number;
    DisplayNameTranslation?: string;
  }> | null;
  TranslatedAnswers?: Array<{
    AnswerID?: number;
    Translation?: string;
    AnswerInternalName?: string;
  }> | null;
};

export type RefBundle = {
  questionsById: Map<string, string>;
  answersById: Map<string, string>;
};

const BASE_CULTURE_LABEL: Record<string, string> = {
  US: "EN-US",
  CA: "EN-CA",
  IN: "EN-IN",
  GB: "EN-GB",
  UK: "EN-GB",
  BR: "PT-BR",
};

export function tolunaCultureLabel(countryCode: string) {
  const cc = String(countryCode || "").trim().toUpperCase();
  return BASE_CULTURE_LABEL[cc] || TOLUNA_EXTRA_CULTURES[cc]?.label || cc;
}

export function resolveTolunaPanelGuid(
  countryCode: string,
  client: Pick<TolunaClientConfig, "panelGuidEnUs" | "panelGuidEnCa" | "panelGuidEnIn" | "panelGuidEnGb" | "panelGuidPtBr" | "panelGuidsJson">
) {
  const cc = String(countryCode || "").trim().toUpperCase();

  if (cc === "US") return client.panelGuidEnUs || "";
  if (cc === "CA") return client.panelGuidEnCa || "";
  if (cc === "IN") return client.panelGuidEnIn || "";
  if (cc === "GB" || cc === "UK") return client.panelGuidEnGb || "";
  if (cc === "BR") return client.panelGuidPtBr || "";

  return parsePanelGuids(client.panelGuidsJson)[cc] || "";
}

function missingPanelGuidMessage(countryCode: string) {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (BASE_CULTURE_LABEL[cc] || TOLUNA_EXTRA_CULTURES[cc]) {
    return `Toluna Panel GUID (${tolunaCultureLabel(cc)}) is missing for this client`;
  }
  return `Toluna panel mapping is not configured for country ${cc}`;
}

const STATIC_CULTURE_IDS: Record<string, number> = { US: 1, CA: 2, IN: 18, GB: 5, UK: 5, BR: 21 };

/** Toluna culture id, from the fixed list or (for extra countries) the Cultures reference API. */
let culturesCache: { at: number; byName: Map<string, number> } | null = null;

async function resolveTolunaCultureId(client: TolunaClientConfig, countryCode: string): Promise<number | null> {
  const cc = String(countryCode || "").trim().toUpperCase();
  if (STATIC_CULTURE_IDS[cc]) return STATIC_CULTURE_IDS[cc];
  const extra = TOLUNA_EXTRA_CULTURES[cc];
  if (!extra || !client.refDataUrl || !client.partnerAuthKey) return null;

  if (!culturesCache || Date.now() - culturesCache.at > 6 * 60 * 60 * 1000) {
    const baseUrl = client.refDataUrl.replace(/\/+$/, "");
    const rows = await fetchJson(`${baseUrl}/IPUtilityService/ReferenceData/Cultures`, {
      method: "GET",
      headers: { PARTNER_AUTH_KEY: client.partnerAuthKey, Accept: "application/json" },
    });
    const byName = new Map<string, number>();
    for (const r of Array.isArray(rows) ? rows : []) {
      const name = String(r?.Name ?? "").trim().toLowerCase();
      const id = Number(r?.CultureID);
      if (name && Number.isFinite(id)) byName.set(name, id);
    }
    culturesCache = { at: Date.now(), byName };
  }
  return culturesCache.byName.get(extra.culture) ?? null;
}

function normalizeTolunaGender(value: string): "Male" | "Female" {
  const v = String(value || "").trim().toLowerCase();
  if (v === "male") return "Male";
  if (v === "female") return "Female";
  throw new Error("Toluna launch requires gender to be Male or Female");
}

function formatTolunaBirthDate(dateOnly: string) {
  const v = String(dateOnly || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw new Error("Toluna launch requires birthDate in YYYY-MM-DD format");
  }

  const [yyyy, mm, dd] = v.split("-");
  return `${Number(mm)}/${Number(dd)}/${yyyy}`;
}

function formatNumber(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? String(n) : "";
}

function formatPercent(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? `${n}%` : "";
}

function formatMoney(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(2) : "";
}

export const TOLUNA_AGE_ANSWER_MAP: Record<string, string> = {
  "2006352": "18-24",
  "2006353": "25-29",
  "2006354": "30-34",
  "2006355": "35-39",
  "2006356": "40-44",
  "2006357": "45-49",
  "2006358": "50-54",
  "2006359": "55-59",
  "2006360": "60-64",
  "2006361": "65 and older",
};

function mapTolunaAgeAnswers(answerIds: string[]) {
  return answerIds
    .map((id) => TOLUNA_AGE_ANSWER_MAP[id] || "")
    .filter(Boolean);
}

function getTolunaGenderAnswerId(gender: "Male" | "Female"): number {
  return gender === "Male" ? 2000246 : 2000247;
}

function getTolunaIsTestFlag() {
  return (process.env.TOLUNA_IS_TEST || "").trim().toLowerCase() === "true";
}

async function fetchJson(url: string, init: RequestInit) {
  const res = await fetch(url, {
    ...init,
    cache: "no-store",
  });

  const rawText = await res.text();
  let json: any = null;

  try {
    json = rawText ? JSON.parse(rawText) : null;
  } catch {
    throw new Error(
      `Toluna response was not valid JSON: ${rawText?.slice(0, 300) || ""}`
    );
  }

  if (!res.ok) {
    const detail =
      typeof json === "object" && json
        ? JSON.stringify(json)
        : rawText || `HTTP ${res.status}`;
    throw new Error(`Toluna request failed (${res.status}): ${detail}`);
  }

  return json;
}

export async function fetchTolunaQuotas(args: {
  client: TolunaClientConfig;
  countryCode: string;
}): Promise<TolunaGetQuotasResponse> {
  const { client } = args;
  const countryCode = String(args.countryCode || "").trim().toUpperCase();

  if (!client.apiUrl) {
    throw new Error("Toluna External Sample API URL is missing on the selected client");
  }

  if (!client.apiKey) {
    throw new Error("Toluna API key is missing on the selected client");
  }

  const panelGuid = resolveTolunaPanelGuid(countryCode, client);

  if (!panelGuid) {
    throw new Error(
      missingPanelGuidMessage(countryCode)
    );
  }

  const baseUrl = client.apiUrl.replace(/\/+$/, "");
  const quotasUrl = `${baseUrl}/IPExternalSamplingService/ExternalSample/${encodeURIComponent(
    panelGuid
  )}/Quotas?includeRoutables=true`;

  return (await fetchJson(quotasUrl, {
    method: "GET",
    headers: {
      API_AUTH_KEY: client.apiKey,
      Accept: "application/json",
    },
  })) as TolunaGetQuotasResponse;
}

/** Raw Toluna reference data (questions + answers) for one country. */
export async function fetchTolunaReferenceRows(args: {
  client: TolunaClientConfig;
  countryCode: string;
}): Promise<RefQuestionAnswerRow[] | null> {
  const { client } = args;
  const countryCode = String(args.countryCode || "").trim().toUpperCase();

  if (!client.refDataUrl || !client.partnerAuthKey) {
    return null;
  }

  const cultureId = await resolveTolunaCultureId(client, countryCode);
  if (!cultureId) {
    return null;
  }

  const baseUrl = client.refDataUrl.replace(/\/+$/, "");
  const url = `${baseUrl}/IPUtilityService/ReferenceData/QuestionsAndAnswersData`;

  const body = {
    CultureIDs: [cultureId],
    CategoryIDs: [],
    IncludeComputed: true,
    IncludeRoutables: true,
    IncludeDemographics: true,
  };

  const json = await fetchJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      PARTNER_AUTH_KEY: client.partnerAuthKey,
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });

  return Array.isArray(json) ? (json as RefQuestionAnswerRow[]) : [];
}

export async function fetchTolunaReferenceBundle(args: {
  client: TolunaClientConfig;
  countryCode: string;
}): Promise<RefBundle | null> {
  const rows = await fetchTolunaReferenceRows(args);
  if (!rows) return null;

  const questionsById = new Map<string, string>();
  const answersById = new Map<string, string>();

  for (const row of rows) {
    const qId = String(row.TranslatedQuestion?.QuestionID ?? "").trim();
    const qText = String(row.TranslatedQuestion?.DisplayNameTranslation ?? "").trim();

    if (qId && qText) {
      questionsById.set(qId, qText);
    }

    const answers = Array.isArray(row.TranslatedAnswers) ? row.TranslatedAnswers : [];
    for (const ans of answers) {
      const aId = String(ans.AnswerID ?? "").trim();
      const aText = String(ans.Translation ?? ans.AnswerInternalName ?? "").trim();
      if (aId && aText) {
        answersById.set(aId, aText);
      }
    }
  }

  return { questionsById, answersById };
}

function flattenTolunaTargeting(
  quotas: TolunaQuota[] | undefined,
  refBundle?: RefBundle | null
) {
  const out: Array<{ label: string; value: string }> = [];
  const seen = new Set<string>();
  const qs = Array.isArray(quotas) ? quotas : [];

  for (const quota of qs) {
    const layers = Array.isArray(quota.Layers) ? quota.Layers : [];

    for (const layer of layers) {
      const subQuotas = Array.isArray(layer.SubQuotas) ? layer.SubQuotas : [];

      for (const sub of subQuotas) {
        const qaRows = Array.isArray(sub.QuestionsAndAnswers)
          ? sub.QuestionsAndAnswers
          : [];

        for (const qa of qaRows) {
          const questionId = String(qa.QuestionID ?? "").trim();
          const label =
            (questionId ? refBundle?.questionsById.get(questionId) || "" : "") ||
            String(layer.LayerName || "").trim() ||
            "Targeting";

          const answerValues = Array.isArray(qa.AnswerValues)
            ? qa.AnswerValues.map((v) => String(v).trim()).filter(Boolean)
            : [];

          const answerIds = Array.isArray(qa.AnswerIDs)
            ? qa.AnswerIDs.map((v) => String(v).trim()).filter(Boolean)
            : [];

          const mappedAnswers = answerIds
            .map((id) => refBundle?.answersById.get(id) || "")
            .filter(Boolean);

          const manualAgeAnswers =
            questionId === "1001538" ? mapTolunaAgeAnswers(answerIds) : [];

          const finalLabel =
            questionId === "1001538"
              ? "Age"
              : (questionId ? refBundle?.questionsById.get(questionId) || "" : "") ||
                String(layer.LayerName || "").trim() ||
                "Targeting";

          const value =
            answerValues.length > 0
              ? answerValues.join(", ")
              : manualAgeAnswers.length > 0
              ? manualAgeAnswers.join(", ")
              : mappedAnswers.length > 0
              ? mappedAnswers.join(", ")
              : answerIds.length > 0
              ? answerIds.join(", ")
              : "";

          if (!value) continue;

          const key = `${label}::${value}`;
          if (seen.has(key)) continue;
          seen.add(key);

          out.push({ label: finalLabel, value });
        }
      }
    }
  }

  return out;
}

export async function getTolunaSurveys(args: {
  client: TolunaClientConfig;
  countryCode: string;
}): Promise<ProviderSurveyResult> {
  const { client } = args;
  const countryCode = String(args.countryCode || "").trim().toUpperCase();

  const json = await fetchTolunaQuotas({ client, countryCode });

  const surveys = Array.isArray(json.Surveys) ? json.Surveys : [];
  const items: ProviderSurveyRow[] = [];

  for (const survey of surveys) {
    const surveyCode = formatNumber(survey.SurveyID);
    const surveyName = String(survey.SurveyName ?? "").trim();
    const loi = formatNumber(survey.LOI);
    const ir = formatPercent(survey.IR);
    const cpi = formatMoney(survey.Price?.Amount);

    const quotas = Array.isArray(survey.Quotas) ? survey.Quotas : [];

    if (quotas.length === 0) {
      items.push({
        surveyCode,
        quotaId: "",
        surveyName,
        quota: "",
        loi,
        ir,
        cpi,
      });
      continue;
    }

    for (const quota of quotas) {
      items.push({
        surveyCode,
        quotaId: formatNumber(quota.QuotaID),
        surveyName,
        quota: formatNumber(
          quota.EstimatedCompletesRemaining ?? quota.CompletesRequired
        ),
        loi,
        ir,
        cpi,
      });
    }
  }

  return {
    source: "toluna",
    countryCode,
    items,
  };
}

export async function getTolunaSurveyDetail(args: {
  client: TolunaClientConfig;
  countryCode: string;
  surveyCode: string;
  quotaId: string;
}): Promise<ProviderSurveyDetail> {
  const { client } = args;
  const countryCode = String(args.countryCode || "").trim().toUpperCase();
  const surveyCode = String(args.surveyCode || "").trim();
  const quotaId = String(args.quotaId || "").trim();

  const [surveyResult, json, refBundle] = await Promise.all([
    getTolunaSurveys({ client, countryCode }),
    fetchTolunaQuotas({ client, countryCode }),
    fetchTolunaReferenceBundle({ client, countryCode }).catch((err) => {
      console.error("Toluna reference bundle error:", err);
      return null;
    }),
  ]);

  const surveys = Array.isArray(json.Surveys) ? json.Surveys : [];
  const survey = surveys.find(
    (s: TolunaSurvey) => String(s.SurveyID ?? "") === surveyCode
  );

  if (!survey) {
    throw new Error("Selected Toluna survey was not found");
  }

  const quotas = Array.isArray(survey.Quotas) ? survey.Quotas : [];
  const quota = quotas.find(
    (q: TolunaQuota) => String(q.QuotaID ?? "") === quotaId
  );

  if (!quota) {
    throw new Error("Selected Toluna quota was not found");
  }

  const summaryRow =
    surveyResult.items.find(
      (item) => item.surveyCode === surveyCode && item.quotaId === quotaId
    ) || null;

  return {
    clientId: client.id,
    clientName: client.name,
    countryCode,
    surveyCode,
    quotaId,
    surveyName: String(survey.SurveyName ?? "").trim(),
    quota:
      summaryRow?.quota ||
      formatNumber(quota.EstimatedCompletesRemaining ?? quota.CompletesRequired),
    loi: summaryRow?.loi || formatNumber(survey.LOI),
    ir: summaryRow?.ir || formatPercent(survey.IR),
    cpi: summaryRow?.cpi || formatMoney(survey.Price?.Amount),
    liveUrl: "",
    testUrl: "",
    targeting: flattenTolunaTargeting([quota], refBundle),
    rawSurvey: survey,
  };
}

async function addTolunaMember(args: TolunaEnsureMemberArgs) {
  const { client, profile } = args;

  if (!client.memberApiUrl) {
    throw new Error("Toluna Member API URL is missing on the selected client");
  }

  if (!client.partnerGuid) {
    throw new Error("Toluna Partner GUID is missing on the selected client");
  }

  const baseUrl = client.memberApiUrl.replace(/\/+$/, "");
  const url = `${baseUrl}/IntegratedPanelService/api/Respondent`;

  const normalizedGender = normalizeTolunaGender(profile.gender);

  const body = {
    PartnerGUID: client.partnerGuid,
    MemberCode: profile.memberCode,
    BirthDate: formatTolunaBirthDate(profile.birthDate),
    PostalCode: "",
    IsActive: true,
    IsTest: getTolunaIsTestFlag(),
    AnsweredQuestions: memberAnswers(args, normalizedGender),
  };

  return await fetchJson(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json;version=2.0",
    },
    body: JSON.stringify(body),
  });
}

async function updateTolunaMember(args: TolunaEnsureMemberArgs) {
  const { client, profile } = args;

  if (!client.memberApiUrl) {
    throw new Error("Toluna Member API URL is missing on the selected client");
  }

  if (!client.partnerGuid) {
    throw new Error("Toluna Partner GUID is missing on the selected client");
  }

  const baseUrl = client.memberApiUrl.replace(/\/+$/, "");
  const url = `${baseUrl}/IntegratedPanelService/api/Respondent`;

  const normalizedGender = normalizeTolunaGender(profile.gender);

  const body = {
    PartnerGUID: client.partnerGuid,
    MemberCode: profile.memberCode,
    BirthDate: formatTolunaBirthDate(profile.birthDate),
    PostalCode: "",
    IsActive: true,
    IsTest: getTolunaIsTestFlag(),
    AnsweredQuestions: memberAnswers(args, normalizedGender),
  };

  return await fetchJson(url, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json;version=2.0",
    },
    body: JSON.stringify(body),
  });
}

async function ensureTolunaMemberOnce(args: TolunaEnsureMemberArgs) {
  try {
    return await addTolunaMember(args);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err || "");
    const lower = msg.toLowerCase();

    const looksLikeDuplicate =
      lower.includes("409") ||
      lower.includes("already exists") ||
      lower.includes("duplicate") ||
      lower.includes("member exists");

    if (!looksLikeDuplicate) {
      throw err;
    }

    return await updateTolunaMember(args);
  }
}

/**
 * Registers / updates the member. Extra profile answers (from the router) are
 * a bonus: Toluna rejects some of them (e.g. values it derives itself), so if
 * the call fails with them we retry with the basic profile only.
 */
export async function ensureTolunaMember(args: TolunaEnsureMemberArgs) {
  if (!args.extraAnswers || args.extraAnswers.length === 0) {
    return ensureTolunaMemberOnce(args);
  }
  try {
    return await ensureTolunaMemberOnce(args);
  } catch (err) {
    console.warn("Toluna rejected router answers; retrying with the basic profile:", err);
    return ensureTolunaMemberOnce({ ...args, extraAnswers: [] });
  }
}

export async function generateTolunaInvite(args: TolunaGenerateInviteArgs) {
  const { client, countryCode, memberCode, quotaId } = args;
  const cc = String(countryCode || "").trim().toUpperCase();

  if (!client.apiUrl) {
    throw new Error("Toluna External Sample API URL is missing on the selected client");
  }

  if (!client.apiKey) {
    throw new Error("Toluna API key is missing on the selected client");
  }

  const panelGuid = resolveTolunaPanelGuid(cc, client);

  if (!panelGuid) {
    throw new Error(
      missingPanelGuidMessage(cc)
    );
  }

  if (!quotaId) {
    throw new Error("Toluna quotaId is missing");
  }

  const baseUrl = client.apiUrl.replace(/\/+$/, "");
  const url = `${baseUrl}/IPExternalSamplingService/ExternalSample/${encodeURIComponent(
    panelGuid
  )}/${encodeURIComponent(memberCode)}/Invite/${encodeURIComponent(quotaId)}`;

  const json = (await fetchJson(url, {
    method: "GET",
    headers: {
      API_AUTH_KEY: client.apiKey,
      Accept: "application/json",
    },
  })) as TolunaInviteResponse;

  const raw = json as Record<string, unknown>;

  const inviteUrl = String(
    raw["SurveyURL"] ??
      raw["InviteURL"] ??
      raw["Url"] ??
      raw["URL"] ??
      raw["SurveyUrl"] ??
      raw["InviteUrl"] ??
      raw["surveyUrl"] ??
      raw["inviteUrl"] ??
      raw["Link"] ??
      raw["link"] ??
      ""
  ).trim();

  if (!inviteUrl) {
    throw new Error("Toluna invite response did not contain a survey URL");
  }

  return {
    inviteUrl,
    raw: json,
  };
}