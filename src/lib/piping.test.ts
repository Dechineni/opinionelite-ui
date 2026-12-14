import { describe, expect, it } from "vitest";
import { matchChoice, matchChoices, pipedAge, pipedGender, pipedParams, readPiped } from "./piping";

const gender = [
  { code: "2000246", label: "Female" },
  { code: "2000247", label: "Male" },
];

describe("answers on the entry link", () => {
  it("reads p_ parameters by question key, any case", () => {
    const m = readPiped(new URLSearchParams("rid=1&p_age=34&P_Gender=female&p_standard_industry_hr=Recruitment%2FTalent+Acquisition&x=1"));
    expect(Object.fromEntries(m)).toEqual({ AGE: "34", GENDER: "female", STANDARD_INDUSTRY_HR: "Recruitment/Talent Acquisition" });
  });

  it("keeps the raw p_ parameters to pass on", () => {
    expect(pipedParams(new URLSearchParams("id=1&p_age=34&p_job_title=Manager"))).toEqual([
      ["p_age", "34"],
      ["p_job_title", "Manager"],
    ]);
  });

  it("matches an answer by code or text", () => {
    expect(matchChoice(gender, "Female")).toBe("2000246");
    expect(matchChoice(gender, " male ")).toBe("2000247");
    expect(matchChoice(gender, "2000247")).toBe("2000247");
    expect(matchChoice(gender, "Other")).toBeNull();
  });

  it("matches several answers, or none if any is unknown", () => {
    expect(matchChoices(gender, "Female|Male|female")).toEqual(["2000246", "2000247"]);
    expect(matchChoices(gender, "Female|Robot")).toBeNull();
    expect(matchChoices(gender, "")).toBeNull();
  });

  it("accepts an age from 10 to 110", () => {
    expect(pipedAge("34")).toBe(34);
    expect(pipedAge("9")).toBeNull();
    expect(pipedAge("34.5")).toBeNull();
    expect(pipedAge("abc")).toBeNull();
  });
});

describe("gender on the entry link (direct links to client API studies)", () => {
  it("text, letters and client codes", () => {
    expect(pipedGender("Female")).toBe("Female");
    expect(pipedGender(" m ")).toBe("Male");
    expect(pipedGender("2000247")).toBe("Female");
    expect(pipedGender("Hombre")).toBe("Male");
    expect(pipedGender("other")).toBe("");
    expect(pipedGender("")).toBe("");
  });
});
