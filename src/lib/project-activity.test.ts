import { describe, expect, it } from "vitest";
import { bucketKeys, bucketLabel, fillGrid, normTz, normUnit } from "./project-activity";

describe("project activity buckets", () => {
  // 2026-12-10 01:30 UTC = 07:00 in Kolkata, a Thursday
  const now = new Date(Date.UTC(2026, 11, 10, 1, 30));

  it("hourly: 48 hours in the viewer's zone, ending this hour", () => {
    const k = bucketKeys("hour", "Asia/Kolkata", now);
    expect(k.length).toBe(48);
    expect(k[47]).toBe("2026-12-10T07");
    expect(k[46]).toBe("2026-12-10T06");
    expect(k[0]).toBe("2026-12-08T08");
  });

  it("daily: 30 days ending today (local date)", () => {
    const k = bucketKeys("day", "Asia/Kolkata", now);
    expect(k.length).toBe(30);
    expect(k[29]).toBe("2026-12-10T00");
    expect(k[0]).toBe("2026-11-11T00");
    // in New York it is still 9 Dec
    expect(bucketKeys("day", "America/New_York", now)[29]).toBe("2026-12-09T00");
  });

  it("weekly: 12 weeks, each starting Monday", () => {
    const k = bucketKeys("week", "Asia/Kolkata", now);
    expect(k.length).toBe(12);
    expect(k[11]).toBe("2026-12-07T00");
    expect(k[10]).toBe("2026-11-30T00");
  });

  it("fills a zero grid and ignores unknown buckets and statuses", () => {
    const keys = ["2026-12-09T00", "2026-12-10T00"];
    const g = fillGrid(keys, [
      { bucket: "2026-12-10T00", series: "ENTRANT", n: 5 },
      { bucket: "2026-12-10T00", series: "complete", n: 2 },
      { bucket: "2026-12-01T00", series: "COMPLETE", n: 9 },
      { bucket: "2026-12-09T00", series: "WEIRD", n: 1 },
    ]);
    expect(g[0].ENTRANT).toBe(0);
    expect(g[1].ENTRANT).toBe(5);
    expect(g[1].COMPLETE).toBe(2);
    expect(g[0].COMPLETE).toBe(0);
  });

  it("labels and input cleaning", () => {
    expect(bucketLabel("2026-12-10T07", "hour")).toBe("10 Dec 07:00");
    expect(bucketLabel("2026-12-10T00", "day")).toBe("10 Dec");
    expect(bucketLabel("2026-12-07T00", "week")).toBe("Wk of 7 Dec");
    expect(normUnit("month")).toBe("day");
    expect(normTz("Asia/Kolkata")).toBe("Asia/Kolkata");
    expect(normTz("x'; drop table")).toBe("UTC");
  });
});
