// ALLOWED STATUS VALUES FOR DASHBOARD PROJECTS.
export type ProjectStatus = "ACTIVE" | "INACTIVE" | "CLOSED";

// DEFINES THE BASIC DETAILS RETURNED FOR EACH PROJECT.
export type ApiProject = {
  c: number;
  id: string;
  code: string;
  name: string;
};

// DEFINES THE STRUCTURE OF THE DASHBOARD API RESPONSE.
export type DashboardResp = {
  projects: {
    items: ApiProject[];
    statusCounts: Record<ProjectStatus, number>;
  };
  apiProjects: {
    items: ApiProject[];
    statusCounts: Record<ProjectStatus, number>;
  };
};

// CHECK WHETHER THE GIVEN VALUE IS A VALID OBJECT.
const isRecord = (
  value: unknown
): value is Record<string, unknown> => {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
};

// CHECK WHETHER THE VALUE IS A VALID NON-NEGATIVE SAGE INTEGER.
const isCount = (value: unknown): value is number => {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
};

// CHECK WHETHER THE PROJECT CONTAINS ALL REQUIRED FIELDS WITH VALID VALUES.
const isProject = (value: unknown): value is ApiProject => {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === "string" &&
    typeof value.code === "string" &&
    typeof value.name === "string" &&
    isCount(value.c)
  );
};

// CHECK WHETHER ALL REQUIRED PROJECT STATUS COUNTS ARE VALID NUMBERS.
const isStatusCounts = (
  value: unknown
): value is Record<ProjectStatus, number> => {
  if (!isRecord(value)) return false;

  return (
    isCount(value.ACTIVE) &&
    isCount(value.INACTIVE) &&
    isCount(value.CLOSED)
  );
};

// CHECK WHETHER A PROJECT SECTION CONTAINS VALID ITEMS AND STATUS COUNTS.
const isProjectSection = (
  value: unknown
): value is DashboardResp["projects"] => {
  if (!isRecord(value)) return false;

  return (
    Array.isArray(value.items) &&
    value.items.every(isProject) &&
    isStatusCounts(value.statusCounts)
  );
};

// VALIDATE THE COMPLETE DASHBOARD RESPONSE BEFORE USING THE API DATA.
export const isDashboardResponse = (
  value: unknown
): value is DashboardResp => {
  if (!isRecord(value)) return false;

  return (
    isProjectSection(value.projects) &&
    isProjectSection(value.apiProjects)
  );
};