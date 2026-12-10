import { describe, expect, it } from "vitest";
import { classifyProviderError, exitSource, exitUrl, recordExit } from "./respondent-exit";

describe("respondent exits", () => {
  it("maps client rejections to the supplier outcome", () => {
    expect(classifyProviderError('Toluna request failed (400): {"Message":"Quota is full"}')).toBe("OVER_QUOTA");
    expect(classifyProviderError("quota has reached its limit")).toBe("OVER_QUOTA");
    expect(classifyProviderError('Toluna request failed (404): {"Message":"Survey is closed"}')).toBe("CLOSE");
    expect(classifyProviderError("The quota is not active")).toBe("CLOSE");
    expect(classifyProviderError("Member does not qualify for this quota")).toBe("TERMINATE");
    expect(classifyProviderError("fetch failed")).toBe("TERMINATE");
  });

  it("keeps a short reason", () => {
    expect(exitSource("PROVIDER_REJECT", "  Quota\n is full ")).toBe("PROVIDER_REJECT: Quota is full");
    expect(exitSource("NO_SURVEY_LINK")).toBe("NO_SURVEY_LINK");
    expect(exitSource("X", "a".repeat(500)).length).toBe(180);
  });

  it("builds the send-back link", () => {
    const u = new URL(exitUrl("https://opinion-elite.com", { status: "OVER_QUOTA", projectKey: "SR1", supplierId: "S1023", externalId: "a b", recid: "" }));
    expect(u.pathname).toBe("/Thanks/Return");
    expect(u.searchParams.get("status")).toBe("OVER_QUOTA");
    expect(u.searchParams.get("projectId")).toBe("SR1");
    expect(u.searchParams.get("supplierId")).toBe("S1023");
    expect(u.searchParams.get("id")).toBe("a b");
    expect(u.searchParams.get("recid")).toBe(null);
  });

  it("records the outcome only when none is set, and never throws", async () => {
    const calls: any[] = [];
    const prisma = { supplierEntry: { updateMany: async (a: any) => { calls.push(a); return { count: 1 }; } } };
    await recordExit(prisma, { projectId: "p", supplierCode: "S1", externalId: "x", status: "CLOSE", source: "NO_SURVEY_LINK" });
    expect(calls[0].where.finalOutcome).toBe(null);
    expect(calls[0].data.finalOutcome).toBe("SURVEY_CLOSE");
    expect(calls[0].data.finalSource).toBe("NO_SURVEY_LINK");
    const bad = { supplierEntry: { updateMany: async () => { throw new Error("db down"); } } };
    await recordExit(bad, { projectId: "p", supplierCode: "S1", externalId: "x", status: "TERMINATE", source: "s" });
    await recordExit(prisma, { projectId: "", supplierCode: "S1", externalId: "x", status: "TERMINATE", source: "s" });
    expect(calls.length).toBe(1);
  });
});
