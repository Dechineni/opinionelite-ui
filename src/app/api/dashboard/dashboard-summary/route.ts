// OE-PERF-04: Main Dashboard Performance Optimization

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser } from "@/lib/auth/request";

// FIELDS DISPALYED IN THE RECENT PROJECT TABLES.
type DashboardProject = {
  id: string;
  code: string;
  name: string;
  c: number;
};

// STATUS VALUES DISPALYED IN THE DASHBOARD CARDS.
type DashboardStatusCounts = {
  ACTIVE: number;
  INACTIVE: number;
  CLOSED: number;
};

// START WITH ZERO COUNTS FOR ALL DISPLAYED STATUSES.
const emptyStatusCounts = (): DashboardStatusCounts => ({
  ACTIVE: 0,
  INACTIVE: 0,
  CLOSED: 0,
});

export async function GET(req: Request) {
  try {
    // ALLOW ACCESS ONLY TO USERS WITH A VALID INTERNAL SESSION.
    const user = await authenticatedUser(req);

    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    const prisma = getPrisma();

    const [
      normalProjects,
      apiSelections,
      normalGrouped,
      apiGrouped,
    ] = await Promise.all([
      // FETCH THE FIVE MOST RECENTLY CREATED NORMAL PROJECTS.
      prisma.project.findMany({
        where: {
          apiSurveySelection: {
            is: null,
          },
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
        select: {
          id: true,
          code: true,
          name: true,
        },
      }),

      // FETCH THE FIVE MOST RECENTLY UPDATED API PROJECT SELECTIONS.
      prisma.apiSurveySelection.findMany({
        where: {
          projectId: {
            not: null,
          },
        },
        orderBy: {
          updatedAt: "desc",
        },
        take: 5,
        select: {
          project: {
            select: {
              id: true,
              code: true,
              name: true,
            },
          },
        },
      }),

      // COUNT NORMAL PROJECTS BY STATUS ACROSS THE FULL MATCHNING DATASET. 
      prisma.project.groupBy({
        by: ["status"],
        where: {
          apiSurveySelection: {
            is: null,
          },
        },
        _count: {
          _all: true,
        },
      }),

      // COUNT API-ASSOCIATED PROJECTS BY STATUS ACROSS THE FULL MATCHNING DATASET.   
      prisma.project.groupBy({
        by: ["status"],
        where: {
          apiSurveySelection: {
            isNot: null,
          },
        },
        _count: {
          status: true,
        },
      }),
    ]);

    // IGNORE API SELECTIONS THAT DO NOT HAVE A RELATED PROJECT.
    const apiProjects = apiSelections
      .filter(
        (
          selection
        ): selection is typeof selection & {
          project: NonNullable<typeof selection.project>;
        } => selection.project !== null
      )
      .map((selection) => selection.project);

    // COLLECT UNIQUE PROJECT IDS FROM BOTH RECENT PROJECT LISTS.
    const projectIds = Array.from(
      new Set([
        ...normalProjects.map((project) => project.id),
        ...apiProjects.map((project) => project.id),
      ])
    );

    const completedByProject = new Map<string, number>();

    // COUNT COMPLETED RESPONDENTS FOR THE DISPLAYED PROJECTS.
    // USE SUPPLIERENTRY AS THE SOURCE OF COMPLETED COUNTS.
    // INCLUDE ONLY RECORDS WITH FINALOUTCOME = COMPLETE
    // RUN ONE GROUPED QUERY FOR BOTH PROJECT SECTIONS. 
    if (projectIds.length > 0) {
      const completedGroups = await prisma.supplierEntry.groupBy({
        by: ["projectId"],
        where: {
          projectId: {
            in: projectIds,
          },
          finalOutcome: "COMPLETE",
        },
        _count: {
          _all: true,
        },
      });

      for (const group of completedGroups) {
        completedByProject.set(
          group.projectId,
          group._count._all
        );
      }
    }

    // PREPARE THE PROJECT DATA AND USE ZERO WHEN NO COMPLETIONS EXIST.
    const toDashboardProject = (
      project: {
        id: string;
        code: string;
        name: string;
      }
    ): DashboardProject => ({
      id: project.id,
      code: project.code,
      name: project.name,
      c: completedByProject.get(project.id) ?? 0,
    });

    const normalStatusCounts = emptyStatusCounts();
    const apiStatusCounts = emptyStatusCounts();

    // MAP NORMAL PROJECT COUNTS TO THE THREE DASHBOARD STATUS CARDS.
    for (const group of normalGrouped) {
      if (group.status in normalStatusCounts) {
        const status = group.status as keyof DashboardStatusCounts;

        normalStatusCounts[status] = group._count._all;
      }
    }

    // MAP API PROJECT COUNTS TO THE THREE DASHBOARD STATUS CARDS.
    for (const group of apiGrouped) {
      if (group.status in apiStatusCounts) {
        const status = group.status as keyof DashboardStatusCounts;

        apiStatusCounts[status] = group._count.status;
      }
    }

    // RETURN ONLY THE FIELDS REQUIRED BY THE DASHBOARD.
    return NextResponse.json(
      {
        projects: {
          items: normalProjects.map(toDashboardProject),
          statusCounts: normalStatusCounts,
        },
        apiProjects: {
          items: apiProjects.map(toDashboardProject),
          statusCounts: apiStatusCounts,
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
    } catch (error: unknown) {
        console.error(
        "[OE-PERF-04] Dashboard summary request failed",
        error
    );

    // RETURN A SERVER ERROR WITHOUT EXPOSING DATABASE DETAILS.
    return NextResponse.json(
      {
        error: "Failed to load dashboard summary",
      },
      {
        status: 500,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }
}