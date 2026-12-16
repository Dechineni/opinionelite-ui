-- Multi-country studies and unique client links per respondent
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "countryLinkMode" TEXT DEFAULT 'SHARED';
ALTER TABLE "SupplierEntry" ADD COLUMN IF NOT EXISTS "countryCode" TEXT;

CREATE TABLE IF NOT EXISTS "ProjectCountry" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "languageCode" TEXT,
  "surveyLiveUrl" TEXT,
  "surveyTestUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectCountry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProjectCountry_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectCountry_projectId_countryCode_key" ON "ProjectCountry"("projectId", "countryCode");

CREATE TABLE IF NOT EXISTS "ProjectSurveyLink" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "countryCode" TEXT,
  "url" TEXT NOT NULL,
  "claimedAt" TIMESTAMP(3),
  "claimedPid" TEXT,
  "supplierCode" TEXT,
  "externalId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectSurveyLink_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ProjectSurveyLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProjectSurveyLink_claimedPid_key" ON "ProjectSurveyLink"("claimedPid");
CREATE INDEX IF NOT EXISTS "ProjectSurveyLink_projectId_countryCode_claimedAt_idx" ON "ProjectSurveyLink"("projectId", "countryCode", "claimedAt");
