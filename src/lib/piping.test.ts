import { describe, expect, it } from "vitest";
import { ageFromBirthDate, matchChoice, matchChoices, matchPipedChoice, pipedAge, pipedFor, pipedGender, pipedParams, readPiped } from "./piping";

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

describe("Eureka-style age / gender on the entry link", () => {
  const ageOpts = ["Under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"].map((l) => ({ code: l, label: l }));
  const genderOpts = ["Male", "Female"].map((l) => ({ code: l, label: l }));
  it("p_AGE=34 answers STANDARD_AGE with the 25-34 bracket", () => {
    const given = readPiped(new URLSearchParams("p_AGE=34&p_GENDER=1"));
    const raw = pipedFor(given, { title: "STANDARD_AGE", question: "What is your age?" })!;
    expect(matchPipedChoice(ageOpts, raw, { title: "STANDARD_AGE" })).toBe("25-34");
    const g = pipedFor(given, { title: "STANDARD_GENDER", question: "What is your gender?" })!;
    expect(matchPipedChoice(genderOpts, g, { title: "STANDARD_GENDER" })).toBe("Male");
  });
  it("plain age / gender / zip parameters are carried as p_ ones", () => {
    const out = pipedParams(new URLSearchParams("id=1&age=67&gender=female&zip=10001"));
    expect(JSON.stringify(out)).toBe('[["p_AGE","67"],["p_GENDER","female"],["p_ZIP","10001"]]');
    const given = readPiped(out);
    expect(matchPipedChoice(ageOpts, pipedFor(given, { title: "STANDARD_AGE" })!, { title: "STANDARD_AGE" })).toBe("65+");
    expect(matchPipedChoice(genderOpts, pipedFor(given, { title: "STANDARD_GENDER" })!, { title: "STANDARD_GENDER" })).toBe("Female");
    expect(pipedFor(given, { title: "STANDARD_ZIPCODE", textType: "ZIPCODE" })).toBe("10001");
  });
  it("a birth date becomes an age", () => {
    expect(ageFromBirthDate("1990-06-15", new Date("2026-12-23T00:00:00Z"))).toBe(36);
  });
});
