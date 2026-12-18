import { beforeEach, describe, expect, it, vi } from "vitest";

// CREATE ALL THE MOCK FCNCTIONS USED TO TEST THE API.
const mocks = vi.hoisted(() => ({
  authenticatedUser: vi.fn(),
  getPrisma: vi.fn(),
  normalFindMany: vi.fn(),
  apiFindMany: vi.fn(),
  projectGroupBy: vi.fn(),
  supplierGroupBy: vi.fn(),
}));

// MOCK THE AUTHENTICATION MODULE SO WE CAN CONTROL THE LOGGED-IN USER.
vi.mock("@/lib/auth/request", () => ({
  authenticatedUser: mocks.authenticatedUser,
}));

// MOCK PRISMA SO THE TESTS DONT'T CONNECT TO THE ACTUAL DATABASE.
vi.mock("@/lib/prisma", () => ({
  getPrisma: mocks.getPrisma,
}));

import { GET } from "./route";

// CREATE A REQUEST FOR THE DASHBOARD SUMMARY API.
const request = () =>
  new Request("http://localhost:3000/api/dashboard/dashboard-summary");

// SAMPLE NORMAL PROJECTS USED IN THE TEST CASES.
const normalProjects = [
  { id: "normal-1", code: "SR0189", name: "Normal One" },
  { id: "normal-2", code: "SR0183", name: "Normal Two" },
];

// SAMPLE API PROJECT SELECTIONS USED IN THE TEST CASES.
const apiSelections = [
  {
    project: {
      id: "api-1",
      code: "SR0188",
      name: "API One",
    },
  },
];

// SET UP THE MOCKED PRISMA METHODS USED BY THE API.
function mockDatabase() {
  mocks.getPrisma.mockReturnValue({
    project: {
      findMany: mocks.normalFindMany,
      groupBy: mocks.projectGroupBy,
    },
    apiSurveySelection: {
      findMany: mocks.apiFindMany,
    },
    supplierEntry: {
      groupBy: mocks.supplierGroupBy,
    },
  });
}

// PROVIDE SAMPLE DATABASE RESPONSES FOR SUCCESSFUL API REQUESTS.
function mockSuccessfulData() {
  mocks.normalFindMany.mockResolvedValue(normalProjects);
  mocks.apiFindMany.mockResolvedValue(apiSelections);

  // RETURN DIFFERENT STATUS COUNTS FOR NORMAL AND API PROJECTS.  
  mocks.projectGroupBy.mockImplementation(
    async (args: {
      where: {
        apiSurveySelection: {
          is?: null;
          isNot?: null;
        };
      };
    }) => {
      if ("is" in args.where.apiSurveySelection) {
        return [
          { status: "ACTIVE", _count: { _all: 94 } },
          { status: "CLOSED", _count: { _all: 8 } },
        ];
      }

      return [
        { status: "ACTIVE", _count: { status: 11 } },
      ];
    }
  );

  // RETURN THE COMPLETED RESPONDENT COUNT FOR EACH PROJECT.  
  mocks.supplierGroupBy.mockResolvedValue([
    {
      projectId: "normal-2",
      _count: { _all: 1 },
    },
    {
      projectId: "api-1",
      _count: { _all: 2 },
    },
  ]);
}

