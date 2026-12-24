export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { exitUrl, recordExit, type ExitStatus } from "@/lib/respondent-exit";
import { getPrisma } from "@/lib/prisma";
import { isUsableExternalId } from "@/lib/identifiers";
import { validateDrakoAccess, requiresDrakoProtection } from "@/lib/drako/validation";
import { claimSurveyLink, respondentCountry, routeRespondent, type CountryRow } from "@/lib/survey-routing";
import { activeHashSecret, signUrl } from "@/lib/url-signing";
import { checkEntrySecurity, ipHash, requestIp } from "@/lib/respondent-security";
import { RECONTACT_1 } from "@/lib/recontact-links";
import { CSEC_TITLE_PREFIX, csecForRespondent, withCsecParam } from "@/lib/csec";

const isUniqueViolation = (e: any) => {
  const msg = String(e?.message || "");
  return (
    (e && e.code === "P2002") ||
    /Unique constraint failed/i.test(msg) ||
    /duplicate key value violates unique constraint/i.test(msg)
  );
};

/** 20-char URL-safe id, Edge-safe (no Node imports). */
function id20(): string {
  const abc =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(20);

  if (
    typeof globalThis !== "undefined" &&
    (globalThis as any).crypto &&
    typeof (globalThis as any).crypto.getRandomValues === "function"
  ) {
    (globalThis as any).crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  let s = "";
  for (let i = 0; i < bytes.length; i++) s += abc[bytes[i] % abc.length];
  return s;
}

/** Replace tokens like [identifier], {identifier}, [projectId], [supplierId], [externalId], [recid] */
function replaceTokens(template: string, map: Record<string, string>) {
  return template
    .replace(/\[([^\]]+)\]/g, (_, k) => map[k] ?? "")
    .replace(/\{([^}]+)\}/g, (_, k) => map[k] ?? "");
}

/** Simple scheme whitelist */
function isAllowedScheme(u: URL) {
  return u.protocol === "http:" || u.protocol === "https:";
}

/* ----------------------- ultra-light memory cache ----------------------- */
type CacheValue = {
  id: string;
  code: string;
  template: string;
  projectType: string;
  /** "SINGLE" | "MULTI" (unique client link per respondent) */
  linkType: string;
  countryCode: string | null;
  countryLinkMode: string | null;
  countries: CountryRow[];
  /** client's Secure URLs (hashing) secret when switched on, else null */
  hashSecret: string | null;
  /** entry checks: one entry per IP, and the project's security group */
  uniqueIp: boolean;
  uniqueIpDepth: number | null;
  groupId: string | null;
  /** CSEC questions on the pre-screener: add CSEC=<code> to the client link */
  csec: boolean;
  /** CloudResearch Sentry on: a stored Sentry + Verisoul pass is required */
  sentry: boolean;
};

type CacheEntry = { v: CacheValue; exp: number };
type MemCache = Map<string, CacheEntry>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const G: any = globalThis as any;
const MEM_TTL_MS = 5 * 60 * 1000;
const mem: MemCache = (G.__surveyLiveCache ??= new Map<string, CacheEntry>());

function memGet(k: string): CacheValue | null {
  const e = mem.get(k);
  if (!e) return null;
  if (Date.now() > e.exp) {
    mem.delete(k);
    return null;
  }
  return e.v;
}

function memPut(k: string, v: CacheValue) {
  mem.set(k, { v, exp: Date.now() + MEM_TTL_MS });
}

