import { describe, expect, it } from "vitest";
import { ageRanges, isAgeKey, isoCountry, parseAgeRange, questionKey } from "./targeting";

describe("question keys and age ranges", () => {
  it("builds stable keys", () => {
    expect(questionKey("Age")).toBe("AGE");
    expect(questionKey("STANDARD_INDUSTRY_HR")).toBe("STANDARD_INDUSTRY_HR");
    expect(questionKey("What is your age?")).toBe("WHAT_IS_YOUR_AGE");
    expect(questionKey("job_title")).toBe("JOB_TITLE");
    expect(questionKey("Género")).toBe("GENERO");
  });

  it("knows an age question", () => {
    expect(isAgeKey("AGE")).toBe(true);
    expect(isAgeKey("WHAT_IS_YOUR_AGE")).toBe(true);
    expect(isAgeKey("STANDARD_AGE_GROUP")).toBe(true);
    expect(isAgeKey("MANAGER")).toBe(false);
    expect(isAgeKey("PAGE_VIEWS")).toBe(false);
  });

  it("reads age answers as numbers", () => {
    expect(parseAgeRange("25-34")).toEqual({ min: 25, max: 34 });
    expect(parseAgeRange("25 - 34")).toEqual({ min: 25, max: 34 });
    expect(parseAgeRange("25 to 34 years")).toEqual({ min: 25, max: 34 });
    expect(parseAgeRange("65+")).toEqual({ min: 65, max: null });
    expect(parseAgeRange("65 and over")).toEqual({ min: 65, max: null });
    expect(parseAgeRange("Under 18")).toEqual({ min: 0, max: 17 });
    expect(parseAgeRange("30")).toEqual({ min: 30, max: 30 });
    expect(parseAgeRange("Prefer not to say")).toBeNull();
    expect(parseAgeRange("40-30")).toBeNull();
  });

  it("gives ranges only when every answer reads", () => {
    expect(ageRanges(["18-24", "65+"])).toEqual([{ min: 18, max: 24 }, { min: 65, max: null }]);
    expect(ageRanges(["18-24", "Other"])).toBeUndefined();
    expect(ageRanges([])).toBeUndefined();
  });

  it("uses GB for the UK", () => {
    expect(isoCountry("UK")).toBe("GB");
    expect(isoCountry("gb")).toBe("GB");
    expect(isoCountry("US")).toBe("US");
  });
});
