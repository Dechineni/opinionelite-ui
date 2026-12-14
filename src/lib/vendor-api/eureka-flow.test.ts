// End-to-end checks with a stand-in database: Eureka's CPI rule through the
// redirect (cpi, project_id, hash) and the project feed.
import { describe, expect, it } from "vitest";
import { verifySignedUrl, vendorRedirect } from "./redirects";
import { regularProjects, routerProjects } from "./feed";

const SECRET = "eureka-webhook-secret";
const eurekaAccess = { enabled: true, cpiMode: "SHARED", payoutPct: 50, shownClientCpiPct: 50, webhookSecret: SECRET };

function fakePrisma(extra: Record<string, any> = {}): any {
  return {
    supplier: { findFirst: async () => ({ id: "sup_eureka" }) },
    vendorApiAccess: { findUnique: async () => eurekaAccess },
    project: {
      findFirst: async () => extra.project ?? ({ code: "SR2934", clientId: "client_toluna_us", projectCpi: "4.00", vendorCpiOverride: null, apiSurveySelection: null }),
      findMany: async () => extra.projects ?? [],
    },
    apiSetting: { findUnique: async () => null },
    routerSupplier: { findUnique: async () => extra.routerSupplier ?? null },
    projectSupplierMap: { findMany: async () => [] },
    prescreenQuestion: { findMany: async () => extra.questions ?? [] },
    projectQuota: { findMany: async () => extra.quotas ?? [] },
    supplierEntry: {
      groupBy: async (args: any) =>
        args.where.finalOutcome === "COMPLETE" ? [{ projectId: "p1", _count: { _all: 3 } }] : [{ projectId: "p1", _count: { _all: 41 } }],
    },
  };
}

describe("Eureka redirect", () => {
  it("complete: project_id, cpi 1.00 for a $4 client CPI, and a valid hash last", async () => {
    const url = await vendorRedirect(fakePrisma(), {
      url: "https://eureka.example/complete?rid=EUR-1",
      supplier: "S1030",
      projectId: "SR2934",
      outcome: "COMPLETE",
    });
    const u = new URL(url);
    expect(u.searchParams.get("rid")).toBe("EUR-1");
    expect(u.searchParams.get("project_id")).toBe("SR2934");
    expect(u.searchParams.get("cpi")).toBe("1.00");
    expect(u.searchParams.get("client_id")).toMatch(/^CL-[0-9A-F]{10}$/);
    expect(/toluna/i.test(url)).toBe(false);
    expect(/&hash=[0-9a-f]{64}$/.test(url)).toBe(true);
    expect(await verifySignedUrl(url, SECRET)).toBe(true);
  });

  it("terminate: project_id and hash, no cpi", async () => {
    const url = await vendorRedirect(fakePrisma(), {
      url: "https://eureka.example/term?rid=EUR-2",
      supplier: "S1030",
      projectId: "SR2934",
      outcome: "TERMINATE",
    });
    expect(new URL(url).searchParams.get("cpi")).toBeNull();
    expect(new URL(url).searchParams.get("project_id")).toBe("SR2934");
    expect(await verifySignedUrl(url, SECRET)).toBe(true);
  });

  it("Toluna study complete: cpi 2.00 (50% of the full $4), regular rule not used", async () => {
    const proj = { code: "SR5000", clientId: "client_toluna_us", projectCpi: "4.00", vendorCpiOverride: null, apiSurveySelection: { id: "sel1" } };
    const url = await vendorRedirect(fakePrisma({ project: proj, routerSupplier: { payoutType: "PERCENT", payoutValue: "50" } }), {
      url: "https://eureka.example/complete?rid=EUR-3", supplier: "S1028", projectId: "SR5000", outcome: "COMPLETE",
    });
    expect(new URL(url).searchParams.get("cpi")).toBe("2.00");
    expect(await verifySignedUrl(url, SECRET)).toBe(true);
    // no router payout typed yet -> still 50%
    const url2 = await vendorRedirect(fakePrisma({ project: proj }), {
      url: "https://eureka.example/complete?rid=EUR-4", supplier: "S1028", projectId: "SR5000", outcome: "COMPLETE",
    });
    expect(new URL(url2).searchParams.get("cpi")).toBe("2.00");
  });

  it("a supplier without a Vendor API key gets its URL unchanged", async () => {
    const p = fakePrisma();
    p.vendorApiAccess.findUnique = async () => null;
    const url = await vendorRedirect(p, { url: "https://other.example/c?id=9", supplier: "S1007", projectId: "SR2934", outcome: "COMPLETE" });
    expect(url).toBe("https://other.example/c?id=9");
  });
});

