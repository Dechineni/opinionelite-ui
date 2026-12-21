// File: src/app/api/projects/[projectId]/prescreen/[identifier]/answers/route.ts
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { recalculateProjectQuotas } from "@/lib/quotas/recalculateProjectQuotas";
import { isUsableExternalId } from "@/lib/identifiers";
import { zipInList, zipSet } from "@/lib/zipcodes";
import { CSEC_TITLE_PREFIX, csecForRespondent } from "@/lib/csec";

/** A tiny type so we don't import Prisma at runtime */
type PrismaClientLike = ReturnType<typeof getPrisma>;

const isUniqueViolation = (e: any) => {
  const msg = String(e?.message || "");

  return (
    (e && e.code === "P2002") ||
    /Unique constraint failed/i.test(msg) ||
    /duplicate key value violates unique constraint/i.test(msg)
  );
};

async function resolveProjectId(
  prisma: PrismaClientLike,
  projectIdOrCode: string
) {
  const project = await prisma.project.findFirst({
    where: {
      OR: [{ id: projectIdOrCode }, { code: projectIdOrCode }],
    },
    select: {
      id: true,
    },
  });

  if (!project) {
    throw new Error("Project not found");
  }

  return project.id;
}

type AnswerPayload = {
  questionId: string;
  value: string | string[];
};

/**
 * Process array items with limited concurrency to avoid CPU spikes on Edge.
 */
async function mapWithConcurrency<T, R>(
  arr: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const out: R[] = [];
  let i = 0;

  async function worker() {
    while (i < arr.length) {
      const idx = i++;
      out[idx] = await fn(arr[idx], idx);
    }
  }

  const workers = Array.from(
    {
      length: Math.max(1, Math.min(limit, arr.length)),
    },
    worker
  );

  await Promise.all(workers);

  return out;
}

function norm(v: unknown) {
  return String(v ?? "").trim().toLowerCase();
}

function parseNumberLike(val: unknown): number | null {
  const n = Number(
    String(val ?? "").replace(/[^\d.-]/g, "")
  );

  return Number.isFinite(n) ? n : null;
}

/**
 * Finalize an entrant when Prescreen fails.
 *
 * Do not use updateMany here. Cloudflare Edge uses Neon HTTP mode,
 * where Prisma updateMany may attempt a transaction.
 *
 * Tracking failure must not block the respondent from reaching
 * the Terminate Thanks page.
 */
async function finalizePrescreenFailure(
  prisma: PrismaClientLike,
  params: {
    projectId: string;
    supplierCode: string | null;
    externalId: string;
  }
): Promise<void> {
  const { projectId, supplierCode, externalId } = params;

  if (!isUsableExternalId(externalId)) {
    return;
  }
  
  try {
    let matchedEntry:
      | {
          id: string;
          supplierCode: string;
          finalOutcome: string | null;
        }
      | null = null;

    /*
     * Normal supplier traffic has all three values and can use the
     * compound unique key.
     */
    if (supplierCode) {
      matchedEntry = await prisma.supplierEntry.findUnique({
        where: {
          projectId_supplierCode_externalId: {
            projectId,
            supplierCode,
            externalId,
          },
        },
        select: {
          id: true,
          supplierCode: true,
          finalOutcome: true,
        },
      });
    }

    /*
     * Safe fallback for a request where supplierCode is missing or
     * does not match a legacy value.
     *
     * Only accept the fallback when exactly one entry exists for
     * the project and external ID.
     */
    if (!matchedEntry) {
      const candidates = await prisma.supplierEntry.findMany({
        where: {
          projectId,
          externalId,
        },
        select: {
          id: true,
          supplierCode: true,
          finalOutcome: true,
        },
        take: 2,
      });

      if (candidates.length === 1) {
        matchedEntry = candidates[0];
      } else if (candidates.length > 1) {
        console.warn(
          "Prescreen failure SupplierEntry finalization skipped because multiple entries matched:",
          {
            projectId,
            supplierCode,
            externalId,
            candidateSupplierCodes: candidates.map(
              (entry) => entry.supplierCode
            ),
          }
        );

        return;
      }
    }

    if (!matchedEntry) {
      console.warn(
        "No SupplierEntry found for Prescreen failure:",
        {
          projectId,
          supplierCode,
          externalId,
        }
      );

      return;
    }

    /*
     * Preserve the first final result if the Prescreen request is
     * submitted more than once.
     */
    if (matchedEntry.finalOutcome !== null) {
      console.log(
        "SupplierEntry already finalized; Prescreen failure update ignored:",
        {
          supplierEntryId: matchedEntry.id,
          projectId,
          supplierCode: matchedEntry.supplierCode,
          externalId,
          existingFinalOutcome: matchedEntry.finalOutcome,
        }
      );

      return;
    }

    await prisma.supplierEntry.update({
      where: {
        id: matchedEntry.id,
      },
      data: {
        currentStage: "FINALIZED",
        finalOutcome: "TERMINATE",
        finalOutcomeAt: new Date(),
        finalSource: "PRESCREEN_FAIL",
      },
    });

    console.log(
      "SupplierEntry finalized for Prescreen failure:",
      {
        supplierEntryId: matchedEntry.id,
        projectId,
        supplierCode: matchedEntry.supplierCode,
        externalId,
        finalOutcome: "TERMINATE",
      }
    );
  } catch (error) {
    console.error(
      "Failed to finalize SupplierEntry for Prescreen failure:",
      error
    );
  }
}
/**
 * Finalize an entrant when the matched quota has already closed.
 *
 * This is evaluated during Prescreen before the respondent
 * is allowed to continue into the survey.
 *
 * When a respondent selects an option that maps to a quota
 * whose status is already Close, the respondent is finalized
 * as OVER_QUOTA and the survey flow is stopped immediately.
 *
 * Do not use updateMany here. Cloudflare Edge uses Neon HTTP mode,
 * where Prisma updateMany may attempt a transaction.
 *
 * Tracking failure must not block the respondent from reaching
 * the Over Quota handling flow.
 */
