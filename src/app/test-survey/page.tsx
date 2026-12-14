// FILE: src/app/test-survey/page.tsx
// A stand-in client survey for integration tests: https://opinion-elite.com/test-survey
// Use it as a test project's Survey Live URL. The respondent picks an outcome and is
// sent back exactly as a real client survey would send them (/Thanks/Index?auth=..&rid=..),
// so the supplier sees all five outcomes. Public; holds and stores nothing.
"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

const OUTCOMES = [
  { auth: 10, label: "Complete" },
  { auth: 20, label: "Terminate" },
  { auth: 40, label: "Over quota" },
  { auth: 30, label: "Quality terminate" },
  { auth: 70, label: "Survey closed" },
];

function TestSurvey() {
  const sp = useSearchParams();
  const rid = (sp.get("rid") || sp.get("pid") || "").trim();

  return (
    <main className="mx-auto max-w-md p-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-lg font-semibold text-slate-900">Test survey</h1>
        <p className="mt-1 text-sm text-slate-600">
          For integration testing only. Choose how this test respondent should finish.
        </p>
        {!rid ? (
          <p className="mt-4 text-sm text-red-600">This link has no respondent ID. Start from the project&apos;s entry link.</p>
        ) : (
          <div className="mt-5 grid gap-2">
            {OUTCOMES.map((o) => (
              <a
                key={o.auth}
                href={`/Thanks/Index?auth=${o.auth}&rid=${encodeURIComponent(rid)}`}
                className="rounded-lg border border-slate-300 px-4 py-2 text-center text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                {o.label}
              </a>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <TestSurvey />
    </Suspense>
  );
}