describe("Eureka feed", () => {
  const vendor: any = {
    supplierId: "sup_eureka", supplierCode: "S1030", regularEnabled: true, routerEnabled: false,
    cpiMode: "SHARED", payoutPct: 50, shownClientCpiPct: 50,
  };
  const project = {
    id: "p1", code: "SR2934", name: "Grocery", projectType: "Single", status: "ACTIVE", countryCode: "UK", languageCode: "eng",
    clientId: "client_1", ir: 40, loi: 12, sampleSize: 100, projectCpi: "4.00", vendorCpiOverride: null, currency: "USD",
    mobile: true, tablet: true, desktop: true, preScreen: true, quotasEnabled: true, vendorApiEnabled: true,
    updatedAt: new Date("2026-12-08T10:00:00Z"), vendorApiChangedAt: null,
  };
  const questions = [
    { id: "q1", projectId: "p1", title: "Age", question: "What is your age?", controlType: "RADIO", textMinLength: 0, textMaxLength: null,
      options: [
        { label: "18-24", value: "18-24", enabled: true, validate: false },
        { label: "25-34", value: "25-34", enabled: true, validate: true },
        { label: "65+", value: "65+", enabled: true, validate: true },
      ] },
    { id: "q2", projectId: "p1", title: "STANDARD_GENDER", question: "Gender", controlType: "RADIO", textMinLength: 0, textMaxLength: null,
      options: [{ label: "Female", value: "2", enabled: true, validate: true }] },
  ];
  const quotas = [
    { projectId: "p1", prescreenQuestionId: "q2", quotaName: "Female", prescreenQuestionTitle: "STANDARD_GENDER", targetCompletes: 50, completes: 10 },
    { projectId: "p1", prescreenQuestionId: "q2", quotaName: "Male", prescreenQuestionTitle: "STANDARD_GENDER", targetCompletes: 50, completes: 50 },
  ];

  it("shows client CPI $2.00 and pays $1.00, with the new fields", async () => {
    const [p] = await regularProjects(fakePrisma({ projects: [project], questions, quotas }), vendor, "https://opinion-elite.com");
    expect(p.cpi).toBe(1);
    expect(p.clientCpi).toBe(2);
    expect(p.country).toBe("GB");
    expect(p.clientId).toMatch(/^CL-[0-9A-F]{10}$/);
    expect(p.entrants).toBe(41);
    expect(p.completes).toBe(3);
    expect(p.targeting[0]).toEqual({
      questionKey: "AGE", question: "What is your age?", answers: ["25-34", "65+"], answerCodes: ["25-34", "65+"],
      ranges: [{ min: 25, max: 34 }, { min: 65, max: null }],
    });
    expect(p.targeting[1]).toMatchObject({ questionKey: "STANDARD_GENDER", answers: ["Female"], answerCodes: ["2"] });
    // the full Male quota is removed
    expect(p.quotas).toHaveLength(1);
    expect(p.quotas[0]).toMatchObject({ name: "Female", remaining: 40, conditions: [{ questionKey: "STANDARD_GENDER", answers: ["Female"] }] });
    expect(p.surveyLink).toBe("https://opinion-elite.com/Survey?projectId=SR2934&supplierId=S1030&id=[identifier]");
  });
});

