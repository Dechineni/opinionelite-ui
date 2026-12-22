import { describe, expect, it } from "vitest";
import { cintCallbackUrl, cintExitLinks, cintLiveUrl, localeCountry, maskConfig, missingSettings, outcomeFromParam, outcomeToReport, s2sStatusFor, targetGroupBody, EMPTY_CONFIG } from "./index";

describe("Cint", () => {
  it("maps outcomes to S2S codes", () => {
    expect(s2sStatusFor("COMPLETE")).toBe(5);
    expect(s2sStatusFor("TERMINATE")).toBe(2);
    expect(s2sStatusFor("OVER_QUOTA")).toBe(3);
    expect(s2sStatusFor("SURVEY_CLOSE")).toBe(3);
    expect(s2sStatusFor("QUALITY_TERM")).toBe(4);
    expect(s2sStatusFor("IN_PROGRESS") === null).toBe(true);
  });
  it("never trusts a Complete from the link", () => {
    expect(outcomeToReport(null, outcomeFromParam("complete")) === null).toBe(true);
    expect(outcomeToReport(null, outcomeFromParam("terminate"))).toBe("TERMINATE");
    expect(outcomeToReport("COMPLETE", outcomeFromParam("terminate"))).toBe("COMPLETE");
    expect(outcomeToReport("TERMINATE", outcomeFromParam("complete"))).toBe("TERMINATE");
  });
  it("links", () => {
    expect(cintLiveUrl("https://opinion-elite.com/", "SR1", "S1050")).toBe("https://opinion-elite.com/Survey?projectId=SR1&supplierId=S1050&id=[%RID%]");
    expect(cintLiveUrl("https://opinion-elite.com", "SR1", "S1050", true, "us")).toBe("https://opinion-elite.com/Survey?projectId=SR1&supplierId=S1050&id=[%RID%]&country=US&test=1");
    expect(localeCountry("eng_us")).toBe("US");
    expect(cintExitLinks("https://opinion-elite.com").completeUrl).toBe("https://opinion-elite.com/api/cint/return?s=complete&rid=[identifier]");
    expect(cintCallbackUrl("ab-1")).toBe("https://samplicio.us/s/ClientCallBack.aspx?RID=ab-1");
  });
  it("settings and bodies", () => {
    const cfg = { ...EMPTY_CONFIG, clientId: "c", clientSecret: "secret", businessUnitId: "1", projectManagerId: "pm", securityClientId: "sc" };
    const m: any = maskConfig(cfg);
    expect(m.clientSecret === undefined && m.hasClientSecret === true).toBe(true);
    expect(missingSettings(cfg).api.join()).toBe("Account ID,Cint supplier (click Set up Cint supplier)");
    const b: any = targetGroupBody(cfg, { name: "x", locale: "eng_us", completesGoal: 100, cpi: 2.5, currency: "USD", loi: 10, ir: 40, startAt: "a", endAt: "b" }, "L", "T");
    expect(b.expected_incidence_rate).toBe(0.4);
    expect(b.cost_per_interview.value).toBe("2.50");
    expect(b.client_id).toBe("sc");
  });
});

import { cintHash, cintReturnUrl, risFor } from "./index";
describe("Cint hashed redirect", () => {
  it("RIS codes and hash", async () => {
    expect(risFor("COMPLETE")).toBe(10);
    expect(risFor("TERMINATE")).toBe(20);
    expect(risFor("QUALITY_TERM")).toBe(30);
    expect(risFor("SURVEY_CLOSE")).toBe(40);
    // HMAC-SHA1("key", "The quick brown fox jumps over the lazy dog") = de7c9b85b8b78aa6bc8a7a36f70a90701c9db4d9
    expect(await cintHash("key", "The quick brown fox jumps over the lazy dog")).toBe("3nybhbi3iqa8ino29wqQcBydtNk");
    const cfg: any = { ...EMPTY_CONFIG, hashKey: "key" };
    const u = await cintReturnUrl(cfg, "R1", 10);
    const signed = "https://www.samplicio.us/router/ClientCallBack.aspx?RIS=10&RID=R1&";
    expect(u).toBe(signed + "hash=" + (await cintHash("key", signed)));
    expect(await cintReturnUrl({ ...EMPTY_CONFIG } as any, "R1", 20)).toBe("https://samplicio.us/s/ClientCallBack.aspx?RIS=20&RID=R1");
  });
});

import { parseLocales, pickLocale } from "./index";
describe("Cint locales", () => {
  it("parses and picks", () => {
    const list = parseLocales({ locales: [
      { country: { code: "in", name: "India" }, languages: [{ code: "hin", name: "Hindi" }, { code: "eng", name: "English" }] },
      { country: { code: "br", name: "Brazil" }, languages: [{ code: "por", name: "Portuguese" }] },
      { country: { code: "gb", name: "United Kingdom" }, languages: [{ code: "eng", name: "English" }] },
    ] });
    expect(list.length).toBe(4);
    expect(pickLocale(list, "IN", "hin")).toBe("hin_in");
    expect(pickLocale(list, "IN", "spa")).toBe("eng_in");
    expect(pickLocale(list, "BR", "eng")).toBe("por_br");
    expect(pickLocale(list, "UK", "eng")).toBe("eng_gb");
    expect(pickLocale(list, "XX", "eng") === null).toBe(true);
  });
});

describe("Cint complete return URL", () => {
  it("completes go to the router URL", async () => {
    const cfg: any = { ...EMPTY_CONFIG };
    expect(await cintReturnUrl(cfg, "R1", 10)).toBe("https://www.samplicio.us/router/ClientCallBack.aspx?RIS=10&RID=R1");
    expect(await cintReturnUrl(cfg, "R1", 40)).toBe("https://samplicio.us/s/ClientCallBack.aspx?RIS=40&RID=R1");
  });
});
