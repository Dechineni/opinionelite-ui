// FILE: src/lib/vendor-api/reasons.ts
// Termination reason codes shared with vendors (GET /termination-reasons, postbacks).
// Built from the reason the tool records on each respondent (SupplierEntry.finalSource).

export type ReasonCode =
  | "COMPLETE"
  | "CLIENT_TERMINATE"
  | "CLIENT_OVER_QUOTA"
  | "CLIENT_QUALITY"
  | "CLIENT_CLOSED"
  | "CLIENT_REJECTED"
  | "INVALID_CALLBACK"
  | "PRESCREEN_NOT_QUALIFIED"
  | "QUOTA_FULL"
  | "FRAUD_CHECK"
  | "BLOCKED_IP"
  | "DUPLICATE_IP"
  | "SECURITY_GROUP"
  | "SENTRY_FAILED"
  | "SENTRY_FAILED_IP"
  | "COUNTRY_NOT_IN_STUDY"
  | "NO_COUNTRY"
  | "NO_UNIQUE_LINK_LEFT"
  | "NO_SURVEY_LINK"
  | "PROJECT_CLOSED"
  | "ALREADY_ENTERED"
  | "NO_RECONTACT_ID"
  | "NOT_IN_RECONTACT_LIST"
  | "RECONTACT_ALREADY_DONE"
  | "OTHER";

export const REASONS: Array<{ code: ReasonCode; status: string; description: string }> = [
  { code: "COMPLETE", status: "COMPLETE", description: "Completed the survey." },
  { code: "CLIENT_TERMINATE", status: "TERMINATE", description: "Screened out in the client's survey." },
  { code: "CLIENT_OVER_QUOTA", status: "OVER_QUOTA", description: "The client's survey or quota was full." },
  { code: "CLIENT_QUALITY", status: "QUALITY_TERM", description: "Removed by the client for quality." },
  { code: "CLIENT_CLOSED", status: "SURVEY_CLOSE", description: "The client's survey was closed." },
  { code: "CLIENT_REJECTED", status: "TERMINATE", description: "The client's system refused the respondent at entry." },
  { code: "INVALID_CALLBACK", status: "QUALITY_TERM", description: "The client's redirect back failed its security check." },
  { code: "PRESCREEN_NOT_QUALIFIED", status: "TERMINATE", description: "Did not qualify on our pre-screener." },
  { code: "QUOTA_FULL", status: "OVER_QUOTA", description: "The respondent's quota on our side was full." },
  { code: "FRAUD_CHECK", status: "TERMINATE", description: "Failed our fraud / quality check at entry." },
  { code: "BLOCKED_IP", status: "TERMINATE", description: "The IP is on our system block list." },
  { code: "DUPLICATE_IP", status: "TERMINATE", description: "The project allows one entry per IP and the IP already entered." },
  { code: "SECURITY_GROUP", status: "TERMINATE", description: "Already entered another survey of the same security group." },
  { code: "SENTRY_FAILED", status: "TERMINATE", description: "Failed (or skipped) the Sentry / Verisoul check." },
  { code: "SENTRY_FAILED_IP", status: "TERMINATE", description: "Someone on this IP already failed the Sentry / Verisoul check on this project." },
  { code: "COUNTRY_NOT_IN_STUDY", status: "SURVEY_CLOSE", description: "The respondent's country is not in this study." },
  { code: "NO_COUNTRY", status: "SURVEY_CLOSE", description: "The respondent's country could not be detected." },
  { code: "NO_UNIQUE_LINK_LEFT", status: "SURVEY_CLOSE", description: "The client's unique survey links ran out." },
  { code: "NO_SURVEY_LINK", status: "SURVEY_CLOSE", description: "The study has no client survey link." },
  { code: "PROJECT_CLOSED", status: "SURVEY_CLOSE", description: "The project was paused or closed." },
  { code: "NO_RECONTACT_ID", status: "SURVEY_CLOSE", description: "Recontact study: no respondent ID (recid) was sent." },
  { code: "NOT_IN_RECONTACT_LIST", status: "SURVEY_CLOSE", description: "Recontact study: the respondent ID is not on the client's list." },
  { code: "RECONTACT_ALREADY_DONE", status: "SURVEY_CLOSE", description: "Recontact study: this respondent already completed." },
  { code: "ALREADY_ENTERED", status: "", description: "Eligibility check only: this respondent ID already entered the project." },
  { code: "OTHER", status: "", description: "Any other reason." },
];

const OUTCOME_TO_STATUS: Record<string, string> = {
  COMPLETE: "COMPLETE",
  TERMINATE: "TERMINATE",
  OVERQUOTA: "OVER_QUOTA",
  OVER_QUOTA: "OVER_QUOTA",
  QUALITYTERM: "QUALITY_TERM",
  QUALITY_TERM: "QUALITY_TERM",
  CLOSE: "SURVEY_CLOSE",
  SURVEY_CLOSE: "SURVEY_CLOSE",
};

export function statusOf(outcome: string | null | undefined): string {
  return OUTCOME_TO_STATUS[String(outcome || "").toUpperCase()] || "";
}

/** The vendor-facing reason for a recorded finalSource and outcome. */
export function reasonCode(finalSource: string | null | undefined, outcome: string | null | undefined): ReasonCode {
  const src = String(finalSource || "").toUpperCase();
  const st = statusOf(outcome);
  if (st === "COMPLETE") return "COMPLETE";
  const direct = REASONS.find((r) => r.code === src);
  if (direct) return direct.code;
  if (src.startsWith("INVALID_SIGNATURE")) return "INVALID_CALLBACK";
  if (src.startsWith("PROVIDER_REJECT")) return "CLIENT_REJECTED";
  if (src === "PRESCREEN_FAIL") return "PRESCREEN_NOT_QUALIFIED";
  if (src === "QUOTA_LIMIT") return "QUOTA_FULL";
  if (src === "SENTRY_FAIL") return "FRAUD_CHECK";
  if (src === "SURVEY_CALLBACK" || src === "") {
    if (st === "TERMINATE") return src ? "CLIENT_TERMINATE" : "OTHER";
    if (st === "OVER_QUOTA") return src ? "CLIENT_OVER_QUOTA" : "OTHER";
    if (st === "QUALITY_TERM") return src ? "CLIENT_QUALITY" : "OTHER";
    if (st === "SURVEY_CLOSE") return src ? "CLIENT_CLOSED" : "PROJECT_CLOSED";
  }
  return "OTHER";
}