async function finalizeOverQuota(
  prisma: PrismaClientLike,
  params: {
    projectId: string;
    supplierCode: string | null;
    externalId: string;
  }
): Promise<void> {
  const { projectId, supplierCode, externalId } = params;

  if (!isUsableExternalId(externalId)) {
    return;
  }

  try {
    let matchedEntry:
      | {
        id: string;
        supplierCode: string;
        finalOutcome: string | null;
      }
      | null = null;

    if (supplierCode) {
      matchedEntry = await prisma.supplierEntry.findUnique({
        where: {
          projectId_supplierCode_externalId: {
            projectId,
            supplierCode,
            externalId,
          },
        },
        select: {
          id: true,
          supplierCode: true,
          finalOutcome: true,
        },
      });
    }

    if (!matchedEntry) {
      const candidates =
        await prisma.supplierEntry.findMany({
          where: {
            projectId,
            externalId,
          },
          select: {
            id: true,
            supplierCode: true,
            finalOutcome: true,
          },
          take: 2,
        });

      if (candidates.length === 1) {
        matchedEntry = candidates[0];
      }
    }
    
    /*
     * No SupplierEntry could be resolved for this respondent.
     *
     * Over Quota tracking is best-effort only and should not
     * block the respondent flow when a matching entry cannot
     * be identified safely.
     */
    if (!matchedEntry) {
      return;
    }
    
    /*
     * Preserve the first final result if the respondent
     * has already been finalized by another callback or
     * prescreen outcome.
    */
    if (matchedEntry.finalOutcome !== null) {
      return;
    }

    await prisma.supplierEntry.update({
      where: {
        id: matchedEntry.id,
      },
      data: {
        currentStage: "FINALIZED",
        finalOutcome: "OVER_QUOTA",
        finalOutcomeAt: new Date(),
        finalSource: "QUOTA_LIMIT",
      },
    });
  } catch (error) {
    console.error(
      "Failed to finalize OVER_QUOTA:",
      error
    );
  }
}