/** Resolve project by id or code with only what we need (with timeout) */
async function loadProjectBasicsWithTimeout(
  prisma: ReturnType<typeof getPrisma>,
  key: string,
  ms = 1500
) {
  return Promise.race([
    prisma.project.findFirst({
      where: { OR: [{ id: key }, { code: key }] },
      select: {
        id: true,
        code: true,
        surveyLiveUrl: true,
        projectType: true,
        surveyLinkType: true,
        countryCode: true,
        countryLinkMode: true,
        countries: { select: { countryCode: true, surveyLiveUrl: true } },
        client: { select: { urlHashEnabled: true, urlHashSecret: true } },
        uniqueIp: true,
        uniqueIpDepth: true,
        groupId: true,
        sentryEnabled: true,
        preScreen: true,
        prescreenQuestions: { where: { title: { startsWith: CSEC_TITLE_PREFIX } }, select: { id: true }, take: 1 },
      },
    }),
    new Promise<null>((_, rej) =>
      setTimeout(() => rej(new Error("db-timeout")), ms)
    ),
  ]) as Promise<{
    id: string;
    code: string;
    surveyLiveUrl: string | null;
    projectType: string | null;
    surveyLinkType: string | null;
    countryCode: string | null;
    countryLinkMode: string | null;
    countries: CountryRow[];
    client: { urlHashEnabled: boolean; urlHashSecret: string | null } | null;
    uniqueIp: boolean;
    uniqueIpDepth: number | null;
    groupId: string | null;
    sentryEnabled: boolean;
    preScreen: boolean;
    prescreenQuestions: { id: string }[];
  } | null>;
}

