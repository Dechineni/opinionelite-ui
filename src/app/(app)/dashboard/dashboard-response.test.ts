import { describe, expect, it } from "vitest";
import { isDashboardResponse } from "./dashboard-response";

// SAMPLE VALID DASHBOARD RESPONSE USED TO TEST THE RESPONSE VALIDATION.
const validResponse = {
  projects: {
    items: [
      {
        id: "normal-1",
        code: "SR0189",
        name: "Normal Project",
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
        name: "API Project",
        c: 0,
      },
    ],
    statusCounts: {
      ACTIVE: 11,
      INACTIVE: 0,
      CLOSED: 0,
    },
  },
};

describe("Dashboard response validation", () => {

    // CHECK THAT THE VALIDATOR ACCEPTS A CORRECTLY STRUCTURED DASHBOARD RESPONSE.
    it("accepts a valid Dashboard response", () => {
        expect(isDashboardResponse(validResponse)).toBe(true);
    });

    // CHECK THAT THE VALIDATOR ACCEPTS EMPTY PROJECT LISTS WITH ZERO STATUS COUNTS.
    it("accepts valid empty datasets", () => {
        expect(
        isDashboardResponse({
            projects: {
            items: [],
            statusCounts: {
                ACTIVE: 0,
                INACTIVE: 0,
                CLOSED: 0,
            },
            },
            apiProjects: {
            items: [],
            statusCounts: {
                ACTIVE: 0,
                INACTIVE: 0,
                CLOSED: 0,
            },
            },
        })
        ).toBe(true);
    });

    // CHECK THAT THE VALIDATOR REJECTS A RESPONSE WHEN STATUSCOUNTS IS MISSING.
    it("rejects a missing statusCounts object", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            items: validResponse.projects.items,
            },
        })
        ).toBe(false);
    });

    // CHECK THAT THE VALIDATOR REJECTS NULL VALUES FOR STATUSCOUNTS.
    it("rejects null statusCounts", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            ...validResponse.projects,
            statusCounts: null,
            },
        })
        ).toBe(false);
    });

    // CHECK THAT ALL REQUIRED PROJECT STATUS VALUES ARE PRESENT.
    it("rejects missing required status values", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            ...validResponse.projects,
            statusCounts: {
                ACTIVE: 94,
                CLOSED: 8,
            },
            },
        })
        ).toBe(false);
    });

    // CHECK THAT NEGATIVE VALUES ARE NOT ACCEPTED AS STATUS COUNTS.
    it("rejects negative status counts", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            ...validResponse.projects,
            statusCounts: {
                ACTIVE: -1,
                INACTIVE: 0,
                CLOSED: 8,
            },
            },
        })
        ).toBe(false);
    });

    // CHECK THAT STATUS COUNTS MUST BE NUMBERS AND NOT STRINGS.
    it("rejects string status counts", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            apiProjects: {
            ...validResponse.apiProjects,
            statusCounts: {
                ACTIVE: "11",
                INACTIVE: 0,
                CLOSED: 0,
            },
            },
        })
        ).toBe(false);
    });

    // CHECK THAT PROJECT COMPLETION COUNTS CANNOT CONTAIN INVALID VALUES.
    it("rejects invalid project completion counts", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            ...validResponse.projects,
            items: [
                {
                id: "normal-1",
                code: "SR0189",
                name: "Normal Project",
                c: null,
                },
            ],
            },
        })
        ).toBe(false);
    });

    // CHECK THAT EVERY PROJECT HAS A VALID ID.
    it("rejects missing project IDs", () => {
        expect(
        isDashboardResponse({
            ...validResponse,
            projects: {
            ...validResponse.projects,
            items: [
                {
                code: "SR0189",
                name: "Normal Project",
                c: 1,
                },
            ],
            },
        })
        ).toBe(false);
    });

    // CHECK THAT INVALID TOP-LEVEL RESPONSE VALUES ARE REJECTED.
    it("rejects invalid top-level responses", () => {
        expect(isDashboardResponse(null)).toBe(false);
        expect(isDashboardResponse([])).toBe(false);
        expect(isDashboardResponse({})).toBe(false);
    });

});