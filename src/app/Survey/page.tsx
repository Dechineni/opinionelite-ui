"use client";
export const runtime = "edge";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { pipedParams } from "@/lib/piping";

// This page depends on URL params, don't prerender.
export const dynamic = "force-dynamic";

function isPlaceholder(value: string): boolean {
  const normalized = value.trim().toLowerCase();

  return (
    !normalized ||
    normalized === "[identifier]" ||
    normalized === "{identifier}" ||
    normalized === "identifier"
  );
}

function SurveyLandingInner() {
  const sp = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const projectId = sp.get("projectId") || "";
    const supplierId = sp.get("supplierId") || "";
    const id = sp.get("id") || "";

    // CAPTURE FIXED RECONTACT PANELIST ID FROM SUPPLIER URL 
    const recid = sp.get("recid") || "";

    if (!projectId || isPlaceholder(id)) return;

    const buildParams = () =>{
      const params = new URLSearchParams({
        supplierId,
        id
      });

      if(recid.trim())
      {
        params.set("recid", recid.trim());
      };

      // profile answers passed on the entry link (p_<questionKey>=answer)
      for (const [k, v] of pipedParams(new URLSearchParams(sp.toString()))) params.append(k, v);

      return params.toString();
    };

    const toLive = () =>{
      window.location.href = `/api/projects/${encodeURIComponent(projectId)}/launch?${buildParams()}`
    };

    const toPrescreen = () =>{
      const params = new URLSearchParams({
        projectId,
        supplierId,
        id
      });

      if(recid.trim())
      {
        params.set("recid" , recid.trim());
      };

      for (const [k, v] of pipedParams(new URLSearchParams(sp.toString()))) params.append(k, v);

      router.replace(`/Prescreen?${params.toString()}`);
    };

    (async () => {
      try {
        // Track the respondent immediately when the Supplier URL is opened.
        // Failure here must not block Prescreen/Sentry/survey launch.
        try {
          await fetch(
            `/api/projects/${encodeURIComponent(projectId)}/entry`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                supplierId,
                externalId: id,
                recid : recid,
                country: sp.get("country") || "",
              }),
              cache: "no-store",
            }
          );
        } catch (error) {
          console.error("Failed to track supplier entry:", error);
        }

        // Existing Prescreen pending request continues below.
        // This endpoint accepts project *id or code* and now also returns preScreenEnabled.
        const res = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/prescreen/${encodeURIComponent(
            id
          )}/pending?supplierId=${encodeURIComponent(supplierId)}`,
          { cache: "no-store" }
        );

        if (!res.ok) {
          // Any failure -> live link
          toLive();
          return;
        }

        const json = await res.json();

        // project paused or closed (API vendors): straight back to the supplier
        if (json?.closed) {
          const back = new URLSearchParams({ status: "CLOSE", projectId, supplierId, id });
          if (recid.trim()) back.set("recid", recid.trim());
          window.location.href = `/Thanks/Return?${back.toString()}`;
          return;
        }

        const preScreenEnabled =
          typeof json?.preScreenEnabled === "boolean" ? json.preScreenEnabled : false;

        // If Prescreen is OFF, go straight to live regardless of stored questions
        if (!preScreenEnabled) {
          toLive();
          return;
        }

        const items = Array.isArray(json?.items) ? json.items : Array.isArray(json) ? json : [];
        if (items.length > 0) {
          toPrescreen();
        } else {
          toLive();
        }
      } catch {
        toLive();
      }
    })();
  }, [sp, router]);

  return null;
}

export default function SurveyLandingPage() {
  return (
    <Suspense fallback={null}>
      <SurveyLandingInner />
    </Suspense>
  );
}