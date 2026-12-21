import { describe, expect, it } from "vitest";
import { CSEC_COUNTRIES, IN_SEC_GRID, computeCsec, csecForRespondent, csecTitle, parseCsecTitle, withCsecParam } from "./index";

// India rule list from the sheet (SEC = code: CDQ3 values AND CDQ4 value)
const IN_RULES: [string, number[], number][] = [
  ["1", [7, 8], 12], ["1", [8], 8], ["1", [6, 7, 8], 7], ["1", [7, 8], 6], ["1", [8], 5],
  ["2", [6], 12], ["2", [7, 8], 11], ["2", [8], 10], ["2", [7], 8], ["2", [4, 5], 7], ["2", [6], 6], ["2", [6, 7], 5], ["2", [7, 8], 4],
  ["3", [1, 2, 3, 4, 5], 12], ["3", [6], 11], ["3", [7], 10], ["3", [7, 8], 9], ["3", [6], 8], ["3", [1, 2, 3], 7], ["3", [5], 6], ["3", [5], 5], ["3", [6], 4],
  ["4", [5], 11], ["4", [6], 10], ["4", [6], 9], ["4", [5], 8], ["4", [2, 3, 4], 6], ["4", [4], 5], ["4", [5], 4], ["4", [7, 8], 3], ["4", [7, 8], 2],
  ["5", [1, 2, 3, 4], 11], ["5", [4, 5], 10], ["5", [5], 9], ["5", [1], 6], ["5", [2, 3], 5], ["5", [4], 4], ["5", [5, 6], 3], ["5", [5, 6], 2],
  ["6", [1, 2, 3], 10], ["6", [1, 2, 3, 4], 9], ["6", [1, 2, 3, 4], 8], ["6", [1], 5], ["6", [1, 2, 3], 4], ["6", [2, 3, 4], 3], ["6", [4], 2], ["6", [5, 6, 7, 8], 1],
  ["7", [2, 3], 2], ["7", [4], 1],
  ["8", [1], 3], ["8", [1], 2], ["8", [1, 2, 3], 1],
];

