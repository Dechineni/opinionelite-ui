// FILE: src/app/api/cint/return/route.ts
// Exit links of the Cint supplier point here: /api/cint/return?s=<status>&rid=<Cint RID>.
// The respondent goes back to Cint with their status on a hashed redirect
// (RIS: Complete 10, Terminate 20, Quality 30, Over quota 40; HMAC-SHA1 hash when a key is
// set). Server-to-server is used instead only when an S2S key is set and no hash key.
// The outcome reported is the one Opinion Elite recorded for this respondent; the
// link's status is only used when nothing is recorded, and never for a Complete.
export const runtime = "edge";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import {
  cintCallbackUrl,
  cintReturnUrl,
  risFor,
  loadCintConfig,
  logS2s,
  outcomeFromParam,
  outcomeToReport,
  s2sStatusFor,
  s2sTransition,
} from "@/lib/cint";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const rid = (url.searchParams.get("rid") || url.searchParams.get("RID") || "").trim();
  if (!rid || rid.includes("[")) {
    return NextResponse.json({ error: "Missing respondent ID" }, { status: 400 });
  }
  const back = cintCallbackUrl(rid);
  const prisma = getPrisma();

  try {
    const cfg = await loadCintConfig(prisma);
    let recorded: string | null = null;
    let found = false;
    if (cfg.supplierCode) {
      const rows: { finalOutcome: string | null }[] = await prisma.$queryRaw`
        SELECT "finalOutcome" FROM "SupplierEntry"
        WHERE "supplierCode" = ${cfg.supplierCode} AND "externalId" = ${rid}
        ORDER BY "firstEnteredAt" DESC NULLS LAST
        LIMIT 1`;
      found = rows.length > 0;
      recorded = rows[0]?.finalOutcome ?? null;
    }
    const outcome = outcomeToReport(recorded, outcomeFromParam(url.searchParams.get("s")));

    // hashed redirect (default)
    if (cfg.hashKey || !cfg.s2sApiKey) {
      const ris = risFor(outcome);
      const target = await cintReturnUrl(cfg, rid, ris);
      await logS2s(prisma, {
        rid,
        outcome,
        s2s: ris,
        httpStatus: null,
        ok: ris != null,
        note: ris == null ? (found ? "no final outcome recorded" : "respondent not found") : cfg.hashKey ? "hashed redirect" : "redirect (no hash key set)",
      });
      return NextResponse.redirect(target, 302);
    }

    // server-to-server
    const s2s = s2sStatusFor(outcome);
    if (s2s == null) {
      await logS2s(prisma, { rid, outcome, s2s: null, httpStatus: null, ok: false, note: found ? "no final outcome recorded" : "respondent not found" });
      return NextResponse.redirect(back, 302);
    }
    // Cint: wait for the 200 before sending the respondent back
    const r = await s2sTransition(cfg, rid, s2s);
    await logS2s(prisma, { rid, outcome, s2s, httpStatus: r.status, ok: r.ok, note: r.ok ? "S2S" : r.text });
  } catch (e: any) {
    console.error("[cint/return] failed:", e);
    await logS2s(prisma, { rid, outcome: null, s2s: null, httpStatus: null, ok: false, note: String(e?.message || e).slice(0, 200) }).catch(() => {});
  }
  return NextResponse.redirect(back, 302);
}
