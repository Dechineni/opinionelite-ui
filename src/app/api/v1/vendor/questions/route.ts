// GET /api/v1/vendor/questions
// The questions we target and set quotas on, with the keys and answer codes a
// vendor can map to its own profile and pass on the entry link
// (p_<questionKey>=<answer code or text>; several answers joined with "|").
//
//   library: our pre-screener question bank (regular projects). English.
//   router:  the router's screening questions, per router locale.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { LIBRARY_PROFILES, getLibraryQuestions } from "@/lib/prescreenlibrary";
import { TOLUNA_LOCALES } from "@/lib/api-module/router";
import { safeJson } from "@/lib/api-module/router-db";
import { questionKey } from "@/lib/vendor-api/targeting";

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma) => {
    const library = LIBRARY_PROFILES.map((p) => ({
      profile: p.name,
      questions: getLibraryQuestions(p.key).map((q) => ({
        questionKey: questionKey(q.title),
        question: q.question,
        type: q.controlType === "TEXT" ? "text" : q.controlType === "CHECKBOX" ? "multi" : "single",
        answers: (q.options || []).map((o) => ({ code: (o.value ?? o.label).trim(), label: o.label.trim() })),
      })),
    }));

    let router: Record<string, unknown[]> = {};
    if (vendor.routerEnabled) {
      const locales = Object.values(TOLUNA_LOCALES);
      const rows = await prisma.routerQuestion.findMany({
        where: { locale: { in: locales }, available: true },
        orderBy: [{ locale: "asc" }, { slot: "asc" }],
        select: { locale: true, slotKey: true, questionText: true, controlType: true, optionsJson: true, shownTo: true },
      });
      router = {};
      for (const r of rows) {
        (router[r.locale] ||= []).push({
          questionKey: r.slotKey,
          question: r.slotKey === "age" ? "What is your age?" : r.questionText,
          type: r.controlType,
          askedTo: r.shownTo === "employed" ? "employed only" : "everyone",
          answers:
            r.controlType === "number"
              ? []
              : safeJson<Array<{ id: string; label: string }>>(r.optionsJson, []).map((o) => ({ code: o.id, label: o.label })),
        });
      }
    }

    return {
      pipe: "Add p_<questionKey>=<code or label> to the entry link; join several answers with |. Age is a number of years.",
      library,
      router,
    };
  });
}
