import { describe, expect, it } from "vitest";
import { ageRange, mapDevices, mapQualifications, mergeRanges, parseProfileLibrary, type CintProfileDef } from "./qualifications";

const LIB_BODY = {
  profiles: [
    { object: "regular", name: "AGE", targets: [{ conditions: [{ object: "range", question_id: 42 }] }], constraints: { minimum: 13, maximum: 99 } },
    {
      object: "regular",
      name: "GENDER",
      targets: [
        { text: "Male", conditions: [{ object: "selection", question_id: 43, option: "1" }] },
        { text: "Female", conditions: [{ object: "selection", question_id: 43, option: "2" }] },
      ],
    },
    { object: "regular", name: "ZIP", targets: [{ conditions: [{ object: "open_ended", question_id: 45 }] }] },
    {
      object: "regular",
      name: "STATE",
      targets: [
        { text: "New York", conditions: [{ object: "selection", question_id: 96, option: "33" }] },
        { text: "Alaska", conditions: [{ object: "selection", question_id: 96, option: "2" }] },
        { text: "Texas", conditions: [{ object: "selection", question_id: 96, option: "44" }] },
      ],
    },
    {
      object: "regular",
      name: "STANDARD_PETS",
      targets: [
        { text: "Dog", conditions: [{ object: "selection", question_id: 639, option: "1" }] },
        { text: "Cat", conditions: [{ object: "selection", question_id: 639, option: "2" }] },
        { text: "Fish", conditions: [{ object: "selection", question_id: 639, option: "3" }] },
      ],
    },
  ],
};
const lib: CintProfileDef[] = parseProfileLibrary(LIB_BODY);
const opt = (value: string, validate: boolean) => ({ label: value, value, enabled: true, validate });

describe("qualifications", () => {
  it("parses the library and age ranges", () => {
    expect(lib.length).toBe(5);
    expect(JSON.stringify(ageRange("18-24"))).toBe("[18,24]");
    expect(JSON.stringify(ageRange("65+"))).toBe("[65,99]");
    expect(JSON.stringify(ageRange("Under 18"))).toBe("[13,17]");
    expect(JSON.stringify(mergeRanges([[25, 34], [18, 24], [45, 54]]))).toBe("[[18,34],[45,54]]");
  });

  it("maps age buckets, state, ZIP list, pets; skips unrestricted and unknown", () => {
    const m = mapQualifications(lib, [
      { title: "STANDARD_AGE", controlType: "RADIO", options: [opt("Under 18", false), opt("18-24", true), opt("25-34", true), opt("35-44", false), opt("65+", true)] },
      { title: "STANDARD_GENDER", controlType: "RADIO", options: [opt("Male", true), opt("Female", true)] },
      { title: "STANDARD_STATE", controlType: "DROPDOWN", options: [opt("NEW YORK", true), opt("ALASKA", false), opt("TEXAS", true)] },
      { title: "STANDARD_ZIPCODE", controlType: "TEXT", textType: "ZIPCODE", options: [opt("10001", false), opt("02134", false)] },
      { title: "STANDARD_PETS", controlType: "CHECKBOX", options: [opt("Dog", true), opt("Cat", false), opt("Fish", false)] },
      { title: "CSEC_IN_CDQ3", controlType: "RADIO", options: [opt("1", true), opt("2", false)] },
    ]);
    expect(m.sent.length).toBe(4);
    const age = m.profiles.find((p) => p.question_id === 42)!;
    expect(JSON.stringify(age.targets.map((t) => [t.conditions[0].min, t.conditions[0].max]))).toBe("[[18,34],[65,99]]");
    const state = m.profiles.find((p) => p.question_id === 96)!;
    expect(JSON.stringify(state.targets.map((t) => t.conditions[0].option))).toBe('["33","44"]');
    expect(state.targets.reduce((s, t) => s + t.quota.completes_goal_percentage, 0)).toBe(100);
    const zip = m.profiles.find((p) => p.question_id === 45)!;
    expect(JSON.stringify(zip.targets[0].conditions[0].open_ended_values)).toBe('["10001","02134"]');
    expect(m.profiles.some((p) => p.question_id === 43)).toBe(false); // gender: everyone qualifies
    expect(m.skipped.some((s) => s.name === "CSEC_IN_CDQ3")).toBe(true);
  });

  it("matches differently worded answers and renamed questions", () => {
    const lib2 = parseProfileLibrary({
      profiles: [
        { object: "regular", name: "STANDARD_CELL_PLAN", targets: [
          { text: "Pre-paid", conditions: [{ object: "selection", question_id: 700, option: "1" }] },
          { text: "Contract", conditions: [{ object: "selection", question_id: 700, option: "2" }] },
        ] },
        { object: "regular", name: "KIDS_STANDARD", targets: [
          { text: "Yes", conditions: [{ object: "selection", question_id: 701, option: "1" }] },
          { text: "No", conditions: [{ object: "selection", question_id: 701, option: "2" }] },
        ] },
      ],
    });
    const m = mapQualifications(lib2, [
      { title: "STANDARD_CELL_PLAN", controlType: "RADIO", options: [opt("Prepaid", true), opt("Contract", false)] },
      { title: "STANDARD_KIDS", controlType: "RADIO", options: [opt("Yes", true), opt("No", false)] },
    ]);
    expect(m.sent.length).toBe(2);
  });

  it("devices and quotas", () => {
    const devLib = parseProfileLibrary({ profiles: [
      { object: "regular", name: "MS_is_mobile", targets: [
        { text: "False", conditions: [{ object: "selection", question_id: 8214, option: "false" }] },
        { text: "True", conditions: [{ object: "selection", question_id: 8214, option: "true" }] } ] },
      { object: "regular", name: "MS_is_tablet", targets: [
        { text: "False", conditions: [{ object: "selection", question_id: 8213, option: "false" }] },
        { text: "True", conditions: [{ object: "selection", question_id: 8213, option: "true" }] } ] },
    ] });
    const d1 = mapDevices(devLib, { desktop: true, mobile: false, tablet: false });
    expect(JSON.stringify(d1.profiles.map((p) => [p.question_id, p.targets[0].conditions[0].option]))).toBe('[[8214,"false"]]');
    const d2 = mapDevices(devLib, { desktop: false, mobile: true, tablet: false });
    expect(d2.profiles.length).toBe(2);
    expect(mapDevices(devLib, { desktop: true, mobile: true, tablet: true }).profiles.length).toBe(0);
    expect(mapDevices(devLib, { desktop: true, mobile: false, tablet: true }).skipped.length).toBe(1);

    const m = mapQualifications(lib, [
      { title: "STANDARD_STATE", controlType: "DROPDOWN", options: [opt("NEW YORK", true), opt("ALASKA", false), opt("TEXAS", true)] },
    ], [{ question: "STANDARD_STATE", answer: "NEW YORK", target: 30 }, { question: "STANDARD_STATE", answer: "TEXAS", target: 10 }]);
    const st = m.profiles[0];
    expect(st.quotas_enabled).toBe(true);
    expect(JSON.stringify(st.targets.map((t) => t.quota.completes_goal_percentage))).toBe("[75,25]");
  });

  it("keeps a question on our side when an allowed answer isn't on Cint", () => {
    const m = mapQualifications(lib, [
      { title: "STANDARD_PETS", controlType: "CHECKBOX", options: [opt("Dog", true), opt("Hamster", true), opt("Cat", false)] },
    ]);
    expect(m.profiles.length).toBe(0);
    expect(m.skipped[0].why.includes("Hamster")).toBe(true);
  });
});
