-- "Recontact-1": one client survey link per respondent ID
CREATE TABLE IF NOT EXISTS "RecontactLink" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "recid" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "firstUsedAt" TIMESTAMP(3),
  "lastPid" TEXT,
  "lastExternalId" TEXT,
  CONSTRAINT "RecontactLink_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "RecontactLink_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "RecontactLink_projectId_recid_key" ON "RecontactLink"("projectId", "recid");
