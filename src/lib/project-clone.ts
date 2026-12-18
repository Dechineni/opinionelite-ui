// FILE: src/lib/project-clone.ts
// Copy the set-up of one project onto a newly created one (the clone). The new
// project's own fields come from the New Project form, where everything is
// editable; this copies what lives outside that form. Respondent data, counts and
// unused unique links are never copied.

import { buildSupplierUrl } from "@/lib/supplier-url";
import { insertOptions } from "@/lib/prescreen-options";
import { RECONTACT_1 } from "./recontact-links";

export type CloneParts = {
  /** client survey links, link type, the study's countries */
  surveyLinks?: boolean;
  /** prescreen questions and their options */
  prescreen?: boolean;
  /** quotas (needs prescreen for question-based quotas) */
  quotas?: boolean;
  /** supplier mappings: quota, click quota, CPI, redirects, traffic */
  suppliers?: boolean;
};

export type CloneResult = { surveyLinks: boolean; countries: number; questions: number; quotas: number; suppliers: number };

export async function cloneProjectSetup(
  prisma: any,
  args: { fromId: string; toId: string; origin: string; parts: CloneParts }
): Promise<CloneResult> {
  const out: CloneResult = { surveyLinks: false, countries: 0, questions: 0, quotas: 0, suppliers: 0 };
  const [from, to] = await Promise.all([
    prisma.project.findUnique({
      where: { id: args.fromId },
      select: {
        id: true, surveyLinkType: true, surveyLiveUrl: true, surveyTestUrl: true, countryLinkMode: true,
        countries: { select: { countryCode: true, languageCode: true, surveyLiveUrl: true, surveyTestUrl: true } },
      },
    }),
    prisma.project.findUnique({ where: { id: args.toId }, select: { id: true, code: true, projectType: true } }),
  ]);
  if (!from || !to) throw new Error("Project not found");

  // 1) client links + countries
  if (args.parts.surveyLinks) {
    await prisma.project.update({
      where: { id: to.id },
      data: {
        // a Recontact-1 copy never takes the unique-link pool setting
        surveyLinkType: to.projectType === RECONTACT_1 ? "SINGLE" : from.surveyLinkType ?? "SINGLE",
        surveyLiveUrl: from.surveyLiveUrl,
        surveyTestUrl: from.surveyTestUrl,
        countryLinkMode: from.countryLinkMode ?? "SHARED",
      },
    });
    for (const c of from.countries) {
      await prisma.projectCountry.upsert({
        where: { projectId_countryCode: { projectId: to.id, countryCode: c.countryCode } },
        create: {
          projectId: to.id,
          countryCode: c.countryCode,
          languageCode: c.languageCode,
          surveyLiveUrl: c.surveyLiveUrl,
          surveyTestUrl: c.surveyTestUrl,
        },
        update: { languageCode: c.languageCode, surveyLiveUrl: c.surveyLiveUrl, surveyTestUrl: c.surveyTestUrl },
      });
      out.countries++;
    }
    out.surveyLinks = true;
  }

  // 2) prescreen questions + options (old question id -> new id, for quotas)
  const questionMap = new Map<string, string>();
  if (args.parts.prescreen) {
    const qs = await prisma.prescreenQuestion.findMany({
      where: { projectId: from.id },
      orderBy: { sortOrder: "asc" },
      include: { options: { orderBy: { sortOrder: "asc" } } },
    });
    for (const q of qs) {
      const created = await prisma.prescreenQuestion.create({
        data: {
          projectId: to.id,
          title: q.title,
          question: q.question,
          controlType: q.controlType,
          textMinLength: q.textMinLength,
          textMaxLength: q.textMaxLength,
          textType: q.textType,
          sortOrder: q.sortOrder,
        },
        select: { id: true },
      });
      questionMap.set(q.id, created.id);
      if (q.options?.length) {
        await insertOptions(
          prisma,
          created.id,
          q.options.map((o: any) => ({
            label: o.label, value: o.value, sortOrder: o.sortOrder, enabled: o.enabled, validate: o.validate, quota: o.quota,
          }))
        );
      }
      out.questions++;
    }
  }

  // 3) quotas: targets copied, all counts start at zero
  if (args.parts.quotas) {
    const quotas = await prisma.projectQuota.findMany({ where: { projectId: from.id }, orderBy: { sortOrder: "asc" } });
    for (const q of quotas) {
      // a question-based quota needs its question copied too
      const newQuestionId = q.prescreenQuestionId ? questionMap.get(q.prescreenQuestionId) : null;
      if (q.prescreenQuestionId && !newQuestionId) continue;
      await prisma.projectQuota.create({
        data: {
          projectId: to.id,
          prescreenQuestionId: newQuestionId ?? null,
          prescreenQuestionTitle: q.prescreenQuestionTitle,
          quotaName: q.quotaName,
          status: "Open",
          targetCompletes: q.targetCompletes,
          quotaCount: q.quotaCount,
          quotaPercent: q.quotaPercent,
          sortOrder: q.sortOrder,
        },
      });
      out.quotas++;
    }
  }

  // 4) supplier mappings (a supplier already on the new project, e.g. Test Supplier, is left as is)
  if (args.parts.suppliers) {
    const maps = await prisma.projectSupplierMap.findMany({
      where: { projectId: from.id },
      include: { supplier: { select: { code: true } } },
    });
    const have = new Set(
      (await prisma.projectSupplierMap.findMany({ where: { projectId: to.id }, select: { supplierId: true } })).map(
        (m: any) => m.supplierId
      )
    );
    for (const m of maps) {
      if (have.has(m.supplierId)) continue;
      await prisma.projectSupplierMap.create({
        data: {
          projectId: to.id,
          supplierId: m.supplierId,
          quota: m.quota,
          clickQuota: m.clickQuota,
          cpi: m.cpi,
          redirectionType: m.redirectionType,
          postBackUrl: m.postBackUrl,
          completeUrl: m.completeUrl,
          terminateUrl: m.terminateUrl,
          overQuotaUrl: m.overQuotaUrl,
          qualityTermUrl: m.qualityTermUrl,
          surveyCloseUrl: m.surveyCloseUrl,
          allowTraffic: m.allowTraffic,
          testLinkEnabled: m.testLinkEnabled,
          supplierUrl: buildSupplierUrl({
            uiBase: args.origin,
            projectCode: to.code,
            supplierCode: m.supplier?.code || "",
            projectType: to.projectType || "Adhocs",
          }),
        },
      });
      out.suppliers++;
    }
  }
  return out;
}