/** Env flag: set REDIRECT_LOG="off" to skip DB log writes */
const LOG_REDIRECT =
  (process.env.REDIRECT_LOG || "on").toLowerCase() !== "off";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ projectId: string }> }
) {
  const prisma = getPrisma();
  const { projectId } = await ctx.params;

  const url = new URL(req.url);
  const supplierId = (url.searchParams.get("supplierId") || "").trim();
  const externalId = (url.searchParams.get("id") || "").trim();
  const requiresProtection = await requiresDrakoProtection(prisma, supplierId, externalId);

  if (requiresProtection) {
    const validation =
      await validateDrakoAccess(
        prisma,
        projectId,
        supplierId
      );

    if (!validation.valid) {
      return NextResponse.json(
        {
          error:
            "This survey is currently unavailable.",
        },
        {
          status: validation.status,
        }
      );
    }
  }

  const recid = (url.searchParams.get("recid") || "").trim();
  const usableExternalId = isUsableExternalId(externalId);

  // send the respondent back to the supplier instead of showing a raw error
  const exitTo = async (status: ExitStatus, source: string | null, realProjectId?: string, projectKey?: string) => {
    if (source && realProjectId && supplierId && externalId) {
      await recordExit(prisma, { projectId: realProjectId, supplierCode: supplierId, externalId, status, source });
    }
    return NextResponse.redirect(
      exitUrl(url.origin, { status, projectKey: projectKey || projectId, supplierId, externalId, recid }),
      302
    );
  };

  const cached = memGet(`live:${projectId}`);

  let projectIdReal = projectId;
  let haveRealId = false;
  let projectCodeReal = projectId;
  let projectTypeReal = "Adhocs";
  let template = cached?.template ?? "";
  let effectiveRecid = recid;
  let linkType = cached?.linkType ?? "SINGLE";
  let primaryCountry: string | null = cached?.countryCode ?? null;
  let countryLinkMode: string | null = cached?.countryLinkMode ?? null;
  let extraCountries: CountryRow[] = cached?.countries ?? [];
  let hashSecret: string | null = cached?.hashSecret ?? null;
  let uniqueIp = cached?.uniqueIp ?? false;
  let uniqueIpDepth: number | null = cached?.uniqueIpDepth ?? null;
  let groupId: string | null = cached?.groupId ?? null;
  let csecOn = cached?.csec ?? false;
  let sentryOn = cached?.sentry ?? false;

  if (cached) {
    projectIdReal = cached.id;
    projectCodeReal = cached.code || projectId;
    projectTypeReal = cached.projectType || "Adhocs";
    haveRealId = true;
  } else {
    try {
      // busy database: wait longer and try once more before giving up
      let project: Awaited<ReturnType<typeof loadProjectBasicsWithTimeout>>;
      try {
        project = await loadProjectBasicsWithTimeout(prisma, projectId, 4000);
      } catch (first: any) {
        if (first?.message !== "db-timeout") throw first;
        project = await loadProjectBasicsWithTimeout(prisma, projectId, 6000);
      }
      if (!project) {
        return NextResponse.json({ error: "Project not found." }, { status: 404 });
      }

      projectIdReal = project.id;
      projectCodeReal = project.code;
      projectTypeReal = project.projectType || "Adhocs";
      haveRealId = true;
      template = (project.surveyLiveUrl || "").trim();
      linkType = project.surveyLinkType || "SINGLE";
      primaryCountry = project.countryCode;
      countryLinkMode = project.countryLinkMode;
      extraCountries = project.countries || [];
      hashSecret = activeHashSecret(project.client);
      uniqueIp = !!project.uniqueIp;
      uniqueIpDepth = project.uniqueIpDepth ?? null;
      groupId = project.groupId ?? null;
      csecOn = !!project.preScreen && project.prescreenQuestions.length > 0;
      sentryOn = !!project.sentryEnabled;
      const perCountryLinks =
        countryLinkMode === "PER_COUNTRY" && extraCountries.some((c) => (c.surveyLiveUrl || "").trim());

      // Recontact-1 takes each respondent's own link from the uploaded list
      if (!template && linkType !== "MULTI" && !perCountryLinks && project.projectType !== RECONTACT_1) {
        // no client survey link (e.g. an old client API project): close, back to supplier
        return exitTo("CLOSE", "NO_SURVEY_LINK", project.id, project.code || project.id);
      }

      const cacheValue: CacheValue = {
        id: project.id,
        code: project.code,
        template,
        projectType: projectTypeReal,
        linkType,
        countryCode: primaryCountry,
        countryLinkMode,
        countries: extraCountries,
        hashSecret,
        uniqueIp,
        uniqueIpDepth,
        groupId,
        csec: csecOn,
        sentry: sentryOn,
      };

      memPut(`live:${projectId}`, cacheValue);
      memPut(`live:${project.id}`, cacheValue);
      memPut(`live:${project.code}`, cacheValue);
    } catch (e: any) {
      if (!cached) {
        const msg =
          e?.message === "db-timeout"
            ? "Database timeout while resolving survey link."
            : "Failed to resolve project survey link.";
        return NextResponse.json({ error: msg }, { status: 504 });
      }
    }
  }

  // If recid is not coming from URL, try to find an existing stored recid.
  // Priority: SurveyRedirect -> Respondent -> SupplierEntry.
  if (!effectiveRecid && haveRealId && usableExternalId) {
    const surveyRedirectRecid = await prisma.surveyRedirect.findFirst({
      where: {
        projectId: projectIdReal,
        supplierId,
        externalId,
      },
      select: {
        recid: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (surveyRedirectRecid?.recid) {
      effectiveRecid = surveyRedirectRecid.recid;
    } else {
      const respondentRecid = await prisma.respondent.findFirst({
        where: {
          projectId: projectIdReal,
          supplierId,
          externalId,
        },
        select: {
          recid: true,
        },
        orderBy: {
          createdAt: "desc",
        },
      });

      if (respondentRecid?.recid) {
        effectiveRecid = respondentRecid.recid;
      } else if (supplierId) {
        const supplierEntryRecid = await prisma.supplierEntry.findFirst({
          where: {
            projectId: projectIdReal,
            supplierCode: supplierId,
            externalId,
          },
          select: {
            recid: true,
          },
          orderBy: {
            firstEnteredAt: "desc",
          },
        });

        if (supplierEntryRecid?.recid) {
          effectiveRecid = supplierEntryRecid.recid;
        }
      }
    }
  }

  let hasIdentifierToken =
    /\[identifier\]/i.test(template) || /\{identifier\}/i.test(template);

  const hasRecidToken = /\[recid\]/i.test(template) || /\{recid\}/i.test(template);

  const isRecontactProject = projectTypeReal === "Recontact";

  /**
   * Single-parameter Recontact client flow:
   * - Project type is Recontact
   * - Client Survey Live URL contains [identifier]
   * - Client Survey Live URL does not contain [recid]
   *
   * In this mode, [identifier] is replaced with recid instead of OE generated pid/rid.
   */
  const isSingleParameterRecontactFlow =
    isRecontactProject && hasIdentifierToken && !hasRecidToken;

  if (isSingleParameterRecontactFlow && !effectiveRecid) {
    return NextResponse.json(
      {
        error: "Recontact recid is required for single-parameter client flow.",
        projectId: projectCodeReal || projectIdReal,
        supplierId,
      },
      { status: 400 }
    );
  }

  // Look for existing SurveyRedirect by natural key.
  let reusableRedirect: { id: string; result: string | null } | null = null;

  if (haveRealId && usableExternalId && supplierId) {
    const existingRedirect = await prisma.surveyRedirect.findFirst({
      where: {
        projectId: projectIdReal,
        supplierId,
        externalId,
      },
      select: {
        id: true,
        result: true,
      },
      orderBy: { createdAt: "desc" },
    });

    if (existingRedirect) {
      // final result means already attempted
      if (existingRedirect.result) {
        if (supplierId && externalId) return exitTo("TERMINATE", null);
        return NextResponse.json(
          {
            error: "Survey already attempted.",
            projectId: projectCodeReal || projectIdReal,
            supplierId,
            priorPid: existingRedirect.id,
            priorResult: existingRedirect.result,
          },
          { status: 409 }
        );
      }

      // null result means stale/in-progress row -> reuse it
      reusableRedirect = existingRedirect;
    }
  }

  /**
   * Additional protection for single-parameter Recontact clients.
   *
   * Current existing flow already protects same externalId reattempts.
   * This block protects same recid reattempts for this project/supplier when
   * recid is being sent as the client's only dynamic identifier.
   */
  if (
    isSingleParameterRecontactFlow &&
    haveRealId &&
    supplierId &&
    effectiveRecid
  ) {
    const finalizedRedirectByRecid = await prisma.surveyRedirect.findFirst({
      where: {
        projectId: projectIdReal,
        supplierId,
        recid: effectiveRecid,
        result: {
          not: null,
        },
      },
      select: {
        id: true,
        externalId: true,
        result: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (finalizedRedirectByRecid) {
      return NextResponse.json(
        {
          error: "Survey already attempted.",
          projectId: projectCodeReal || projectIdReal,
          supplierId,
          recid: effectiveRecid,
          priorPid: finalizedRedirectByRecid.id,
          priorExternalId: finalizedRedirectByRecid.externalId,
          priorResult: finalizedRedirectByRecid.result,
        },
        { status: 409 }
      );
    }

    const finalizedSupplierEntryByRecid = await prisma.supplierEntry.findFirst({
      where: {
        projectId: projectIdReal,
        supplierCode: supplierId,
        recid: effectiveRecid,
        finalOutcome: {
          not: null,
        },
      },
      select: {
        id: true,
        externalId: true,
        finalOutcome: true,
      },
      orderBy: {
        finalOutcomeAt: "desc",
      },
    });

    if (finalizedSupplierEntryByRecid) {
      return NextResponse.json(
        {
          error: "Survey already attempted.",
          projectId: projectCodeReal || projectIdReal,
          supplierId,
          recid: effectiveRecid,
          priorExternalId: finalizedSupplierEntryByRecid.externalId,
          priorResult: finalizedSupplierEntryByRecid.finalOutcome,
        },
        { status: 409 }
      );
    }

    const pendingRedirectsByRecid = await prisma.surveyRedirect.findMany({
      where: {
        projectId: projectIdReal,
        supplierId,
        recid: effectiveRecid,
        result: null,
      },
      select: {
        id: true,
        externalId: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 5,
    });

    const pendingOtherExternalId = pendingRedirectsByRecid.find(
      (row) => row.externalId !== externalId
    );

    if (pendingOtherExternalId) {
      return NextResponse.json(
        {
          error: "Survey already in progress for this recid.",
          projectId: projectCodeReal || projectIdReal,
          supplierId,
          recid: effectiveRecid,
          priorPid: pendingOtherExternalId.id,
          priorExternalId: pendingOtherExternalId.externalId,
        },
        { status: 409 }
      );
    }
  }

  // best-effort respondent ensure
  if (haveRealId && usableExternalId) {
    try {
      if (supplierId) {
        const found = await prisma.respondent.findUnique({
          where: {
            projectId_externalId_supplierId: {
              projectId: projectIdReal,
              externalId,
              supplierId,
            },
          },
          select: { id: true },
        });

        if (!found) {
          try {
            await prisma.respondent.create({
              data: {
                projectId: projectIdReal,
                externalId,
                supplierId,
                ...(effectiveRecid?.trim() ? { recid: effectiveRecid } : {}),
              },
            });
          } catch (e) {
            if (!isUniqueViolation(e)) throw e;
          }
        }
      } else {
        const found = await prisma.respondent.findFirst({
          where: { projectId: projectIdReal, externalId, supplierId: null },
          select: { id: true },
        });

        if (!found) {
          try {
            await prisma.respondent.create({
              data: {
                projectId: projectIdReal,
                externalId,
                supplierId: null,
                ...(effectiveRecid?.trim() ? { recid: effectiveRecid } : {}),
              },
            });
          } catch (e) {
            if (!isUniqueViolation(e)) throw e;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // New attempt only: blocked IP, one entry per IP, security group (Project Group).
  // A respondent coming back to their own attempt is never blocked by it.
  if (!reusableRedirect && haveRealId && usableExternalId && supplierId && externalId) {
    // Sentry projects: only a stored Sentry pass (and no Verisoul fail) gets in; the link itself is not trusted
    if (sentryOn) {
      const res = await prisma.sentryRespondentResult
        .findFirst({
          where: { projectId: projectIdReal, externalId, supplierCode: { in: [supplierId, ""] } },
          select: { sentryResult: true, verisoulResult: true },
          orderBy: { lastSeenAt: "desc" },
        })
        .catch((e: any) => {
          console.error("[survey-live] Sentry result lookup failed:", e);
          return undefined;
        });
      // undefined = lookup failed: don't punish the respondent for our database
      if (res !== undefined) {
        const verisoulBad = /^FAIL/.test(String(res?.verisoulResult || "").toUpperCase());
        if (!res || res.sentryResult !== "PASS" || verisoulBad) {
          return exitTo("TERMINATE", "SENTRY_FAILED", projectIdReal, projectCodeReal || projectIdReal);
        }
      }
    }
    const block = await checkEntrySecurity(prisma, {
      projectId: projectIdReal,
      supplierCode: supplierId,
      externalId,
      ipHash: await ipHash(requestIp(req)),
      uniqueIp,
      uniqueIpDepth,
      groupId,
      sentry: sentryOn,
    }).catch((e) => {
      console.error("[survey-live] entry security check failed:", e);
      return null;
    });
    if (block) return exitTo("TERMINATE", block, projectIdReal, projectCodeReal || projectIdReal);
  }

  // Reuse old pid if null-result row exists.
  const pid = reusableRedirect?.id || id20();

  // ---- country (multi-country studies) and unique client link (multi-link) ----
  // closed for this respondent: record why and send them back to their supplier
  const closeBack = (reason: string) =>
    exitTo("CLOSE", haveRealId ? reason : null, projectIdReal, projectCodeReal || projectIdReal);
  const multiCountry = extraCountries.length > 0;
  // Recontact-1 always uses its respondent list, never the unique-link pool,
  // whatever the Single/Multi setting says (SR15709 had Multi link set)
  const useLinkPool = linkType === "MULTI" && projectTypeReal !== RECONTACT_1;
  if (multiCountry || useLinkPool) {
    let storedCountry: string | null = null;
    if (multiCountry && haveRealId && supplierId && externalId) {
      const e = await prisma.supplierEntry.findUnique({
        where: { projectId_supplierCode_externalId: { projectId: projectIdReal, supplierCode: supplierId, externalId } },
        select: { countryCode: true },
      });
      storedCountry = e?.countryCode ?? null;
    }
    const decision = routeRespondent({
      primaryCountry,
      extraCountries,
      countryLinkMode,
      baseTemplate: template,
      respondentCountry: respondentCountry({
        param: url.searchParams.get("country"),
        stored: storedCountry,
        ip: req.headers.get("cf-ipcountry"),
      }),
    });
    // respondent's country is not one of the study's countries: back to the supplier as closed
    if (!decision.ok) return closeBack(decision.reason);
    template = decision.template;
    if (useLinkPool) {
      const claimed = await claimSurveyLink(prisma, {
        projectId: projectIdReal,
        pid,
        claimCountry: decision.claimCountry,
        supplierCode: supplierId,
        externalId,
      });
      // no unused client link left: back to the supplier as closed
      if (!claimed) return closeBack("NO_UNIQUE_LINK_LEFT");
      template = claimed;
    }
    hasIdentifierToken = /\[identifier\]/i.test(template) || /\{identifier\}/i.test(template);
  }

  // ---- Recontact-1: the respondent ID (recid) picks the respondent's own client link ----
  if (projectTypeReal === RECONTACT_1) {
    if (!effectiveRecid) return closeBack("NO_RECONTACT_ID");
    const own = await prisma.recontactLink.findUnique({
      where: { projectId_recid: { projectId: projectIdReal, recid: effectiveRecid } },
      select: { id: true, url: true },
    });
    if (!own) return closeBack("NOT_IN_RECONTACT_LIST");
    const doneBefore = await prisma.surveyRedirect.findFirst({
      where: { projectId: projectIdReal, recid: effectiveRecid, result: "COMPLETE", NOT: { id: pid } },
      select: { id: true },
    });
    if (doneBefore) return closeBack("RECONTACT_ALREADY_DONE");
    template = own.url;
    hasIdentifierToken = /\[identifier\]/i.test(template) || /\{identifier\}/i.test(template);
    await prisma.$executeRaw`
      UPDATE "RecontactLink"
      SET "firstUsedAt" = coalesce("firstUsedAt", now()), "lastPid" = ${pid}, "lastExternalId" = ${externalId || null}
      WHERE "id" = ${own.id}`.catch((e: unknown) => console.error("[survey-live] recontact link mark failed:", e));
  }

  if (!template) return closeBack("NO_SURVEY_LINK");

  const identifierForClient = isSingleParameterRecontactFlow
    ? effectiveRecid
    : pid;

  const replaced = replaceTokens(template, {
    // projectId is external-facing here, so use the project code such as SR0649.
    projectId: projectCodeReal || projectIdReal,
    projectCode: projectCodeReal || projectIdReal,
    projectDbId: projectIdReal,
    supplierId,
    identifier: identifierForClient,
    externalId,
    recid: effectiveRecid,
  });

  let absolute: URL;
  try {
    absolute = new URL(replaced);
  } catch {
    const base = (process.env.SURVEY_PROVIDER_BASE_URL || "").trim();
    if (!base) {
      return NextResponse.json(
        { error: "SURVEY_PROVIDER_BASE_URL is not set and live URL is relative." },
        { status: 500 }
      );
    }
    absolute = new URL(replaced, base);
  }

  if (!isAllowedScheme(absolute)) {
    return NextResponse.json(
      { error: "Live URL must use http(s) scheme." },
      { status: 400 }
    );
  }

  if (!hasIdentifierToken) {
    if (!absolute.searchParams.has("rid")) {
      absolute.searchParams.set("rid", pid);
    }
  }

  // CSEC: the respondent's socio-economic class from their pre-screen answers -> CSEC=<code>
  if (csecOn && haveRealId && externalId) {
    try {
      const rows: { title: string; answerValue: string | null; selectedValues: string[] | null }[] = await prisma.$queryRaw`
        SELECT q."title", a."answerValue", a."selectedValues"
        FROM "PrescreenAnswer" a
        JOIN "PrescreenQuestion" q ON q."id" = a."questionId"
        JOIN "Respondent" r ON r."id" = a."respondentId"
        WHERE a."projectId" = ${projectIdReal}
          AND r."externalId" = ${externalId}
          AND r."supplierId" IS NOT DISTINCT FROM ${supplierId || null}::text
          AND q."title" LIKE ${CSEC_TITLE_PREFIX + "%"}`;
      const csec = csecForRespondent(rows, primaryCountry);
      if (csec) withCsecParam(absolute, csec.code);
    } catch (e) {
      console.error("[survey-live] CSEC failed:", e);
    }
  }

  // client requires Secure URLs (e.g. MarketVision): sign the whole final link
  const destination = hashSecret ? await signUrl(absolute.toString(), hashSecret) : absolute.toString();

  if (LOG_REDIRECT && haveRealId && usableExternalId) {
    try {
      if (reusableRedirect) {
        await prisma.surveyRedirect.update({
          where: { id: reusableRedirect.id },
          data: {
            destination,
            ...(effectiveRecid?.trim() ? { recid: effectiveRecid } : {}),
          },
        });
      } else {
        await prisma.surveyRedirect.create({
          data: {
            id: pid,
            projectId: projectIdReal,
            supplierId: supplierId || null,
            externalId: externalId || null,
            destination,
            ...(effectiveRecid?.trim() ? { recid: effectiveRecid } : {}),
          },
        });
      }
    } catch (e) {
      if (isUniqueViolation(e)) {
        // In case of race condition, reuse existing null-result row.
        const existingRedirect = await prisma.surveyRedirect.findFirst({
          where: {
            projectId: projectIdReal,
            supplierId,
            externalId,
          },
          select: { id: true, result: true },
          orderBy: { createdAt: "desc" },
        });

        if (existingRedirect?.result) {
          if (supplierId && externalId) return exitTo("TERMINATE", null);
          return NextResponse.json(
            {
              error: "Survey already attempted.",
              projectId: projectCodeReal || projectIdReal,
              supplierId,
              priorPid: existingRedirect.id,
              priorResult: existingRedirect.result,
            },
            { status: 409 }
          );
        }

        if (existingRedirect) {
          const identifierForExistingClient = isSingleParameterRecontactFlow
            ? effectiveRecid
            : existingRedirect.id;

          const existingReplaced = replaceTokens(template, {
            // projectId is external-facing here, so use the project code such as SR0649.
            projectId: projectCodeReal || projectIdReal,
            projectCode: projectCodeReal || projectIdReal,
            projectDbId: projectIdReal,
            supplierId,
            identifier: identifierForExistingClient,
            externalId,
            recid: effectiveRecid,
          });

          let existingAbsolute: URL;
          try {
            existingAbsolute = new URL(existingReplaced);
          } catch {
            const base = (process.env.SURVEY_PROVIDER_BASE_URL || "").trim();
            if (!base) {
              return NextResponse.json(
                {
                  error:
                    "SURVEY_PROVIDER_BASE_URL is not set and live URL is relative.",
                },
                { status: 500 }
              );
            }
            existingAbsolute = new URL(existingReplaced, base);
          }

          if (!isAllowedScheme(existingAbsolute)) {
            return NextResponse.json(
              { error: "Live URL must use http(s) scheme." },
              { status: 400 }
            );
          }

          if (!hasIdentifierToken && !existingAbsolute.searchParams.has("rid")) {
            existingAbsolute.searchParams.set("rid", existingRedirect.id);
          }

          const existingDestination = hashSecret
            ? await signUrl(existingAbsolute.toString(), hashSecret)
            : existingAbsolute.toString();

          await prisma.surveyRedirect.update({
            where: { id: existingRedirect.id },
            data: {
              destination: existingDestination,
              ...(effectiveRecid?.trim() ? { recid: effectiveRecid } : {}),
            },
          });

          return NextResponse.redirect(existingDestination, { status: 302 });
        }
      }

      throw e;
    }
  }

  return NextResponse.redirect(destination, { status: 302 });
}