describe("CSEC", () => {
  it("India grid matches the sheet's rule list", () => {
    let n = 0;
    for (const [code, edus, occ] of IN_RULES)
      for (const e of edus) {
        expect(computeCsec("IN", { CDQ3: [String(e)], CDQ4: [String(occ)] })).toBe(code);
        n++;
      }
    expect(n > 80).toBe(true);
    expect(IN_SEC_GRID.length).toBe(12);
  });

  it("worked examples", () => {
    // India: graduate professional + senior officer = A1
    expect(computeCsec("IN", { CDQ3: ["8"], CDQ4: ["12"] })).toBe("1");
    // UK / France / Vietnam / Saudi / Egypt / Malaysia direct mappings
    expect(computeCsec("GB", { CWRK: ["4"] })).toBe("4");
    expect(computeCsec("UK", { CWRK: ["1"] })).toBe("1");
    expect(computeCsec("FR", { COCC2: ["4"] })).toBe("2");
    expect(computeCsec("VN", { CINC: ["6"] })).toBe("3");
    expect(computeCsec("SA", { CINC: ["8"] })).toBe("2");
    expect(computeCsec("SA", { CINC: ["13"] }) === null).toBe(true);
    expect(computeCsec("EG", { CINC: ["7"] })).toBe("7");
    expect(computeCsec("MY", { CM3: ["9"] })).toBe("2");
    expect(computeCsec("MY", { CM3: ["15"] }) === null).toBe(true);
    // Philippines grid
    expect(computeCsec("PH", { CDQ5: ["7"], CMHI: ["6"] })).toBe("1");
    expect(computeCsec("PH", { CDQ5: ["3"], CMHI: ["2"] })).toBe("5");
    expect(computeCsec("PH", { CDQ5: ["5"], CMHI: ["7"] })).toBe("2");
    expect(computeCsec("PH", { CDQ5: ["6"], CMHI: ["4"] })).toBe("3");
    // Indonesia: bottled water 8 + electricity 5 + 2201W 8 + >7m 5 = 26 -> A
    expect(computeCsec("ID", { CB6: ["1"], CB7: ["1"], CB8: ["6"], CB9: ["10"] })).toBe("1");
    // 6 + 2 + 4 + 3 = 15 -> C
    expect(computeCsec("ID", { CB6: ["2"], CB7: ["3"], CB8: ["3"], CB9: ["5"] })).toBe("3");
    // Brazil: maid 1 (3) + PC 2 (6) + bathrooms 2 (7) + car 1 (3) + fridge 1 (2) + washer 1 (2) + univ (8) = 31 -> B2
    const cnt: Record<string, number> = { "1": 1, "2": 2, "8": 2, "9": 1, "11": 1, "12": 1 };
    const br = { POSS: Array.from({ length: 12 }, (_, i) => `${i + 1}=${cnt[String(i + 1)] ?? 0}`), EDU: ["5"] };
    expect(computeCsec("BR", br)).toBe("3");
    // Turkey: university graduate + manager 20+ = A; retired not working -> B
    expect(computeCsec("TR", { EDU: ["8"], RET: ["1"], OCC: ["13"] })).toBe("1");
    expect(computeCsec("TR", { EDU: ["8"], RET: ["3"], OCC: ["13"] })).toBe("2");
    expect(computeCsec("TR", { EDU: ["1"], RET: ["1"], OCC: ["5"] })).toBe("6");
    // Peru: post-grad 7 + all 4 possessions 8 + car & maid 10 + parquet 8 + EPS 6 + brick 6 + bathroom inside 5 = 50 -> A1
    expect(computeCsec("PE", { CSCH2: ["7"], CPOSS: ["1", "2", "3", "4"], CTAX: ["1", "2"], CAMN: ["5"], CHEA: ["4"], CEXT: ["4"], CBTH: ["4"] })).toBe("8");
    // El Salvador: cable TV counts double
    const sv = { CCR1: ["1"], CCR2: ["5"], CCR3: ["5"], CCR4: ["1"], CCR5: ["4"], CCR6: ["5"], CCR9: ["3"] };
    // 1 + 2 + 0 + 1 + 0 + 0 + 3 = 7, + cable 2 + microwave 1 = 10 -> D
    expect(computeCsec("SV", { ...sv, CC10: ["4", "5"] })).toBe("3");
    // + private school, computer, internet = 13 -> C/C-
    expect(computeCsec("SV", { ...sv, CC10: ["1", "2", "3", "4", "5"] })).toBe("2");
    // Brazil: a grid row left blank -> no class; all top answers -> A
    expect(computeCsec("BR", { POSS: ["1=1"], EDU: ["5"] }) === null).toBe(true);
    expect(computeCsec("BR", { POSS: Array.from({ length: 12 }, (_, i) => `${i + 1}=4`), EDU: ["5"] })).toBe("1");
    // unanswered -> null
    expect(computeCsec("SV", sv) === null).toBe(true);
  });

  it("every answer combination gives a valid code (first / last options)", () => {
    for (const c of Object.values(CSEC_COUNTRIES)) {
      const valid = new Set(c.classes.map((k) => k.code));
      for (const pick of ["first", "last"] as const) {
        const a: Record<string, string[]> = {};
        for (const q of c.questions) {
          if (q.type === "GRID") {
            a[q.key] = q.options.map((o) => `${o.value}=${pick === "first" ? "0" : "4"}`);
            continue;
          }
          const opts = c.code === "PH" ? q.options.filter((o) => !["9", "8"].includes(o.value) || q.key === "CDQ5" && o.value === "8") : c.code === "SA" || c.code === "EG" || c.code === "MY" ? q.options.slice(0, -1) : q.options;
          a[q.key] = [pick === "first" ? opts[0].value : opts[opts.length - 1].value];
        }
        const code = computeCsec(c.code, a);
        expect(code != null && valid.has(code)).toBe(true);
      }
      // option values are unique per question
      for (const q of c.questions) expect(new Set(q.options.map((o) => o.value)).size).toBe(q.options.length);
    }
  });

  it("titles, respondent answers and the link", () => {
    expect(parseCsecTitle(csecTitle("IN", "CDQ3"))?.key).toBe("CDQ3");
    expect(parseCsecTitle("CSEC_IN_CDQ3_1004")?.cc).toBe("IN");
    expect(parseCsecTitle("STANDARD_AGE") === null).toBe(true);
    const r = csecForRespondent([
      { title: "CSEC_IN_CDQ3", answerValue: "7" },
      { title: "CSEC_IN_CDQ4", answerValue: "12" },
      { title: "STANDARD_AGE", answerValue: "2" },
    ]);
    expect(r?.code).toBe("1");
    const u = withCsecParam(new URL("https://client.example/s?a=1&csec=9"), "4");
    expect(u.toString()).toBe("https://client.example/s?a=1&csec=4");
    expect(withCsecParam(new URL("https://client.example/s"), "2").toString()).toBe("https://client.example/s?CSEC=2");
  });
});
