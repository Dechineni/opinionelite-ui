// FILE: src/app/api/projects/[projectId]/survey-test/route.ts
// "Test Survey" button: open the project's client test link, signed when the
// client requires Secure URLs (hashing), so test clicks pass the client's check.
export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { authenticatedUser } from "@/lib/auth/request";
import { activeHashSecret, signUrl } from "@/lib/url-signing";

// GET /api/projects/:projectIdOrCode/survey-test
export async function GET(req: Request, ctx: { params: Promise<{ projectId: string }> }) {
  if (!(await authenticatedUser(req))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await ctx.params;
  const p = await getPrisma().project.findFirst({
    where: { OR: [{ id: projectId }, { code: projectId }] },
    select: { surveyTestUrl: true, client: { select: { urlHashEnabled: true, urlHashSecret: true } } },
  });
  const raw = (p?.surveyTestUrl || "").trim();
  if (!p || !raw) return NextResponse.json({ error: "No test link set for this project." }, { status: 404 });
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return NextResponse.json({ error: "The test link is not a valid URL." }, { status: 400 });
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return NextResponse.json({ error: "The test link must use http(s)." }, { status: 400 });
  }
  const secret = activeHashSecret(p.client);
  return NextResponse.redirect(secret ? await signUrl(target.toString(), secret) : target.toString(), 302);
}
