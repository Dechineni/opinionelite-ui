import { describe, expect, it } from "vitest";
import { cintCallbackUrl, cintExitLinks, cintLiveUrl, maskConfig, missingSettings, outcomeFromParam, outcomeToReport, s2sStatusFor, targetGroupBody, EMPTY_CONFIG } from "./index";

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
