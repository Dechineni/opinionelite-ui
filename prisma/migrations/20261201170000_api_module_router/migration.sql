-- API module, phase 2/3: connections, settings, router, reconciliation status.
-- Additive only.

CREATE TABLE IF NOT EXISTS "ApiConnection" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'toluna',
  "everyMinutes" INTEGER NOT NULL DEFAULT 10,
  "autoLaunch" BOOLEAN NOT NULL DEFAULT true,
  "pauseMissing" BOOLEAN NOT NULL DEFAULT true,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "lastSyncAt" TIMESTAMP(3),
  "lastSyncStatus" TEXT,
  "lastSyncSummary" TEXT,
  "lastSyncError" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApiConnection_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ApiConnection_clientId_type_key" ON "ApiConnection"("clientId", "type");

CREATE TABLE IF NOT EXISTS "ApiSetting" (
  "key" TEXT NOT NULL,
  "valueJson" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ApiSetting_pkey" PRIMARY KEY ("key")
);

CREATE TABLE IF NOT EXISTS "RouterSupplier" (
  "id" TEXT NOT NULL,
  "supplierId" TEXT NOT NULL,
  "linkKey" TEXT NOT NULL,
  "payoutType" TEXT NOT NULL DEFAULT 'FIXED',
  "payoutValue" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "useVendorRedirects" BOOLEAN NOT NULL DEFAULT true,
  "completeUrl" TEXT,
  "terminateUrl" TEXT,
  "overQuotaUrl" TEXT,
  "qualityTermUrl" TEXT,
  "securityTermUrl" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RouterSupplier_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RouterSupplier_supplierId_key" ON "RouterSupplier"("supplierId");
CREATE UNIQUE INDEX IF NOT EXISTS "RouterSupplier_linkKey_key" ON "RouterSupplier"("linkKey");

CREATE TABLE IF NOT EXISTS "RouterQuestion" (
  "id" TEXT NOT NULL,
  "locale" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "slot" INTEGER NOT NULL,
  "slotKey" TEXT NOT NULL,
  "providerQuestionId" TEXT,
  "providerName" TEXT,
  "questionText" TEXT,
  "controlType" TEXT NOT NULL DEFAULT 'single',
  "optionsJson" TEXT,
  "shownTo" TEXT NOT NULL DEFAULT 'all',
  "available" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RouterQuestion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "RouterQuestion_locale_slot_key" ON "RouterQuestion"("locale", "slot");
CREATE INDEX IF NOT EXISTS "RouterQuestion_countryCode_idx" ON "RouterQuestion"("countryCode");

CREATE TABLE IF NOT EXISTS "RouterSession" (
  "id" TEXT NOT NULL,
  "routerSupplierId" TEXT NOT NULL,
  "supplierCode" TEXT NOT NULL,
  "locale" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "rid" TEXT NOT NULL,
  "isTest" BOOLEAN NOT NULL DEFAULT false,
  "answersJson" TEXT,
  "age" INTEGER,
  "genderAnswerId" TEXT,
  "employed" BOOLEAN,
  "device" TEXT,
  "ip" TEXT,
  "userAgent" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PRESCREEN',
  "matchLevel" TEXT,
  "projectId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "routedAt" TIMESTAMP(3),
  CONSTRAINT "RouterSession_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "RouterSession_supplierCode_createdAt_idx" ON "RouterSession"("supplierCode", "createdAt");
CREATE INDEX IF NOT EXISTS "RouterSession_projectId_routedAt_idx" ON "RouterSession"("projectId", "routedAt");
CREATE INDEX IF NOT EXISTS "RouterSession_locale_createdAt_idx" ON "RouterSession"("locale", "createdAt");
CREATE INDEX IF NOT EXISTS "RouterSession_rid_idx" ON "RouterSession"("rid");

ALTER TABLE "SupplierEntry"
  ADD COLUMN IF NOT EXISTS "reconStatus" TEXT,
  ADD COLUMN IF NOT EXISTS "reconciledAt" TIMESTAMP(3);
