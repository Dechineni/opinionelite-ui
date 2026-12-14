import { describe, expect, it } from "vitest";
import { ensureVendorMappings, plannedMappings } from "./mappings";

const projects = [
  { id: "p1", code: "SR1", projectType: "Adhocs", sampleSize: 100, clickQuota: 500, projectCpi: "4.00", vendorCpiOverride: null },
  { id: "p2", code: "SR2", projectType: "Adhocs", sampleSize: 50, clickQuota: 0, projectCpi: "10.00", vendorCpiOverride: "1.50" },
];
const vendors = [{ id: "eureka", code: "S1028" }, { id: "newv", code: "S1050" }];
const rules = [
  { supplierId: "eureka", cpiMode: "SHARED", payoutPct: "50", shownClientCpiPct: "50" },
  { supplierId: "newv", cpiMode: "STANDARD", payoutPct: null, shownClientCpiPct: "50" },
];

describe("vendor mappings for projects already shared", () => {
  it("adds only missing (project, vendor) pairs with each vendor's CPI", () => {
    const rows = plannedMappings({
      projects, vendors, rules, existing: [{ projectId: "p1", supplierId: "eureka" }],
      settings: { defaultPayoutPct: 30 }, origin: "https://opinion-elite.com",
    });
    expect(rows.map((r) => `${r.projectId}/${r.supplierId}`)).toEqual(["p1/newv", "p2/eureka", "p2/newv"]);
    const p1new = rows[0];
    expect(p1new.cpi).toBe("1.20"); // default 30% of $4
    expect(p1new.quota).toBe(100);
    expect(p1new.clickQuota).toBe(500);
    expect(p1new.supplierUrl).toBe("https://opinion-elite.com/Survey?projectId=SR1&supplierId=S1050&id=[identifier]");
    expect(rows[1].cpi).toBe("1.50"); // project's fixed vendor CPI wins
    expect(rows[2].cpi).toBe("1.50");
  });

  it("writes them in one statement and does nothing when there is nothing to add", async () => {
    const calls: any[] = [];
    const db: any = {
      vendorApiAccess: { findMany: async () => rules },
      project: { findMany: async () => projects },
      supplier: { findMany: async () => vendors },
      projectSupplierMap: { findMany: async () => [] },
      apiSetting: { findUnique: async () => null },
      $executeRaw: async (q: TemplateStringsArray, ...v: any[]) => { calls.push({ sql: q.join("?"), v }); return v[1].length; },
    };
    const added = await ensureVendorMappings(db, { origin: "https://opinion-elite.com", supplierIds: ["newv"] });
    expect(added).toBe(4);
    expect(calls.length).toBe(1);
    expect(/ON CONFLICT \("projectId","supplierId"\) DO NOTHING/.test(calls[0].sql)).toBe(true);

    const none: any = { ...db, vendorApiAccess: { findMany: async () => [] } };
    calls.length = 0;
    expect(await ensureVendorMappings(none, { origin: "x" })).toBe(0);
    expect(calls.length).toBe(0);
  });
});