export async function POST(
  req: Request,
  ctx: {
    params: Promise<{
      projectId: string;
      identifier: string;
    }>;
  }
) {
  const prisma = getPrisma();
  const { projectId, identifier } = await ctx.params;

  try {
    const body = await req.json();
    const recid = (body.recid || "").trim();

    const supplierId: string | null =
      typeof body?.supplierId === "string" &&
      body.supplierId.trim() !== ""
        ? body.supplierId.trim()
        : null;

    const raw: unknown = body?.answers;

    const answers: AnswerPayload[] = Array.isArray(raw)
      ? (raw as AnswerPayload[]).slice(0, 100)
      : [];

    const projId = await resolveProjectId(
      prisma,
      projectId
    );

    if (answers.length === 0) {
      await finalizePrescreenFailure(prisma, {
        projectId: projId,
        supplierCode: supplierId,
        externalId: identifier,
      });

      return NextResponse.json({
        ok: true,
        saved: 0,
        pass: false,
        projectId: projId,
        respondentId: identifier,
        supplierId,
        stage: "prescreen",
      });
    }

    // ---------- Ensure respondent ----------
    let respondentId: string | null = null;

    if (supplierId === null) {
      const found = await prisma.respondent.findFirst({
        where: {
          projectId: projId,
          externalId: identifier,
          supplierId: null,
        },
        select: {
          id: true,
        },
      });

      if (found) {
        respondentId = found.id;
      } else {
        try {
          const created =
            await prisma.respondent.create({
              data: {
                projectId: projId,
                externalId: identifier,
                supplierId: null,
                ...(recid?.trim() ? { recid } : {})
              },
              select: {
                id: true,
                recid : true
              },
            });

          respondentId = created.id;
        } catch (e) {
          if (isUniqueViolation(e)) {
            const again =
              await prisma.respondent.findFirst({
                where: {
                  projectId: projId,
                  externalId: identifier,
                  supplierId: null,
                },
                select: {
                  id: true,
                },
              });

            respondentId = again?.id ?? null;
          } else {
            throw e;
          }
        }
      }
    } else {
      const found = await prisma.respondent.findUnique({
        where: {
          projectId_externalId_supplierId: {
            projectId: projId,
            externalId: identifier,
            supplierId,
          },
        },
        select: {
          id: true,
        },
      });

      if (found) {
        respondentId = found.id;
      } else {
        try {
          const created =
            await prisma.respondent.create({
              data: {
                projectId: projId,
                externalId: identifier,
                supplierId,
                ...(recid?.trim() ? { recid } : {})
              },
              select: {
                id: true,
                recid : true
              },
            });

          respondentId = created.id;
        } catch (e) {
          if (isUniqueViolation(e)) {
            const again =
              await prisma.respondent.findUnique({
                where: {
                  projectId_externalId_supplierId: {
                    projectId: projId,
                    externalId: identifier,
                    supplierId,
                  },
                },
                select: {
                  id: true,
                },
              });

            respondentId = again?.id ?? null;
          } else {
            throw e;
          }
        }
      }
    }

    if (!respondentId) {
      return NextResponse.json(
        {
          error: "Failed to ensure respondent",
        },
        {
          status: 500,
        }
      );
    }

    const qids = answers.map((answer) =>
      String(answer.questionId)
    );

    const questions =
      await prisma.prescreenQuestion.findMany({
        where: {
          projectId: projId,
          id: {
            in: qids,
          },
        },
        select: {
          id: true,
          controlType: true,
          textMinLength: true,
          textMaxLength: true,
          textType: true,
          options: {
            orderBy: {
              sortOrder: "asc",
            },
            select: {
              label: true,
              value: true,
              enabled: true,
              validate: true,
            },
          },
        },
      });

    const questionMap = new Map(
      questions.map((question) => [
        question.id,
        question,
      ])
    );

    const filtered = answers.filter((answer) =>
      questionMap.has(String(answer.questionId))
    );

    if (filtered.length === 0) {
      await finalizePrescreenFailure(prisma, {
        projectId: projId,
        supplierCode: supplierId,
        externalId: identifier,
      });

      return NextResponse.json({
        ok: true,
        saved: 0,
        pass: false,
        projectId: projId,
        respondentId,
        supplierId,
        stage: "prescreen",
      });
    }

    // ---------- Write answers ----------
    const now = new Date();

    const results = await mapWithConcurrency(
      filtered,
      8,
      async (answer) => {
        const isArray = Array.isArray(answer.value);

        const selectedValues = isArray
          ? (answer.value as unknown[])
              .filter(
                (value) => typeof value === "string"
              )
              .slice(0, 50)
              .map((value) => String(value))
          : [];

        const answerText = isArray
          ? null
          : String(answer.value ?? "");

        const answerValue = isArray
          ? null
          : String(answer.value ?? "");

        try {
          await prisma.prescreenAnswer.deleteMany({
            where: {
              respondentId,
              questionId: String(answer.questionId),
            },
          });

          await prisma.prescreenAnswer.create({
            data: {
              projectId: projId,
              respondentId,
              questionId: String(
                answer.questionId
              ),
              answerText,
              answerValue,
              selectedValues,
              answeredAt: now,
            },
          });

          return true;
        } catch (e: any) {
          if (
            String(e?.message || "").includes(
              "Transactions are not supported in HTTP mode"
            )
          ) {
            return true;
          }

          return false;
        }
      }
    );

    const saved = results.reduce(
      (count, ok) => count + (ok ? 1 : 0),
      0
    );

    // ---------- Evaluate pass/fail ----------
    let pass = true;

    for (const answer of filtered) {
      const question = questionMap.get(
        String(answer.questionId)
      );

      if (!question) {
        pass = false;
        break;
      }

      const controlType = String(
        question.controlType || ""
      ).toUpperCase();

      if (controlType === "TEXT") {
        const rawValue = Array.isArray(answer.value)
          ? ""
          : String(answer.value ?? "").trim();

        if (!rawValue) {
          pass = false;
          break;
        }

        // ZIP / postal code: the limits are lengths, not a number range;
        // with a ZIP list on the question, a ZIP not in it is terminated
        if (String(question.textType || "").toUpperCase() === "ZIPCODE") {
          const zips = zipSet(Array.isArray(question.options) ? question.options : []);
          if (zips.size > 0 && !zipInList(rawValue, zips)) {
            pass = false;
            break;
          }
          continue;
        }

        const min = question.textMinLength ?? 0;
        const max = question.textMaxLength ?? 0;

        if (min || max) {
          const value = parseNumberLike(rawValue);

          if (value == null) {
            pass = false;
            break;
          }

          if (min && value < min) {
            pass = false;
            break;
          }

          if (max && value > max) {
            pass = false;
            break;
          }
        }

        continue;
      }

      const options = Array.isArray(
        question.options
      )
        ? question.options
        : [];

      const allowed = new Set(
        options
          .filter(
            (option) =>
              Boolean(option.enabled) &&
              Boolean(option.validate)
          )
          .map((option) =>
            norm(option.value || option.label || "")
          )
          .filter(Boolean)
      );

      /*
       * If no validate-enabled options exist, treat the
       * answered question as passed.
       */
      if (allowed.size === 0) {
        continue;
      }

      if (
        controlType === "RADIO" ||
        controlType === "DROPDOWN"
      ) {
        const value = Array.isArray(answer.value)
          ? ""
          : norm(answer.value);

        if (!value || !allowed.has(value)) {
          pass = false;
          break;
        }

        continue;
      }

      if (controlType === "CHECKBOX") {
        const picked = Array.isArray(answer.value)
          ? answer.value.map(norm)
          : [];

        const anyMatch = picked.some((value) =>
          allowed.has(value)
        );

        if (!anyMatch) {
          pass = false;
          break;
        }

        continue;
      }
    }

    // CSEC: a class the project terminates (CSEC panel) fails the pre-screener
    if (pass) {
      const proj = await prisma.project.findUnique({ where: { id: projId }, select: { csecTerminate: true } });
      const blocked = new Set((proj?.csecTerminate || []).map(String));
      if (blocked.size > 0) {
        const rows: { title: string; answerValue: string | null; selectedValues: string[] | null }[] = await prisma.$queryRaw`
          SELECT q."title", a."answerValue", a."selectedValues"
          FROM "PrescreenAnswer" a
          JOIN "PrescreenQuestion" q ON q."id" = a."questionId"
          WHERE a."respondentId" = ${respondentId} AND q."title" LIKE ${CSEC_TITLE_PREFIX + "%"}`;
        const csec = csecForRespondent(rows);
        if (csec && blocked.has(`${csec.country}:${csec.code}`)) pass = false;
      }
    }

    /*
     * Prescreen failure is a final respondent outcome.
     * Finalize SupplierEntry before the client redirects
     * to /Thanks?status=TERMINATE.
     */
    if (!pass) {
      await finalizePrescreenFailure(prisma, {
        projectId: projId,
        supplierCode: supplierId,
        externalId: identifier,
      });
    }

    /*
     * Quota fulfillment is evaluated after Prescreen passed.
     *
     * If the selected quota has already reached its target
     * completed and its status is Close, immediately finalize
     * the respondent as OVER_QUOTA and stop the survey flow.
    */
    if (pass) {

      //Ensures quota metrics and status are up-to-date before checking for closed quotas
      await recalculateProjectQuotas(projId);
        
      const closedQuotas = 
        await prisma.projectQuota.findMany({
          where: {
            projectId: projId,
            status: "Close",
            prescreenQuestionId: {
              not: null,
            },
          },
          select: {
            quotaName: true,
            prescreenQuestionId: true,
          },
        });

      const closedQuotaOptions =
        await prisma.prescreenOption.findMany({
          where: {
            questionId: {
              in: closedQuotas
                .map((quota) => quota.prescreenQuestionId)
                .filter(Boolean) as string[],
            },
          },
          select: {
            questionId: true,
            label: true,
            value: true,
          },
        });        

      const closedQuotaSet = new Set<string>();

      for (const quota of closedQuotas) {

        const normalizedQuotaName = quota.quotaName?.trim().toLowerCase() ?? "";

        const option = closedQuotaOptions.find(
          (opt) =>
            opt.questionId === quota.prescreenQuestionId &&
            (
              opt.label?.trim().toLowerCase() === normalizedQuotaName ||
              opt.value?.trim().toLowerCase() === normalizedQuotaName
            )
        );

        if (!option) {
          continue;
        }

        closedQuotaSet.add(
          `${quota.prescreenQuestionId}|${option.label
            .trim()
            .toLowerCase()}`
        );

        closedQuotaSet.add(
          `${quota.prescreenQuestionId}|${option.value
            .trim()
            .toLowerCase()}`
        );
      }
      /*
       * Match the respondent's selected Prescreen option against
       * any quota that has already been closed for this project.
      */
      const selectedClosedQuota =
        filtered.some((answer) => {

          if (
            typeof answer.value === "string"
          ) {
            return closedQuotaSet.has(
              `${answer.questionId}|${answer.value
                .trim()
                .toLowerCase()}`
            );
          }

          if (
            Array.isArray(answer.value)
          ) {
            return answer.value.some(
              (value) =>
                closedQuotaSet.has(
                  `${answer.questionId}|${String(
                    value
                  )
                    .trim()
                    .toLowerCase()}`
                )
            );
          }

          return false;
        });

      if (selectedClosedQuota) {

        if (isUsableExternalId(identifier)) {
          await finalizeOverQuota(
            prisma,
            {
              projectId: projId,
              supplierCode: supplierId,
              externalId: identifier,
            }
          );
        }

        let overQuotaRedirectUrl: string | null = null;

        const supplierRedirect =
          await prisma.surveyRedirect.findFirst({
            where: {
              projectId: projId,
              externalId: identifier,
            },
            orderBy: {
              createdAt: "desc",
            },
            select: {
              id: true,
            },
          });

        if (supplierRedirect) {
          overQuotaRedirectUrl =
            `/Thanks/Index?auth=40&pid=${supplierRedirect.id}`;
        }

        return NextResponse.json({
          ok: true,
          saved,
          pass: false,
          overQuota: true,
          redirectUrl: overQuotaRedirectUrl,
          projectId: projId,
          respondentId,
          supplierId,
          stage: "prescreen",
        });
      }
    }


    return NextResponse.json({
      ok: true,
      saved,
      pass,
      projectId: projId,
      respondentId,
      supplierId,
      stage: "prescreen",
    });
  } catch (err: any) {
    const msg = String(
      err?.message || "Failed to save answers"
    );

    if (
      msg.includes(
        "Transactions are not supported in HTTP mode"
      )
    ) {
      return NextResponse.json({
        ok: true,
        saved: 0,
        pass: false,
        stage: "prescreen",
      });
    }

    return NextResponse.json(
      {
        ok: false,
        error: msg,
        stage: "prescreen",
      },
      {
        status: 500,
      }
    );
  }
}