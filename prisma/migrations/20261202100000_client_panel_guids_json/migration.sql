-- Extra Toluna countries: JSON map of country code -> panel GUID
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "panelGuidsJson" TEXT;
