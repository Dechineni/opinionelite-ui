// GET /api/v1/vendor/languages
// Languages and countries with live projects for this vendor (regular) and the
// router locales (e.g. ENG-US) with their live survey counts.
export const runtime = "edge";
export const preferredRegion = "auto";

import { withVendor } from "@/lib/vendor-api/http";
import { regularProjects, routerLinks } from "@/lib/vendor-api/feed";

const NAMES: Record<string, string> = { en: "English", pt: "Portuguese", es: "Spanish", fr: "French", de: "German", it: "Italian", ja: "Japanese", hi: "Hindi" };

export async function GET(req: Request) {
  return withVendor(req, async (vendor, prisma, origin) => {
    const [regular, links] = await Promise.all([
      regularProjects(prisma, vendor, origin),
      routerLinks(prisma, vendor, origin),
    ]);
    const by = new Map<string, { language: string; name: string; countries: Set<string>; liveProjects: number }>();
    for (const p of regular) {
      const k = p.language || "en";
      const e = by.get(k) || { language: k, name: NAMES[k] || k, countries: new Set<string>(), liveProjects: 0 };
      e.countries.add(p.country);
      e.liveProjects += 1;
      by.set(k, e);
    }
    const routerLocales = links.map((l) => ({
      locale: l.locale,
      country: l.country,
      language: String(l.locale || "").slice(0, 2).toLowerCase() === "po" ? "pt" : String(l.locale || "").slice(0, 2).toLowerCase(),
      liveSurveys: l.liveSurveys,
    }));
    return {
      languages: [...by.values()]
        .map((e) => ({ language: e.language, name: e.name, countries: [...e.countries].sort(), liveProjects: e.liveProjects }))
        .sort((a, b) => b.liveProjects - a.liveProjects),
      routerLocales,
    };
  });
}