describe("Dashboard Summary API", () => {
    // RESET ALL MOCKS AND PREPATE DEFAULT TEST DATA DEFORE EACH TEST.
    beforeEach(() => {
        vi.resetAllMocks();

        mocks.authenticatedUser.mockResolvedValue({
        id: "internal-user",
        });

        mockDatabase();
        mockSuccessfulData();
    });

    // CHECK THAT THE API REJECTS REQUESTS FROM USERS WHO ARE NOT LOGGED IN.
    it("rejects unauthenticated requests", async () => {
        mocks.authenticatedUser.mockResolvedValue(null);

        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(401);
        expect(body).toEqual({
        error: "Unauthorized",
        });

        // MAKE SURE THE DATABASE IS NOT ACCESSED FOR UNAUTHENTICATED USERS.
        expect(mocks.getPrisma).not.toHaveBeenCalled();
    });

    // CHECK THAT THE API RETURNS THE CORRECT DASHBOARD RESPOSNE STRUCTURE AND DATA.
    it("returns the expected Dashboard response contract", async () => {
        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(200);

        expect(body).toEqual({
        projects: {
            items: [
            {
                id: "normal-1",
                code: "SR0189",
                name: "Normal One",
                c: 0,
            },
            {
                id: "normal-2",
                code: "SR0183",
                name: "Normal Two",
                c: 1,
            },
            ],
            statusCounts: {
            ACTIVE: 94,
            INACTIVE: 0,
            CLOSED: 8,
            },
        },
        apiProjects: {
            items: [
            {
                id: "api-1",
                code: "SR0188",
                name: "API One",
                c: 2,
            },
            ],
            statusCounts: {
            ACTIVE: 11,
            INACTIVE: 0,
            CLOSED: 0,
            },
        },
        });
    });

    // CHECK THAT BOTH PROJECT QUERIES RETURN ONLY THE FIVE MOST RECENT RECORDS.
    it("limits both recent-project queries to five records", async () => {
        await GET(request());

        expect(mocks.normalFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
            take: 5,
            orderBy: {
            createdAt: "desc",
            },
        })
        );

        expect(mocks.apiFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
            take: 5,
            orderBy: {
            updatedAt: "desc",
            },
        })
        );
    });

    // CHECK THAT NORMAL AND API PROJECT STATUS COUNTS ARE FETCHED SEPERATELY.
    it("counts normal and API project statuses separately", async () => {
        await GET(request());

        expect(mocks.projectGroupBy).toHaveBeenCalledWith(
        expect.objectContaining({
            by: ["status"],
            where: {
            apiSurveySelection: {
                is: null,
            },
            },
        })
        );

        expect(mocks.projectGroupBy).toHaveBeenCalledWith(
        expect.objectContaining({
            by: ["status"],
            where: {
            apiSurveySelection: {
                isNot: null,
            },
            },
        })
        );
    });

    // CHECK THAT COMPLETED RESPONDENT COUNTS ARE FETCHED ONLY FOR DISPLAYED PROJECTS.
    it("counts completions only for displayed projects", async () => {
        await GET(request());

        expect(mocks.supplierGroupBy).toHaveBeenCalledWith({
        by: ["projectId"],
        where: {
            projectId: {
            in: ["normal-1", "normal-2", "api-1"],
            },
            finalOutcome: "COMPLETE",
        },
        _count: {
            _all: true,
        },
        });
    });

    // CHECK THAT THE API RETURNS EMPTY PROJECT LISTS AND ZERO COUNTS WHEN NO DATA EXISTS.
    it("returns zero counts for an empty dataset", async () => {
        mocks.normalFindMany.mockResolvedValue([]);
        mocks.apiFindMany.mockResolvedValue([]);
        mocks.projectGroupBy.mockResolvedValue([]);

        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(200);

        expect(body.projects.items).toEqual([]);
        expect(body.apiProjects.items).toEqual([]);

        expect(body.projects.statusCounts).toEqual({
        ACTIVE: 0,
        INACTIVE: 0,
        CLOSED: 0,
        });

        expect(body.apiProjects.statusCounts).toEqual({
        ACTIVE: 0,
        INACTIVE: 0,
        CLOSED: 0,
        });

        // NO NEED TO FETCH RESPONDENT COUNTS WHEN THERE ARE NO PROJECTS.
        expect(mocks.supplierGroupBy).not.toHaveBeenCalled();
    });

    // CHECK THAT API SELECTIONS WITHOUT A RELATED PROJECT ARE IGNORED.
    it("excludes API selections without a related project", async () => {
        mocks.apiFindMany.mockResolvedValue([
        { project: null },
        ...apiSelections,
        ]);

        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(200);
        expect(body.apiProjects.items).toHaveLength(1);
        expect(body.apiProjects.items[0].id).toBe("api-1");
    });

    // CHECK THAT PROJECTS WITHOUT COMPLETED RESPONDENTS HAVE A COUNT OF ZERO.
    it("uses zero when a project has no completed respondents", async () => {
        mocks.supplierGroupBy.mockResolvedValue([]);

        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(200);

        expect(body.projects.items[0].c).toBe(0);
        expect(body.projects.items[1].c).toBe(0);
        expect(body.apiProjects.items[0].c).toBe(0);
    });

    // CHECK THAT UNSUPPORTED PROJECT STATUSES ARE NOT INCLUDED IN THE RESPONSE.
    it("does not return status groups outside the displayed cards", async () => {
        mocks.projectGroupBy.mockImplementation(
        async (args: {
            where: {
            apiSurveySelection: {
                is?: null;
                isNot?: null;
            };
            };
        }) => {
            if ("is" in args.where.apiSurveySelection) {
            return [
                { status: "ACTIVE", _count: { _all: 3 } },
                { status: "PAUSED", _count: { _all: 2 } },
            ];
            }

            return [
            { status: "ACTIVE", _count: { status: 4 } },
            { status: "BOOKED", _count: { status: 1 } },
            ];
        }
        );

        const response = await GET(request());
        const body = await response.json();

        expect(body.projects.statusCounts).toEqual({
        ACTIVE: 3,
        INACTIVE: 0,
        CLOSED: 0,
        });

        expect(body.apiProjects.statusCounts).toEqual({
        ACTIVE: 4,
        INACTIVE: 0,
        CLOSED: 0,
        });
    });

    // CHECK THAT THE API RETURNS A GENERIC ERROR WHEN A DATABASE QUERY FAILS.
    it("returns HTTP 500 when a database query fails", async () => {
        mocks.normalFindMany.mockRejectedValue(
        new Error("Database unavailable")
        );

        const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

        try {
        const response = await GET(request());
        const body = await response.json();

        expect(response.status).toBe(500);

        expect(body).toEqual({
            error: "Failed to load dashboard summary",
        });

        // MAKE SURE INTERNAL DATABASE ERROR DETAILS ARE NOT EXPOSED.
        expect(JSON.stringify(body)).not.toContain(
            "Database unavailable"
        );
        } 
        // RESTORE THE ORIGINAL CONSOLE.ERROR AFTER THE TEST.
        finally {
        consoleSpy.mockRestore();
        }
    });

    // CHECK THAT SUCCESSFUL DASHBOARD RESPONSES ARE NOT CACHED.
    it("prevents caching of successful responses", async () => {
        const response = await GET(request());

        expect(response.headers.get("Cache-Control")).toBe(
        "private, no-store"
        );
    });
    
});