describe("Eureka router (Toluna) studies", () => {
  const vendor: any = {
    supplierId: "sup_eureka", supplierCode: "S1028", regularEnabled: true, routerEnabled: true,
    cpiMode: "SHARED", payoutPct: 50, shownClientCpiPct: 50,
  };
  const selections = Array.from({ length: 1500 }, (_, i) => ({
    countryCode: i % 2 ? "UK" : "US", isLive: true, isB2B: false, updatedAt: new Date("2026-12-09T10:00:00Z"),
    targetingJson: JSON.stringify([{ label: "Age", value: "25-34, 65+" }]),
    project: {
      id: `p${i}`, code: `SR${5000 + i}`, status: "ACTIVE", ir: 30, loi: 10, sampleSize: 50, projectCpi: "4.00",
      clientId: "client_toluna_us", vendorCpiOverride: null, mobile: true, tablet: true, desktop: true,
      name: "Toluna 123456 - Brand Tracker",
    },
  }));
  const p = fakePrisma();
  p.routerSupplier = { findUnique: async () => ({ enabled: true, linkKey: "EurKey12", payoutType: "PERCENT", payoutValue: "50" }) };
  p.apiSurveySelection = { findMany: async (args: any) => selections.slice(0, args.take) };
  p.supplierEntry.groupBy = async () => [];

  it("lists every study (no 1,000 cap), masked, full client CPI shown, paid 50%", async () => {
    const list = await routerProjects(p, vendor, "https://opinion-elite.com");
    expect(list).toHaveLength(1500);
    const s = list[0];
    expect(s.name).toBe("Survey SR5000");
    expect(s.cpi).toBe(2);
    expect(s.clientCpi).toBe(4);
    expect(s.clientId).toMatch(/^CL-[0-9A-F]{10}$/);
    expect(s.surveyLink).toBe("https://opinion-elite.com/router?l=ENG-US&s=EurKey12&rid=[identifier]");
    expect(list[1].country).toBe("GB");
    expect(s.targeting[0]).toMatchObject({ questionKey: "AGE", ranges: [{ min: 25, max: 34 }, { min: 65, max: null }] });
    // nothing in the feed names the client
    expect(/toluna|brand tracker|123456/i.test(JSON.stringify(list))).toBe(false);
  });
});

describe("Eureka skips the router: each Toluna study has its own link", () => {
  const vendor: any = {
    supplierId: "sup_eureka", supplierCode: "S1028", regularEnabled: true, routerEnabled: true, routerDirectLinks: true,
    cpiMode: "SHARED", payoutPct: 50, shownClientCpiPct: 50,
  };
  const p = fakePrisma();
  p.routerSupplier = { findUnique: async () => ({ enabled: true, linkKey: "EurKey12", payoutType: "PERCENT", payoutValue: "50" }) };
  p.apiSurveySelection = {
    findMany: async () => [
      {
        countryCode: "US", isLive: true, isB2B: false, updatedAt: new Date(), targetingJson: "[]",
        project: { id: "p1", code: "SR5001", status: "ACTIVE", ir: 30, loi: 10, sampleSize: 50, projectCpi: "4.00",
          clientId: "client_toluna_us", vendorCpiOverride: null, mobile: true, tablet: true, desktop: true },
      },
    ],
  };
  p.supplierEntry.groupBy = async () => [];

  it("direct study link, same CPI, still masked", async () => {
    const [s] = await routerProjects(p, vendor, "https://opinion-elite.com");
    expect(s.surveyLink).toBe("https://opinion-elite.com/Survey?projectId=SR5001&supplierId=S1028&id=[identifier]");
    expect(s.cpi).toBe(2);
    expect(s.clientCpi).toBe(4);
    expect(/\/router|toluna/i.test(JSON.stringify(s))).toBe(false);
  });

  it("other vendors keep the router link", async () => {
    const [s] = await routerProjects(p, { ...vendor, routerDirectLinks: false }, "https://opinion-elite.com");
    expect(s.surveyLink).toBe("https://opinion-elite.com/router?l=ENG-US&s=EurKey12&rid=[identifier]");
  });
});

