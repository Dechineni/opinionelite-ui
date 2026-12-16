// FILE: src/lib/respondent-exit.ts
// When a respondent cannot be sent to the client survey (the client rejected
// them, the survey link is missing, they already took part), record why and
// send them back to their supplier instead of showing a raw error page.

export type ExitStatus = "TERMINATE" | "OVER_QUOTA" | "CLOSE";

const OUTCOME: Record<ExitStatus, string> = {
  TERMINATE: "TERMINATE",
  OVER_QUOTA: "OVER_QUOTA",
  CLOSE: "SURVEY_CLOSE",
};

/** Map a client/provider error message to the outcome the supplier should get. */
export function classifyProviderError(message: string): ExitStatus {
  const m = String(message || "").toLowerCase();
  if (/(over.?quota|quota[^.]{0,40}(full|reached|complete|closed|filled|exceeded)|no (more )?(quota|room)|capacity)/.test(m)) {
    return "OVER_QUOTA";
  }
  if (/(survey|project|study|quota)[^.]{0,40}(closed|not live|not active|inactive|paused|ended|expired|not found|unavailable)|no longer|not open/.test(m)) {
    return "CLOSE";
  }
  return "TERMINATE";
}

/** Short reason kept with the outcome (finalSource) so drop-outs can be explained later. */
export function exitSource(prefix: string, message?: string): string {
  const clean = String(message || "")
    .replace(/\s+/g, " ")
    .replace(/[^\x20-\x7E]/g, "")
    .trim();
  return (clean ? `${prefix}: ${clean}` : prefix).slice(0, 180);
}

/** Record the outcome on the respondent's entry, only if none is recorded yet. Never throws. */
export async function recordExit(
  prisma: any,
  args: { projectId: string; supplierCode: string; externalId: string; status: ExitStatus; source: string }
): Promise<void> {
  if (!args.projectId || !args.supplierCode || !args.externalId) return;
  try {
    // one plain UPDATE: Prisma updateMany may open a transaction, which the
    // Neon HTTP driver on Cloudflare can't run (it failed silently on live)
    await prisma.$executeRaw`
      UPDATE "SupplierEntry"
      SET "currentStage" = 'FINALIZED', "finalOutcome" = ${OUTCOME[args.status]},
          "finalOutcomeAt" = now(), "finalSource" = ${args.source}
      WHERE "projectId" = ${args.projectId} AND "supplierCode" = ${args.supplierCode}
        AND "externalId" = ${args.externalId} AND "finalOutcome" IS NULL`;
  } catch (e) {
    console.error("recordExit failed:", e);
  }
}

/** URL that sends the respondent back to their supplier with this outcome. */
export function exitUrl(
  origin: string,
  args: { status: ExitStatus; projectKey: string; supplierId: string; externalId: string; recid?: string }
): string {
  const u = new URL("/Thanks/Return", origin);
  u.searchParams.set("status", args.status);
  u.searchParams.set("projectId", args.projectKey);
  if (args.supplierId) u.searchParams.set("supplierId", args.supplierId);
  if (args.externalId) u.searchParams.set("id", args.externalId);
  if (args.recid) u.searchParams.set("recid", args.recid);
  return u.toString();
}
