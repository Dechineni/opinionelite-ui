-- API module, phase 1: automatic sync of client API surveys
-- Additive only: new nullable/defaulted columns and one new table.

ALTER TABLE "ApiSurveySelection"
  ADD COLUMN IF NOT EXISTS "autoCreated" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "isLive" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "isB2B" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "targetingRulesJson" TEXT,
  ADD COLUMN IF NOT EXISTS "mobileAllowed" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "tabletAllowed" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "desktopAllowed" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "lastSyncedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "ApiSurveySelection_isLive_idx" ON "ApiSurveySelection"("isLive");

CREATE TABLE IF NOT EXISTS "ApiSyncRun" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "trigger" TEXT NOT NULL DEFAULT 'manual',
  "status" TEXT NOT NULL DEFAULT 'RUNNING',
  "surveysSeen" INTEGER NOT NULL DEFAULT 0,
  "created" INTEGER NOT NULL DEFAULT 0,
  "updated" INTEGER NOT NULL DEFAULT 0,
  "closed" INTEGER NOT NULL DEFAULT 0,
  "error" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMP(3),
  CONSTRAINT "ApiSyncRun_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ApiSyncRun_clientId_countryCode_startedAt_idx"
  ON "ApiSyncRun"("clientId", "countryCode", "startedAt");
