export const runtime = 'edge';

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getPrisma } from "@/lib/prisma";
import SurveyLinkPanel from "./SurveyLinkPanel";
import RecontactLinksPanel from "./RecontactLinksPanel";
import SupplierMappingPanel from "./SupplierMappingPanel";
import PrescreenPanel from "./PrescreenPanel";
import SupplierMappedSummary from "./SupplierMappedSummary";
import ProjectStatusControl from "./ProjectStatusControl";
import { isProjectStatus, STATUS_LABEL, STATUS_STYLE, type ProjectStatusValue } from "@/lib/project-status";
import VendorApiToggle from "./VendorApiToggle";
import ProjectReportPanel from "./ProjectReportPanel";
import QuotasPanel from "./QuotasPanel";
import ProjectActivityChart from "./ProjectActivityChart";
import StudyCountriesPanel from "./StudyCountriesPanel";
import CintPanel from "./CintPanel";
import CsecButton from "./CsecButton";
import { getProjectTabs } from "@/lib/project-tabs";

function fmt(n: number | null | undefined, d = 2) {
  if (n === null || n === undefined) return "—";
  return Number(n).toFixed(d);
}
function dateStr(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString();
}

const THANKS_HOST = "https://opinion-elite.com";
function buildThanksUrl(authCode: number) {
  return `${THANKS_HOST}/Thanks/Index?auth=${authCode}&rid=[pid]`;
}

