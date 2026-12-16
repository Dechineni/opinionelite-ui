import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/projects/[projectId]/survey-live/route";
import { validateDrakoAccess, requiresDrakoProtection } from "@/lib/drako/validation";

const mockPrisma = {
  $executeRaw: vi.fn(),
  project: {
    findFirst: vi.fn(),
  },

  surveyRedirect: {
    findFirst: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },

  supplierEntry: {
    findFirst: vi.fn(),
  },

  respondent: {
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    create: vi.fn(),
  },
};

vi.mock("@/lib/prisma", () => ({
  getPrisma: () => mockPrisma,
}));

vi.mock("@/lib/drako/validation", () => ({
  validateDrakoAccess: vi.fn(),
  requiresDrakoProtection: vi.fn(),
}));

const mockedValidateDrakoAccess =
  vi.mocked(validateDrakoAccess);

const mockedRequiresDrakoProtection =
  vi.mocked(requiresDrakoProtection);

describe("survey live route", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    (globalThis as typeof globalThis & { __surveyLiveCache?: Map<string, unknown> }).__surveyLiveCache?.clear();

    mockedRequiresDrakoProtection.mockResolvedValue(false);
    mockPrisma.$executeRaw.mockResolvedValue(1);
  });

  it("returns finalized respondents to the supplier without changing the outcome", async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJ1",
      code: "SR1000",
      surveyLiveUrl: "https://client.com/survey",
      projectType: "Adhocs",
    });

    mockPrisma.surveyRedirect.findFirst.mockResolvedValue({
      id: "RID1",
      result: "COMPLETE",
    });

    const req = new Request(
      "https://test.com/api/projects/PRJ1/survey-live?supplierId=S1007&id=EXT001"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJ1",
      }),
    });

    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location")!);
    expect(location.origin).toBe("https://test.com");
    expect(location.pathname).toBe("/Thanks/Return");
    expect(Object.fromEntries(location.searchParams)).toEqual({
      status: "TERMINATE", projectId: "PRJ1", supplierId: "S1007", id: "EXT001",
    });
    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    expect(mockPrisma.respondent.create).not.toHaveBeenCalled();
    expect(mockPrisma.surveyRedirect.create).not.toHaveBeenCalled();
    expect(mockPrisma.surveyRedirect.update).not.toHaveBeenCalled();
  });

  it("returns 404 when project does not exist", async () => {
    mockPrisma.project.findFirst.mockResolvedValue(null);

    const req = new Request(
      "https://test.com/api/projects/PRJ404/survey-live?supplierId=S1&id=EXT1"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJ404",
      }),
    });

    expect(res.status).toBe(404);

    const body = await res.json();

    expect(body.error).toContain("Project not found");
  });

  it("records a missing survey link and returns the respondent as closed", async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJ400",
      code: "SR400",
      surveyLiveUrl: null,
      projectType: "Adhocs",
    });

    const req = new Request(
      "https://test.com/api/projects/PRJ400/survey-live?supplierId=S1&id=EXT1"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJ400",
      }),
    });

    expect(res.status).toBe(302);
    const location = new URL(res.headers.get("location")!);
    expect(location.origin).toBe("https://test.com");
    expect(location.pathname).toBe("/Thanks/Return");
    expect(Object.fromEntries(location.searchParams)).toEqual({
      status: "CLOSE", projectId: "SR400", supplierId: "S1", id: "EXT1",
    });
    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    expect(mockPrisma.$executeRaw).toHaveBeenCalledWith(
      expect.anything(), "SURVEY_CLOSE", "NO_SURVEY_LINK", "PRJ400", "S1", "EXT1"
    );
    expect(mockPrisma.surveyRedirect.create).not.toHaveBeenCalled();
    expect(mockPrisma.surveyRedirect.update).not.toHaveBeenCalled();
  });

  it.each([
    "[identifier]",
    "{identifier}",
    "identifier",
    "",
    "   ",
  ])(
  "does not create tracking records for placeholder externalId %s",
  async (externalId) => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJPH",
      code: "SRPH",
      surveyLiveUrl: "https://client.com/survey",
      projectType: "Adhocs",
    });

    mockPrisma.surveyRedirect.findFirst.mockResolvedValue(null);
    mockPrisma.surveyRedirect.findMany.mockResolvedValue([]);

    mockPrisma.respondent.findUnique.mockResolvedValue(null);
    mockPrisma.respondent.findFirst.mockResolvedValue(null);

    const req = new Request(
      `https://test.com/api/projects/PRJPH/survey-live?supplierId=S1&id=${encodeURIComponent(
        externalId
      )}`
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJPH",
      }),
    });

    expect(res.status).toBe(302);

    expect(
      mockPrisma.respondent.create
    ).not.toHaveBeenCalled();

    expect(
      mockPrisma.surveyRedirect.create
    ).not.toHaveBeenCalled();

    expect(
      mockPrisma.surveyRedirect.update
    ).not.toHaveBeenCalled();
  }
);

  it("allows Adhoc project without recid", async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJADHOC",
      code: "SRADHOC",
      surveyLiveUrl: "https://client.com/survey",
      projectType: "Adhocs",
    });

    mockPrisma.surveyRedirect.findFirst.mockResolvedValue(null);
    mockPrisma.surveyRedirect.findMany.mockResolvedValue([]);

    mockPrisma.respondent.findUnique.mockResolvedValue(null);
    mockPrisma.respondent.findFirst.mockResolvedValue(null);

    const req = new Request(
      "https://test.com/api/projects/PRJADHOC/survey-live?supplierId=S1007&id=EXT001"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJADHOC",
      }),
    });

    expect(res.status).toBe(302);
  });

  it("blocks Recontact single-parameter flow when recid is missing", async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJREC",
      code: "SRREC",
      surveyLiveUrl: "https://client.com/survey?[identifier]",
      projectType: "Recontact",
    });

    mockPrisma.surveyRedirect.findFirst.mockResolvedValue(null);
    mockPrisma.supplierEntry.findFirst.mockResolvedValue(null);
    mockPrisma.respondent.findFirst.mockResolvedValue(null);

    const req = new Request(
      "https://test.com/api/projects/PRJREC/survey-live?supplierId=S1007&id=EXT001"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJREC",
      }),
    });

    expect(res.status).toBe(400);

    expect(
      mockPrisma.respondent.create
    ).not.toHaveBeenCalled();

    expect(
      mockPrisma.surveyRedirect.create
    ).not.toHaveBeenCalled();
  });

  it("blocks reattempt when same recid is reused with a different externalId", async () => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJREC2",
      code: "SRREC2",
      surveyLiveUrl: "https://client.com/survey?[identifier]",
      projectType: "Recontact",
    });

    mockPrisma.surveyRedirect.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "RID1",
        externalId: "OLD001",
        result: "COMPLETE",
      });

    const req = new Request(
      "https://test.com/api/projects/PRJREC2/survey-live?supplierId=S1007&id=NEW001&recid=REC001"
    );

    const res = await GET(req, {
      params: Promise.resolve({
        projectId: "PRJREC2",
      }),
    });

    expect(res.status).toBe(409);

    const body = await res.json();

    expect(body.error).toContain("Survey already attempted");
    expect(body.priorResult).toBe("COMPLETE");

    expect(
      mockPrisma.surveyRedirect.create
    ).not.toHaveBeenCalled();
  });

  it(
    "blocks invalid drako survey-live access",
    async () => {
      mockedRequiresDrakoProtection.mockResolvedValue(true);

      mockedValidateDrakoAccess.mockResolvedValue({
        valid: false,
        status: 403,
        reason: "Traffic disabled",
      } as any);

      const req = new Request(
        "https://test.com/api/projects/PRJ1/survey-live?supplierId=S1010&id=ABC123"
      );

      const res = await GET(req, {
        params: Promise.resolve({
          projectId: "PRJ1",
        }),
      });

      expect(res.status).toBe(403);

      expect(
        mockedValidateDrakoAccess
      ).toHaveBeenCalledWith(
        mockPrisma,
        "PRJ1",
        "S1010"
      );
    }
  );

  it(
    "blocks reserved drako identifiers when supplierId is missing",
    async () => {
      mockedRequiresDrakoProtection.mockResolvedValue(
        true
      );

      mockedValidateDrakoAccess.mockResolvedValue({
        valid: false,
        status: 403,
        reason: "Supplier not found",
      } as any);

      const req = new Request(
        "https://test.com/api/projects/PRJ1/survey-live?id=DRK-a1b2c3d4e5f678901234567890abcdef"
      );

      const res = await GET(req, {
        params: Promise.resolve({
          projectId: "PRJ1",
        }),
      });

      expect(res.status).toBe(403);

      expect(
        mockedValidateDrakoAccess
      ).toHaveBeenCalledWith(
        mockPrisma,
        "PRJ1",
        ""
      );
    }
  );

  it.each([
    { incoming: "  NEWREC  ", redirect: "OLDREC", respondent: "OTHER", entry: "ENTRY", expected: "NEWREC" },
    { incoming: "", redirect: "  OLDREC  ", respondent: "OTHER", entry: "ENTRY", expected: "OLDREC" },
    { incoming: "   ", redirect: "   ", respondent: "  OTHER  ", entry: "ENTRY", expected: "OTHER" },
    { incoming: "", redirect: null, respondent: "   ", entry: "  ENTRY  ", expected: "ENTRY" },
    { incoming: "", redirect: null, respondent: null, entry: null, expected: "" },
  ])("resolves RECID from incoming value or stored tracking data: $expected", async ({ incoming, redirect, respondent, entry, expected }) => {
    mockPrisma.project.findFirst.mockResolvedValue({
      id: "PRJREC", code: "SRREC", projectType: "Recontact",
      surveyLiveUrl: "https://client.com/survey?p=[projectId]&id={identifier}&recid=[recid]&missing=[unknown]",
    });
    mockPrisma.surveyRedirect.findFirst.mockImplementation(async (args) =>
      args.select?.recid ? { recid: redirect } : { id: "PID123", result: null });
    mockPrisma.respondent.findFirst.mockResolvedValue({ recid: respondent });
    mockPrisma.supplierEntry.findFirst.mockResolvedValue({ recid: entry });
    mockPrisma.respondent.findUnique.mockResolvedValue({ id: "RESP1" });
    const query = new URLSearchParams({ supplierId: "S1", id: "EXT1", recid: incoming });
    const res = await GET(new Request(`https://test.com/api/projects/PRJREC/survey-live?${query}`), {
      params: Promise.resolve({ projectId: "PRJREC" }),
    });
    expect(res.status).toBe(302);
    const destination = new URL(res.headers.get("location")!);
    expect(destination.searchParams.get("p")).toBe("SRREC");
    expect(destination.searchParams.get("id")).toBe("PID123");
    expect(destination.searchParams.get("recid")).toBe(expected);
    expect(destination.searchParams.get("missing")).toBe("");
    if (incoming.trim()) {
      expect(mockPrisma.surveyRedirect.findFirst).toHaveBeenCalledTimes(1);
      expect(mockPrisma.respondent.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.supplierEntry.findFirst).not.toHaveBeenCalled();
    }
  });

});
