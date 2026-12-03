import { beforeEach, describe, expect, it, vi } from "vitest";

const security = vi.hoisted(() => ({ authenticatedUser: vi.fn() }));
const reports = vi.hoisted(() => ({ generateProjectReport: vi.fn(), generatePrescreenReport: vi.fn() }));
vi.mock("@/lib/auth/request", () => security);
vi.mock("@/lib/reports/project-report", () => reports);

import { GET } from "./route";
const url = "https://opinion-elite.com/api/projects/SR001/report?type=project";
const ctx = { params: Promise.resolve({ projectId: "SR001" }) };

beforeEach(() => {
  vi.clearAllMocks();
  security.authenticatedUser.mockResolvedValue({
    id: "s1", email: "analyst@example.invalid", name: "Analyst", role: "manager",
    expiresAt: new Date(Date.now() + 60000),
  });
});

describe("project report verified-session authorization", () => {
  it("returns 401 before report generation for invalid or absent sessions", async () => {
    security.authenticatedUser.mockResolvedValueOnce(null);
    const response = await GET(new Request(url), ctx);
    expect(response.status).toBe(401);
    expect(reports.generateProjectReport).not.toHaveBeenCalled();
    expect(reports.generatePrescreenReport).not.toHaveBeenCalled();
  });
  it("continues to validate report types for verified analysts", async () => {
    const response = await GET(new Request(url.replace("type=project", "type=invalid")), ctx);
    expect(response.status).toBe(400);
    expect(reports.generateProjectReport).not.toHaveBeenCalled();
  });
});