export default async function ProjectDetail({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; tab?: string; from?: string }>;
}) {
  const prisma = getPrisma();
  const sp = await searchParams;
  const projectId = (sp.id ?? "").trim();
  const tab = (sp.tab ?? "detail").toLowerCase();
  const from = (sp.from ?? "projectlist").toLowerCase();

  if (!projectId) return redirect("/projects");

  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { client: true, group: true, apiSurveySelection: { select: { id: true } } },
  });
  if (!project) return notFound();

  const {
    code,
    name,
    category,
    loi,
    ir,
    startDate,
    endDate,
    currency,
    description,
    client,
    projectType,
    countryCode,
    languageCode,
    sampleSize,
    projectCpi,
    supplierCpi,
    preScreen,
    quotasEnabled,
    exclude,
    geoLocation,
    dynamicThanksUrl,
    uniqueIp,
    uniqueIpDepth,
    tSign,
    speeder,
    speederDepth,
    mobile,
    tablet,
    desktop,
    status,
  } = project;

  const tabs = getProjectTabs({
    preScreen,
    quotasEnabled,
  });

  const backHref =
    from === "apiprojectlist"
      ? "/projects/new/apiprojectlist"
      : "/projects/new/projectlist";

  const Tab = ({
    href,
    active,
    children,
  }: {
    href: string;
    active: boolean;
    children: React.ReactNode;
    color?: string;
  }) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition ${
        active ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
      }`}
      prefetch={false}
    >
      {children}
    </Link>
  );

  const qid = encodeURIComponent(projectId);
  const fromQs = encodeURIComponent(from);
  const preScreenstatus: "ACTIVE" | "CLOSED" =
    status === "CLOSED" ? "CLOSED" : "ACTIVE";
  const statusKey: ProjectStatusValue = isProjectStatus(status) ? status : "INACTIVE";

  return (
    <div className="space-y-4">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
          <Link
            href={backHref}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
          >
            ← Back
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                {code}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[statusKey].badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[statusKey].dot}`} />
                {STATUS_LABEL[statusKey]}
              </span>
            </div>
            <h1 className="mt-1 truncate text-xl font-semibold text-slate-900">{name}</h1>
            <div className="text-sm text-slate-500">
              {client?.name || "—"} · {countryCode} · {languageCode}
            </div>
          </div>
          {!project.apiSurveySelection ? (
            <Link
              href={`/projects/new/single?cloneFrom=${encodeURIComponent(project.id)}`}
              className="ml-auto rounded-lg border border-emerald-600 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              prefetch={false}
            >
              Clone project
            </Link>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav className="flex gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
            <Tab
              href={`/projects/projectdetail?id=${qid}&tab=detail&from=${fromQs}`}
              active={tab === "detail"}
            >
              Project Detail
            </Tab>
            <Tab
              href={`/projects/projectdetail?id=${qid}&tab=survey&from=${fromQs}`}
              active={tab === "survey"}
            >
              Survey Link
            </Tab>
            <Tab
              href={`/projects/projectdetail?id=${qid}&tab=supplier&from=${fromQs}`}
              active={tab === "supplier"}
            >
              Supplier Mapping
            </Tab>
            {tabs.showPreScreen && (
              <Tab
                href={`/projects/projectdetail?id=${qid}&tab=prescreen&from=${fromQs}`}
                active={tab === "prescreen"}
              >
                Prescreen
              </Tab>
            )}
            {tabs.showQuotas && (
              <Tab
                href={`/projects/projectdetail?id=${qid}&tab=quotas&from=${fromQs}`}
                active={tab === "quotas"}
              >
                Quotas
              </Tab>
            )}
            <Tab
              href={`/projects/projectdetail?id=${qid}&tab=report&from=${fromQs}`}
              active={tab === "report"}
            >
              Project Report
            </Tab>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
          {tab !== "prescreen" && (
            <VendorApiToggle
              projectId={projectId}
              initialEnabled={project.vendorApiEnabled}
              initialOverride={project.vendorCpiOverride == null ? null : Number(project.vendorCpiOverride)}
              isApiProject={!!project.apiSurveySelection}
            />
          )}
          {tab !== "prescreen" && (
            <ProjectStatusControl
              projectId={projectId}
              initialStatus={statusKey}
            />
          )}
          </div>
        </div>
      </div>

      {tab === "survey" ? (
        <>
          <SurveyLinkPanel projectId={projectId} />
          {projectType === "Recontact-1" ? <RecontactLinksPanel projectId={projectId} /> : null}
        </>
      ) : tab === "supplier" ? (
        <SupplierMappingPanel projectId={projectId} />
      ) : tab === "report" ? (
        <ProjectReportPanel projectId={projectId}
          project={{
            id: project.id,
            code: project.code,
            name: project.name,
          }}
        />
      ) : tab === "prescreen" ? (
        <PrescreenPanel projectId={projectId} initialStatus={preScreenstatus} />
      ) : tab === "quotas" ? (
        <QuotasPanel projectId={projectId} />
      ):
       (
        <div className="space-y-4">
          <SupplierMappedSummary projectId={projectId} />

          <ProjectActivityChart projectId={projectId} />

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Project details</h3>
              <Link
                href={`/projects/edit/single?id=${qid}`}
                className="rounded-lg border border-emerald-600 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50"
              >
                Edit
              </Link>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              <InfoGroup title="Project">
                <Field l="Project Code" r={code} mono />
                <Field l="Project Name" r={name} />
                <Field l="Project Type" r={projectType || "Adhocs"} />
                <Field l="Project Category" r={category} />
                <Field l="Country" r={countryCode} />
                <Field l="Language" r={languageCode} />
              </InfoGroup>
              <InfoGroup title="Client & commercials">
                <Field l="Client Code" r={client?.code || "—"} mono />
                <Field l="Client Name" r={client?.name || "—"} />
                <Field l="Project CPI" r={fmt(Number(projectCpi))} />
                <Field l="Supplier CPI" r={fmt(Number(supplierCpi))} />
                <Field l="Currency" r={currency} />
              </InfoGroup>
              <InfoGroup title="Fieldwork">
                <Field l="Sample Size" r={String(sampleSize)} />
                <Field l="LOI (Min)" r={String(loi)} />
                <Field l="IR (%)" r={fmt(ir)} />
                <Field l="Start Date" r={dateStr(startDate)} />
                <Field l="End Date" r={dateStr(endDate)} />
              </InfoGroup>
            </div>

            <div className="mt-5">
              <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">Description</div>
              <div className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-800">
                {description || "—"}
              </div>
            </div>
          </section>

          <StudyCountriesPanel projectId={projectId} />
          <CintPanel projectId={projectId} />

          <div className="grid gap-4 lg:grid-cols-3">
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
              <h3 className="mb-3 text-base font-semibold text-slate-900">Project filters</h3>
              <Toggles
                items={[
                  ["Prescreen", preScreen],
                  ["Sentry", project.sentryEnabled],
                  ["Quotas", quotasEnabled],
                  ["Geo Location", geoLocation],
                  ["Unique IP", uniqueIp ? `Yes${uniqueIpDepth ? `: ${uniqueIpDepth}` : ""}` : "No"],
                  ["Exclude", exclude],
                  ["Dynamic Thanks Url", dynamicThanksUrl],
                  ["TSign", tSign],
                  ["Speeder", speeder ? `Yes${speederDepth ? `: ${speederDepth}` : ""}` : "No"],
                ]}
              />
              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                <span className="text-xs text-slate-500">Client link:</span>
                <CsecButton projectId={projectId} />
              </div>
            </section>
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h3 className="mb-3 text-base font-semibold text-slate-900">Devices</h3>
              <Toggles items={[["Mobile Study", mobile], ["Tablet Study", tablet], ["Desktop Study", desktop]]} />
            </section>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h3 className="mb-3 text-base font-semibold text-slate-900">Redirect links</h3>
            <div className="divide-y divide-slate-100 text-sm">
              <RedirectRow label="Complete Status" href={buildThanksUrl(10)} />
              <RedirectRow label="Terminate Status" href={buildThanksUrl(20)} />
              <RedirectRow label="Over Quota Status" href={buildThanksUrl(40)} />
              <RedirectRow label="Quality Term Status" href={buildThanksUrl(30)} />
              <RedirectRow label="Survey Close Status" href={buildThanksUrl(70)} />
            </div>
          </section>
        </div>
        )}
    </div>
  );
}

function InfoGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50/60 p-4">
      <div className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{title}</div>
      <dl className="space-y-2">{children}</dl>
    </div>
  );
}

function Field({ l, r, mono }: { l: string; r: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-sm">
      <dt className="text-slate-500">{l}</dt>
      <dd className={`text-right font-medium text-slate-900 ${mono ? "font-mono" : ""}`}>{r}</dd>
    </div>
  );
}

function Toggles({ items }: { items: [string, any][] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map(([k, v]) => {
        const on = !!v && v !== "No";
        return (
          <span
            key={k}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${
              on ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-slate-200 bg-white text-slate-500"
            }`}
          >
            <span aria-hidden>{on ? "✓" : "–"}</span>
            {k}
            {typeof v === "string" && on && v.includes(":") ? <span className="text-emerald-700/80">({v.replace(/^Yes:?\s*/, "") || "Yes"})</span> : null}
            <span className="sr-only">{on ? "on" : "off"}</span>
          </span>
        );
      })}
    </div>
  );
}

function RedirectRow({ label, href }: { label: string; href: string }) {
  return (
    <div className="grid grid-cols-1 gap-1 py-2.5 sm:grid-cols-[180px_1fr] sm:items-center">
      <div className="text-slate-500">{label}</div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="truncate font-mono text-xs text-emerald-700 hover:underline"
        title={href}
      >
        {href}
      </a>
    </div>
  );
}
