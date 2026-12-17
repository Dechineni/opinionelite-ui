import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  fillIdentifier: vi.fn(),
  vendorRedirect: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  getPrisma: () => ({ supplier: { findFirst: mocks.findFirst } }),
}));
vi.mock("@/lib/vendor-api/redirects", () => ({
  fillIdentifier: mocks.fillIdentifier,
  vendorRedirect: mocks.vendorRedirect,
}));

const supplier = {
  id: "supplier-db-id",
  code: "S1007",
  terminateUrl: "https://supplier.example/terminate?id=[identifier]",
  overQuotaUrl: "https://supplier.example/overquota?id=[identifier]",
  qualityTermUrl: "https://supplier.example/quality?id=[identifier]",
  surveyCloseUrl: "https://supplier.example/close?id=[identifier]",
};

const outcomes = [
  ["TERMINATE", "TERMINATE", supplier.terminateUrl],
  ["OVER_QUOTA", "OVERQUOTA", supplier.overQuotaUrl],
  ["QUALITY_TERM", "QUALITYTERM", supplier.qualityTermUrl],
  ["CLOSE", "CLOSE", supplier.surveyCloseUrl],
] as const;

function request(status: string, supplierId: string, id = "respondent-1") {
  const url = new URL("https://app.example/Thanks/Return");
  url.search = new URLSearchParams({ status, supplierId, id, projectId: "SR0172" }).toString();
  return new Request(url);
}

function location(response: Response) {
  expect(response.status).toBe(302);
  const url = new URL(response.headers.get("location")!);
  expect(url.origin).toBe("https://app.example");
  expect(url.pathname).toBe("/Thanks");
  return url;
}

describe("Thanks/Return DRAKO compatibility", () => {
  let GET: typeof import("./route").GET;

  beforeEach(async () => {
    vi.resetAllMocks();
    vi.resetModules();
    vi.stubEnv("DRAKO_SUPPLIER_CODE", "S1010");
    mocks.findFirst.mockResolvedValue(supplier);
    mocks.fillIdentifier.mockImplementation((tpl: string, id: string) => tpl.replace("[identifier]", id));
    mocks.vendorRedirect.mockImplementation(
  async (...args: [unknown, { url: string }]) => args[1].url
);
    ({ GET } = await import("./route"));
  });

  afterEach(() => vi.unstubAllEnvs());

  it.each(outcomes)("keeps DRAKO code internal for %s", async (status) => {
    const url = location(await GET(request(status, "s1010")));
    expect(url.searchParams.get("status")).toBe(status);
    expect(url.searchParams.has("next")).toBe(false);
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.vendorRedirect).not.toHaveBeenCalled();
  });

  it.each(outcomes)("keeps DRAKO database ID internal for %s", async (status) => {
    mocks.findFirst.mockResolvedValue({ ...supplier, code: "S1010" });
    const url = location(await GET(request(status, supplier.id)));
    expect(url.searchParams.get("status")).toBe(status);
    expect(url.searchParams.has("next")).toBe(false);
    expect(mocks.findFirst).toHaveBeenCalledTimes(1);
    expect(mocks.vendorRedirect).not.toHaveBeenCalled();
  });

  it.each(["S1007", ""])("keeps a reserved DRAKO respondent internal with supplier %s", async (key) => {
    const url = location(await GET(request("CLOSE", key, "DRK-" + "a".repeat(32))));
    expect(url.searchParams.has("next")).toBe(false);
    expect(mocks.findFirst).not.toHaveBeenCalled();
    expect(mocks.vendorRedirect).not.toHaveBeenCalled();
  });

  it.each(outcomes)("preserves ordinary supplier redirect for %s", async (status, outcome, tpl) => {
    const url = location(await GET(request(status, supplier.code)));
    const destination = tpl.replace("[identifier]", "respondent-1");
    expect(url.searchParams.get("status")).toBe(status);
    expect(url.searchParams.get("next")).toBe(destination);
    expect(mocks.vendorRedirect).toHaveBeenCalledWith(expect.anything(), {
      url: destination,
      supplier: supplier.id,
      projectId: "SR0172",
      outcome,
      identifier: "respondent-1",
    });
  });

  it("preserves internal fallback when no ordinary supplier URL is configured", async () => {
    mocks.findFirst.mockResolvedValue({ ...supplier, terminateUrl: null });
    const url = location(await GET(request("TERMINATE", supplier.code)));
    expect(url.searchParams.has("next")).toBe(false);
    expect(mocks.vendorRedirect).not.toHaveBeenCalled();
  });
});
