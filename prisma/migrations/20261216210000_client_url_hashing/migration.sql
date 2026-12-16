-- Secure URLs (hashing) per client, e.g. MarketVision
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "urlHashEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "urlHashSecret" TEXT;
