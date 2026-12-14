import { describe, expect, it } from "vitest";
import { claimSurveyLink, normCountry, parseLinkList, respondentCountry, routeRespondent, studyCountries, supplierCountryLinks, planCountryChange, } from "./survey-routing";

describe("respondent country", () => {
  it("supplier link first, then saved at entry, then IP; unknown codes ignored", () => {
    expect(respondentCountry({ param: "us", stored: "GB", ip: "IN" })).toBe("US");
    expect(respondentCountry({ param: "", stored: "gb", ip: "IN" })).toBe("GB");
    expect(respondentCountry({ ip: "IN" })).toBe("IN");
    expect(respondentCountry({ ip: "XX" })).toBe(null);
    expect(respondentCountry({ ip: "T1" })).toBe(null);
    expect(normCountry("UK")).toBe("GB");
    expect(normCountry("USA")).toBe(null);
  });
});

describe("routing a respondent", () => {
  const extra = [
    { countryCode: "US", surveyLiveUrl: "https://c.example/us?rid=[identifier]" },
    { countryCode: "GB", surveyLiveUrl: "" },
    { countryCode: "IN", surveyLiveUrl: "https://c.example/in?rid=[identifier]" },
  ];
  const base = "https://c.example/all?rid=[identifier]";

  it("single-country project: unchanged, country not needed", () => {
    expect(routeRespondent({ primaryCountry: "US", extraCountries: [], countryLinkMode: null, baseTemplate: base, respondentCountry: null }))
      .toEqual({ ok: true, country: "US", template: base, claimCountry: null });
  });
  it("one link for all countries", () => {
    const d = routeRespondent({ primaryCountry: "US", extraCountries: extra, countryLinkMode: "SHARED", baseTemplate: base, respondentCountry: "IN" });
    expect(d).toEqual({ ok: true, country: "IN", template: base, claimCountry: null });
  });
  it("a link per country; a country without its own link uses the project link", () => {
    expect(routeRespondent({ primaryCountry: "US", extraCountries: extra, countryLinkMode: "PER_COUNTRY", baseTemplate: base, respondentCountry: "IN" }))
      .toEqual({ ok: true, country: "IN", template: "https://c.example/in?rid=[identifier]", claimCountry: "IN" });
    expect(routeRespondent({ primaryCountry: "US", extraCountries: extra, countryLinkMode: "PER_COUNTRY", baseTemplate: base, respondentCountry: "GB" }))
      .toMatchObject({ ok: true, template: base, claimCountry: "GB" });
  });
  it("country not in the study, or unknown: refused", () => {
    expect(routeRespondent({ primaryCountry: "US", extraCountries: extra, countryLinkMode: "SHARED", baseTemplate: base, respondentCountry: "FR" }))
      .toEqual({ ok: false, reason: "COUNTRY_NOT_IN_STUDY" });
    expect(routeRespondent({ primaryCountry: "US", extraCountries: extra, countryLinkMode: "SHARED", baseTemplate: base, respondentCountry: null }))
      .toEqual({ ok: false, reason: "NO_COUNTRY" });
  });
  it("study countries: project country plus extras, no duplicates", () => {
    expect(studyCountries("US", extra)).toEqual(["US", "GB", "IN"]);
    expect(studyCountries("de", [{ countryCode: "DE" }])).toEqual(["DE"]);
  });
});

describe("unique links", () => {
  it("parses a pasted list", () => {
    const r = parseLinkList("https://a.example/1\n\nhttps://a.example/2\nnot a link\nhttps://a.example/1\n\"https://a.example/3\"\nftp://x/y");
    expect(r.links).toEqual(["https://a.example/1", "https://a.example/2", "https://a.example/3"]);
    expect(r.skipped).toBe(2);
    expect(r.duplicates).toBe(1);
  });

  it("a respondent who already holds a link gets it back without a new claim", async () => {
    let raw = 0;
    const db = { projectSurveyLink: { findUnique: async () => ({ url: "https://a.example/held" }) }, $queryRaw: async () => { raw++; return []; } };
    expect(await claimSurveyLink(db, { projectId: "p", pid: "pid1", claimCountry: null, supplierCode: "S1", externalId: "x" })).toBe("https://a.example/held");
    expect(raw).toBe(0);
  });

  it("claims in one statement, by country or from the shared pool; none left -> null", async () => {
    const seen: string[] = [];
    const db = {
      projectSurveyLink: { findUnique: async () => null },
      $queryRaw: async (q: TemplateStringsArray, ...v: any[]) => {
        const sql = q.join("?");
        seen.push(sql);
        expect(/FOR UPDATE SKIP LOCKED/.test(sql)).toBe(true);
        return v.includes("IN") ? [{ url: "https://a.example/in-1" }] : [];
      },
    };
    expect(await claimSurveyLink(db, { projectId: "p", pid: "a", claimCountry: "IN", supplierCode: "S1", externalId: "x" })).toBe("https://a.example/in-1");
    expect(/"countryCode" = \?/.test(seen[0])).toBe(true);
    expect(await claimSurveyLink(db, { projectId: "p", pid: "b", claimCountry: null, supplierCode: "S1", externalId: "y" })).toBe(null);
    expect(/"countryCode" IS NULL/.test(seen[1])).toBe(true);
  });
});

describe("supplier links", () => {
  const single = "https://opinion-elite.com/Survey?projectId=SR1&supplierId=S1&id=[identifier]";
  it("single link only for one country; plus one per country for a multi-country study", () => {
    expect(supplierCountryLinks(single, ["US"])).toEqual([{ country: null, url: single }]);
    const all = supplierCountryLinks(single, ["US", "GB"]);
    expect(all.map((l) => l.country)).toEqual([null, "US", "GB"]);
    expect(all[2].url).toBe(`${single}&country=GB`);
  });
});

describe("changing a study's countries", () => {
  it("adds and removes extra countries, always keeping the project's own", () => {
    const p = planCountryChange("US", [], ["US", "IN", "gb"]);
    expect(p.countries).toEqual(["US", "IN", "GB"]);
    expect(p.add).toEqual(["US", "IN", "GB"]);
    expect(p.remove).toEqual([]);
    const q = planCountryChange("US", ["US", "IN", "GB"], ["IN"]);
    expect(q.countries).toEqual(["US", "IN"]);
    expect(q.remove).toEqual(["GB"]);
    expect(q.add).toEqual([]);
  });
  it("back to one country removes every row", () => {
    const p = planCountryChange("US", ["US", "IN"], ["US"]);
    expect(p.multiCountry).toBe(false);
    expect(p.remove).toEqual(["US", "IN"]);
    expect(p.add).toEqual([]);
  });
});
