// FILE: src/app/api/router/start/route.ts
//
// Public. A supplier's router link opens /router?l=ENG-US&s=<key>&rid=<their id>
// and the page calls this to start a router session and get the questions.

export const runtime = "edge";
export const preferredRegion = "auto";

import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/prisma";
import { detectDevice, localeToCountry, randomKey } from "@/lib/api-module/router";
import { loadRouterQuestions, toPublicQuestions } from "@/lib/api-module/router-db";
import { isUsableExternalId } from "@/lib/identifiers";

export async function GET(req: Request) {
  try {
    const prisma = getPrisma();
    const url = new URL(req.url);
    const locale = (url.searchParams.get("l") || "").trim().toUpperCase();
    const key = (url.searchParams.get("s") || "").trim();
    const rid = (url.searchParams.get("rid") || url.searchParams.get("id") || url.searchParams.get("uid") || "").trim();
    const isTest = url.searchParams.get("test") === "1";

    const countryCode = localeToCountry(locale);
    if (!countryCode) {
      return NextResponse.json({ error: "This link is missing its country." }, { status: 400 });
    }
    if (!rid || !isUsableExternalId(rid)) {
      return NextResponse.json({ error: "This link is missing the respondent ID." }, { status: 400 });
    }

    const rs = await prisma.routerSupplier.findUnique({ where: { linkKey: key } });
    if (!rs || !rs.enabled) {
      return NextResponse.json({ error: "This survey link is not active." }, { status: 404 });
    }
    const supplier = await prisma.supplier.findUnique({
      where: { id: rs.supplierId },
      select: { code: true },
    });
    if (!supplier) {
      return NextResponse.json({ error: "This survey link is not active." }, { status: 404 });
    }

    const questions = toPublicQuestions(await loadRouterQuestions(prisma, locale));
    if (questions.length === 0) {
      return NextResponse.json(
        { error: "There are no surveys for this country right now." },
        { status: 404 }
      );
    }

    const userAgent = req.headers.get("user-agent") || "";
    const ip =
      req.headers.get("cf-connecting-ip") ||
      (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
      null;

    const session = await prisma.routerSession.create({
      data: {
        id: randomKey(16),
        routerSupplierId: rs.id,
        supplierCode: supplier.code,
        locale,
        countryCode,
        rid,
        isTest,
        device: detectDevice(userAgent),
        ip,
        userAgent: userAgent.slice(0, 500),
      },
      select: { id: true },
    });

    // the client never needs provider ids
    return NextResponse.json({
      sessionId: session.id,
      questions: questions.map(({ providerQuestionId, ...q }) => q),
    });
  } catch (err: any) {
    console.error("router start error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
