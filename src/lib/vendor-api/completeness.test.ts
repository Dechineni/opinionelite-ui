import { describe, expect, it } from "vitest";
import { reasonCode, REASONS, statusOf } from "./reasons";
import { fillPostbackUrl, sendPostback, validPostbackTemplate } from "./postback";
import { verifySignedUrl } from "./redirects";
import { normalizeAnswers, projectChecks, targetingMatch } from "./eligibility";
import { checkEntrySecurity, ipHash, normalizeIp } from "../respondent-security";

describe("termination reasons", () => {
  it("maps what the tool records to vendor codes", () => {
    expect(reasonCode("SURVEY_CALLBACK", "COMPLETE")).toBe("COMPLETE");
    expect(reasonCode("SURVEY_CALLBACK", "TERMINATE")).toBe("CLIENT_TERMINATE");
    expect(reasonCode("SURVEY_CALLBACK", "OVERQUOTA")).toBe("CLIENT_OVER_QUOTA");
    expect(reasonCode("SURVEY_CALLBACK", "QUALITYTERM")).toBe("CLIENT_QUALITY");
    expect(reasonCode("PRESCREEN_FAIL", "TERMINATE")).toBe("PRESCREEN_NOT_QUALIFIED");
    expect(reasonCode("PROVIDER_REJECT: Toluna request failed", "TERMINATE")).toBe("CLIENT_REJECTED");
    expect(reasonCode("INVALID_SIGNATURE: MISSING", "QUALITY_TERM")).toBe("INVALID_CALLBACK");
    expect(reasonCode("SECURITY_GROUP", "TERMINATE")).toBe("SECURITY_GROUP");
    expect(reasonCode("NO_UNIQUE_LINK_LEFT", "CLOSE")).toBe("NO_UNIQUE_LINK_LEFT");
    expect(reasonCode(null, "CLOSE")).toBe("PROJECT_CLOSED");
    expect(reasonCode("SENTRY_FAIL", "TERMINATE")).toBe("FRAUD_CHECK");
    expect(statusOf("OVERQUOTA")).toBe("OVER_QUOTA");
    expect(new Set(REASONS.map((r) => r.code)).size).toBe(REASONS.length);
  });
});

describe("S2S postback", () => {
  const tpl = "https://v.example/pb?uid=[identifier]&s=[status]&r=[reason]&pid=[project_id]&cpi=[cpi]";
  it("fills placeholders, URL-encoded", () => {
    expect(fillPostbackUrl(tpl, { identifier: "a b&c", status: "COMPLETE", reason: "COMPLETE", projectId: "SR1", cpi: "1.20" }))
      .toBe("https://v.example/pb?uid=a%20b%26c&s=COMPLETE&r=COMPLETE&pid=SR1&cpi=1.20");
  });
  it("needs an http(s) URL with [identifier]", () => {
    expect(validPostbackTemplate(tpl)).toBe(tpl);
    expect(validPostbackTemplate("https://v.example/pb?s=[status]")).toBe(null);
    expect(validPostbackTemplate("ftp://v.example/[identifier]")).toBe(null);
  });
  it("signs, retries once on a 5xx and logs", async () => {
    const calls: string[] = [];
    const logged: any[] = [];
    const prisma: any = { vendorEvent: { create: async (x: any) => logged.push(x.data) } };
    let n = 0;
    const r = await sendPostback(prisma, {
      supplierId: "s1", template: tpl, secret: "sec",
      fields: { identifier: "u1", status: "TERMINATE", reason: "CLIENT_TERMINATE", projectId: "SR1", cpi: "" },
      fetchOnce: async (url: string) => { calls.push(url); n++; return n === 1 ? { ok: false, status: 502, retry: true } : { ok: true, status: 200, retry: false }; },
    });
    expect(r.ok).toBe(true);
    expect(calls.length).toBe(2);
    expect(await verifySignedUrl(calls[0], "sec")).toBe(true);
    expect(logged[0].status).toBe("SENT");
    expect(logged[0].attempts).toBe(2);
    expect(logged[0].type).toBe("respondent.postback");
  });
  it("logs a failure without retrying a 4xx", async () => {
    const logged: any[] = [];
    let n = 0;
    await sendPostback({ vendorEvent: { create: async (x: any) => logged.push(x.data) } } as any, {
      supplierId: "s1", template: tpl, secret: null,
      fields: { identifier: "u1", status: "COMPLETE", reason: "COMPLETE", projectId: "SR1", cpi: "1" },
      fetchOnce: async () => { n++; return { ok: false, status: 404, retry: false }; },
    });
    expect(n).toBe(1);
    expect(logged[0].status).toBe("FAILED");
    expect(logged[0].error).toBe("HTTP 404");
  });
});

