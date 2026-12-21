-- CSEC classes that terminate at the pre-screener ("<country>:<code>", e.g. "IN:8")
ALTER TABLE "Project" ADD COLUMN IF NOT EXISTS "csecTerminate" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
