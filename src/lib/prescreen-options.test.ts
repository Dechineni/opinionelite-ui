import { describe, expect, it } from "vitest";
import { insertOptions, patchOptions, syncOptions, toOptionRows } from "./prescreen-options";
import { LIBRARY_QUESTIONS } from "./prescreenlibrary";
import { ageRanges, isAgeKey, questionKey } from "./vendor-api/targeting";

function fakeDb(existing: any[] = []) {
  const calls: { sql: string; values: any[] }[] = [];
  return {
    calls,
    prescreenOption: { findMany: async () => existing },
    $executeRaw: async (q: TemplateStringsArray, ...values: any[]) => {
      calls.push({ sql: q.join("?"), values });
      return 1;
    },
  };
}

describe("bulk prescreen options", () => {
  it("210 options (DMA) are inserted in one statement, none dropped", async () => {
    const db = fakeDb();
    const labels = Array.from({ length: 210 }, (_, i) => `DMA ${i + 1}`);
    await insertOptions(db, "q1", toOptionRows(labels));
    expect(db.calls.length).toBe(1);
    expect(/INSERT INTO "PrescreenOption"/.test(db.calls[0].sql)).toBe(true);
    expect(db.calls[0].values[1].length).toBe(210);
    expect(db.calls[0].values[2][209]).toBe("DMA 210");
    expect(db.calls[0].values[4][5]).toBe(5);
  });

  it("1,200 options go in 3 statements", async () => {
    const db = fakeDb();
    await insertOptions(db, "q1", toOptionRows(Array.from({ length: 1200 }, (_, i) => `o${i}`)));
    expect(db.calls.length).toBe(3);
  });

  it("save keeps ids of unchanged options, inserts new, deletes removed (3 statements)", async () => {
    const db = fakeDb([
      { id: "a", label: "Male", value: "Male", enabled: true, validate: false, quota: 10 },
      { id: "b", label: "Female", value: "Female", enabled: true, validate: false, quota: 0 },
      { id: "c", label: "Other", value: "Other", enabled: false, validate: false, quota: 0 },
    ]);
    await syncOptions(db, "q1", [
      { label: "Female", value: "Female", sortOrder: 0, enabled: false },
      { label: "Male", value: "Male", sortOrder: 1 },
      { label: "Prefer not to say", value: "Prefer not to say", sortOrder: 2, enabled: true },
    ]);
    expect(db.calls.length).toBe(3);
    const [del, upd, ins] = db.calls;
    expect(/DELETE/.test(del.sql)).toBe(true);
    expect(del.values[1]).toEqual(["c"]);
    expect(/UPDATE/.test(upd.sql)).toBe(true);
    expect(upd.values[0]).toEqual(["b", "a"]);
    expect(upd.values[4]).toEqual([false, true]); // Female switched off; Male keeps enabled
    expect(upd.values[6]).toEqual([0, 10]); // Male keeps its quota
    expect(/INSERT/.test(ins.sql)).toBe(true);
    expect(ins.values[2]).toEqual(["Prefer not to say"]);
  });

  it("patch by id updates only what was sent, in one statement", async () => {
    const db = fakeDb([{ id: "a", label: "Yes", value: "Yes", sortOrder: 0, enabled: false, validate: false, quota: 0 }]);
    await patchOptions(db, "q1", [{ optionId: "a", enabled: true }, { optionId: "missing", enabled: true }]);
    expect(db.calls.length).toBe(1);
    expect(db.calls[0].values[0]).toEqual(["a"]);
    expect(db.calls[0].values[1]).toEqual(["Yes"]);
    expect(db.calls[0].values[4]).toEqual([true]);
  });
});

describe("library: age question in Personal Profile", () => {
  const q = LIBRARY_QUESTIONS.personal.find((x) => x.key === "standard_age_1")!;
  it("exists with standard brackets", () => {
    expect(q.title).toBe("STANDARD_AGE");
    expect(q.controlType).toBe("RADIO");
    expect(q.options!.map((o) => o.label)).toEqual(["Under 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"]);
  });
  it("Vendor API reads the brackets as age ranges", () => {
    expect(isAgeKey(questionKey(q.title))).toBe(true);
    expect(ageRanges(q.options!.map((o) => o.label))).toEqual([
      { min: 0, max: 17 }, { min: 18, max: 24 }, { min: 25, max: 34 }, { min: 35, max: 44 },
      { min: 45, max: 54 }, { min: 55, max: 64 }, { min: 65, max: null },
    ]);
  });
});
