import { describe, expect, it } from "vitest";
import { parseRecontactRows, splitLine, usesRecid, RECONTACT_1 } from "./recontact-links";

describe("Recontact-1 links", () => {
  it("both recontact types carry recid; others do not", () => {
    expect(usesRecid("Recontact")).toBe(true);
    expect(usesRecid(RECONTACT_1)).toBe(true);
    expect(usesRecid(" Recontact-1 ")).toBe(true);
    expect(usesRecid("Adhocs")).toBe(false);
    expect(usesRecid(null)).toBe(false);
  });
  it("reads pasted Excel rows (tabs), CSV with quotes, semicolons; skips the header", () => {
    const r = parseRecontactRows("Respondent ID\tLink\nR1\thttps://c.example/a?x=1&y=2\n\"R,2\",https://c.example/b\nR3;https://c.example/c\n");
    expect(r.rows).toEqual([
      { recid: "R1", url: "https://c.example/a?x=1&y=2" },
      { recid: "R,2", url: "https://c.example/b" },
      { recid: "R3", url: "https://c.example/c" },
    ]);
    expect(r.skipped).toBe(0);
  });
  it("link column may come first; repeated IDs keep the last link; bad rows are counted", () => {
    const r = parseRecontactRows([
      ["link", "id"],
      ["https://c.example/1", "A"],
      ["https://c.example/2", "A"],
      ["https://c.example/3", ""],
      ["B", "no link"],
    ]);
    expect(r.rows).toEqual([{ recid: "A", url: "https://c.example/2" }]);
    expect(r.duplicates).toBe(1);
    expect(r.skipped).toBe(2);
  });
  it("splits a quoted line", () => {
    expect(splitLine('"a ""b""",https://x')).toEqual(['a "b"', "https://x"]);
  });
});