describe("IP hashing", () => {
  it("normalizes and hashes", async () => {
    expect(normalizeIp("::FFFF:1.2.3.4")).toBe("1.2.3.4");
    expect(normalizeIp("1.2.3.4, 10.0.0.1")).toBe("1.2.3.4");
    expect(normalizeIp("not an ip")).toBe(null);
    expect(await ipHash("1.2.3.4")).toBe("6694f83c9f476da31f5df6bcc520034e7e57d421d247b9d34f49edbfc84a764c");
    expect(await ipHash("")).toBe(null);
  });
  it("entry checks: blocked first, then duplicate IP, then security group", async () => {
    const db = (r: any) => ({ $queryRaw: async () => [r] }) as any;
    const a = { projectId: "p", supplierCode: "S1", externalId: "x", ipHash: "h", uniqueIp: true, groupId: "g" };
    expect(await checkEntrySecurity(db({ blocked: true, dup: true, grp: true }), a)).toBe("BLOCKED_IP");
    expect(await checkEntrySecurity(db({ blocked: false, dup: true, grp: true }), a)).toBe("DUPLICATE_IP");
    expect(await checkEntrySecurity(db({ blocked: false, dup: false, grp: true }), a)).toBe("SECURITY_GROUP");
    expect(await checkEntrySecurity(db({ blocked: false, dup: false, grp: false }), a)).toBe(null);
    let called = false;
    await checkEntrySecurity({ $queryRaw: async () => { called = true; return []; } } as any, { ...a, ipHash: null, groupId: null });
    expect(called).toBe(false);
  });
});

describe("eligibility", () => {
  const project: any = {
    projectId: "SR1", status: "LIVE", surveyLink: "https://x", nRequired: 10, country: "US",
    targeting: [
      { questionKey: "AGE", question: "Age", answers: ["25-34"], ranges: [{ min: 25, max: 34 }] },
      { questionKey: "GENDER", question: "Gender", answers: ["Female"], answerCodes: ["2"] },
    ],
  };
  it("matches answers by text, code or age", () => {
    expect(targetingMatch(project.targeting[0], ["30"])).toBe(true);
    expect(targetingMatch(project.targeting[0], ["40"])).toBe(false);
    expect(targetingMatch(project.targeting[1], ["2"])).toBe(true);
    expect(targetingMatch(project.targeting[1], ["female"])).toBe(true);
    expect(targetingMatch(project.targeting[1], undefined)).toBe(undefined);
  });
  it("collects reasons", () => {
    expect(projectChecks(project, { answers: normalizeAnswers({ age: 30, gender: "Female" }), country: "US" })).toEqual([]);
    const r = projectChecks({ ...project, status: "PAUSED", nRequired: 0 }, { answers: normalizeAnswers({ GENDER: "Male" }), country: "IN", studyCountries: ["US", "GB"] });
    expect(r.map((x) => x.code)).toEqual(["PROJECT_CLOSED", "QUOTA_FULL", "COUNTRY_NOT_IN_STUDY", "PRESCREEN_NOT_QUALIFIED"]);
    expect(projectChecks(project, { answers: new Map(), country: "uk", studyCountries: ["US", "GB"] })).toEqual([]);
  });
});
