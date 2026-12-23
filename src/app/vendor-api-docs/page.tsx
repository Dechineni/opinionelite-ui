// FILE: src/app/vendor-api-docs/page.tsx
// Public Vendor API documentation for all suppliers: https://opinion-elite.com/vendor-api-docs
// No login needed (not in middleware's matcher). Contains no keys or vendor-specific terms.
export const runtime = "edge";

import React from "react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Opinion Elite Vendor API – Integration Guide",
  description: "How suppliers receive Opinion Elite projects, send respondents and get reconciliation results.",
};

const BASE = "https://opinion-elite.com/api/v1/vendor";

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-800">{children}</code>;
}

function Pre({ children }: { children: string }) {
  return (
    <pre className="my-3 overflow-x-auto rounded-lg bg-slate-900 p-4 text-[13px] leading-relaxed text-slate-100">
      <code>{children}</code>
    </pre>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="my-3 overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-slate-100 align-top">
              {r.map((c, j) => <td key={j} className="px-3 py-2 text-slate-700">{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t border-slate-200 pt-8">
      <h2 className="mb-3 text-xl font-semibold text-slate-900">{title}</h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </section>
  );
}

const NAV = [
  ["overview", "Overview"],
  ["account", "Your account"],
  ["auth", "Authentication"],
  ["endpoints", "Endpoints"],
  ["fields", "Project fields"],
  ["questions", "Questions and answers"],
  ["respondents", "Sending respondents"],
  ["redirects", "Redirect security"],
  ["sync", "Keeping in sync"],
  ["webhooks", "Webhooks"],
  ["security", "Entry security & eligibility"],
  ["postback", "S2S postback"],
  ["recon", "Reconciliation"],
  ["golive", "Go-live checklist"],
];

const PROJECT_EXAMPLE = `{
  "vendor": "Your company",
  "total": 1,
  "count": 1,
  "offset": 0,
  "nextOffset": null,
  "generatedAt": "2026-12-02T08:00:00.000Z",
  "projects": [
    {
      "projectId": "SR2934",
      "type": "REGULAR",
      "name": "Grocery shoppers study",
      "projectType": "Single",
      "status": "LIVE",
      "country": "US",
      "language": "en",
      "clientId": "CL-3F9A1C07B2",
      "ir": 40,
      "loi": 12,
      "cpi": 1.5,
      "currency": "USD",
      "nRequired": 180,
      "completes": 20,
      "entrants": 410,
      "devices": { "desktop": true, "mobile": true, "tablet": true },
      "surveyLink": "https://opinion-elite.com/Survey?projectId=SR2934&supplierId=S10xx&id=[identifier]",
      "targeting": [
        { "questionKey": "AGE", "question": "What is your age?", "answers": ["25-34", "35-44"],
          "answerCodes": ["25-34", "35-44"], "ranges": [{ "min": 25, "max": 34 }, { "min": 35, "max": 44 }] },
        { "questionKey": "GENDER", "question": "What is your gender?", "answers": ["Female"], "answerCodes": ["2"] }
      ],
      "quotas": [
        { "name": "Female", "conditions": [{ "questionKey": "GENDER", "question": "What is your gender?", "answers": ["Female"] }],
          "question": "GENDER", "target": 100, "completes": 12, "remaining": 88 }
      ],
      "updatedAt": "2026-12-02T07:41:10.000Z"
    }
  ]
}`;

const CHANGES_EXAMPLE = `{
  "since": "2026-12-02T07:00:00.000Z",
  "until": "2026-12-02T08:00:00.000Z",
  "count": 1,
  "changes": [ { "projectId": "SR2934", "status": "PAUSED", "...": "same fields as /projects" } ]
}`;

const LINKS_EXAMPLE = `{
  "links": [
    { "country": "US", "locale": "ENG-US", "liveSurveys": 1019,
      "link": "https://opinion-elite.com/router?l=ENG-US&s=xxxxxxxx&rid=[identifier]" }
  ]
}`;

const RECON_EXAMPLE = `{
  "since": "2026-12-01T00:00:00.000Z",
  "count": 2,
  "respondents": [
    { "respondentId": "ABC-000123", "projectId": "SR2934", "status": "APPROVED",
      "completedAt": "2026-11-28T10:02:00.000Z", "reconciledAt": "2026-12-01T09:00:00.000Z", "reason": null },
    { "respondentId": "ABC-000124", "projectId": "SR2934", "status": "REJECTED",
      "completedAt": "2026-11-28T10:15:00.000Z", "reconciledAt": "2026-12-01T09:00:00.000Z", "reason": null }
  ]
}`;

const ELIGIBILITY_EXAMPLE = `POST /eligibility
{ "projectId": "SR2934", "respondentId": "ABC-000125", "ip": "203.0.113.7", "country": "US",
  "answers": { "AGE": 34, "GENDER": "Female" } }

{ "projectId": "SR2934", "respondentId": "ABC-000125", "eligible": false,
  "reasons": [ { "code": "SECURITY_GROUP" } ] }`;

const POSTBACK_EXAMPLE = `Your template:
  https://yourpanel.example/pb?uid=[identifier]&status=[status]&reason=[reason]&pid=[project_id]&cpi=[cpi]
We call:
  https://yourpanel.example/pb?uid=ABC-000123&status=COMPLETE&reason=COMPLETE&pid=SR2934&cpi=1.50&hash=<HMAC-SHA256 hex>`;

const WEBHOOK_EXAMPLE = `{
  "event": "project.paused",
  "projectId": "SR2934",
  "occurredAt": "2026-12-02T09:15:00.000Z",
  "data": { }
}`;

const QUESTIONS_EXAMPLE = `{
  "pipe": "Add p_<questionKey>=<code or label> to the entry link; join several answers with |. Age is a number of years.",
  "library": [
    { "profile": "Work Profile", "questions": [
      { "questionKey": "STANDARD_INDUSTRY_HR", "question": "Which of the following best describes your role within human resources?",
        "type": "single", "answers": [ { "code": "Recruitment/Talent Acquisition", "label": "Recruitment/Talent Acquisition" } ] }
    ] }
  ],
  "router": {
    "ENG-US": [
      { "questionKey": "age", "question": "What is your age?", "type": "number", "askedTo": "everyone", "answers": [] },
      { "questionKey": "gender", "question": "Gender", "type": "single", "askedTo": "everyone",
        "answers": [ { "code": "2000246", "label": "Female" }, { "code": "2000247", "label": "Male" } ] }
    ]
  }
}`;

const HASH_EXAMPLE = `Redirect template you gave us:
  https://yourpanel.example/complete?rid=[identifier]

We send (one line):
  https://yourpanel.example/complete?rid=ABC-000123&project_id=SR2934&client_id=CL-3F9A1C07B2&cpi=1.50&hash=<64 hex>

The hash is HMAC-SHA256, key = your webhook secret, message = everything before "&hash=":
  https://yourpanel.example/complete?rid=ABC-000123&project_id=SR2934&client_id=CL-3F9A1C07B2&cpi=1.50`;

const HASH_VERIFY = `import crypto from "node:crypto";

// fullUrl: the URL exactly as the respondent arrived (scheme, host, path, query)
function isFromOpinionElite(fullUrl, secret) {
  const m = fullUrl.match(/^(.*)[?&]hash=([0-9a-f]{64})$/);
  if (!m) return false;
  const expected = crypto.createHmac("sha256", secret).update(m[1]).digest("hex");
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(m[2]));
}`;

const VERIFY_EXAMPLE = `import crypto from "node:crypto";

function isFromOpinionElite(rawBody, signatureHeader, secret) {
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  return signatureHeader.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
}`;

export default function VendorApiDocs() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 lg:flex lg:gap-10">
      <nav className="mb-8 lg:sticky lg:top-8 lg:mb-0 lg:h-fit lg:w-52 lg:shrink-0" aria-label="Contents">
        <div className="mb-3 text-sm font-semibold text-slate-900">Opinion Elite Vendor API</div>
        <ul className="space-y-1 text-sm">
          {NAV.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-slate-600 hover:text-indigo-700">{label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <main className="min-w-0 flex-1 space-y-8">
        <header>
          <h1 className="text-3xl font-bold text-slate-900">Vendor API – Integration Guide</h1>
          <p className="mt-2 text-slate-600">
            For sample suppliers working with Opinion Elite. Version 1 · Base URL <Code>{BASE}</Code>
          </p>
        </header>

        <Section id="overview" title="Overview">
          <p>
            The Vendor API gives you a live, machine-readable feed of every project you can send respondents to, with
            your payout per complete, targeting, quotas and the entry link. It is a read-only JSON API over HTTPS: you
            poll it (or receive webhooks) and send traffic through the links it returns.
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>
              <b>Regular projects</b> – individual studies we publish to API vendors, each with its own survey link,
              pre-screener targeting and open quotas.
            </li>
            <li>
              <b>Router projects</b> – an always-on pool of surveys in the US, UK, Canada, India and Brazil. You send
              respondents to one <b>router link per country</b>; the router asks a few short profiling questions and
              places each respondent in the best-matching survey. Client and survey names are masked.
            </li>
          </ul>
          <p>All responses are JSON (UTF-8). Times are ISO 8601 in UTC. Money is in USD unless a project says otherwise.</p>
        </Section>

        <Section id="account" title="Your account">
          <Table
            head={["Item", "Details"]}
            rows={[
              ["Supplier ID", <>Identifies your company in our links and reports (format <Code>S10xx</Code>). Already built into every link the API returns.</>],
              ["API key", <>Starts with <Code>oev_</Code>. Sent to you separately, once, by a secure channel.</>],
              ["Secret", <>Your webhook secret. It signs webhooks and the <Code>hash</Code> on every redirect back to you.</>],
              ["Payout", <>The <Code>cpi</Code> field on each project is your payout per approved complete, under your agreement with us.</>],
              ["Currency", "USD"],
            ]}
          />
          <p>
            <b>Which projects you see.</b> Our project managers switch projects on for API vendors as they launch them,
            so the feed fills during the working day; expect 200+ projects a day across countries, depending on
            availability. An empty feed means nothing is switched on for you at that moment. Router projects appear
            once your account is enabled for the router.
          </p>
          <p>
            Treat your API key like a password: keep it on your servers, never in a browser, app or survey link. We store
            only a fingerprint of it and cannot show it again. If it is lost or exposed, ask us for a new one and we
            switch the old one off straight away.
          </p>
        </Section>

        <Section id="auth" title="Authentication">
          <p>
            Send your key in the <Code>X-Api-Key</Code> header on every request. There is no login step and no token to
            refresh.
          </p>
          <Pre>{`curl -H "X-Api-Key: oev_your_key_here" \\\n  ${BASE}/projects`}</Pre>
          <Table
            head={["HTTP status", "Meaning", "What to do"]}
            rows={[
              ["200", "OK", "Read the JSON body"],
              ["400", <>A parameter is missing or invalid (for example <Code>since</Code>)</>, <>Fix the request; the <Code>error</Code> field says what is wrong</>],
              ["401", "Key missing, wrong or switched off", "Check the header name and key; contact us if it persists"],
              ["404", "Project not found for your account", "It was never published to you, or the ID is wrong"],
              ["500", "Error on our side", "Retry after a minute; contact us if it repeats"],
            ]}
          />
          <p>Every error body has the shape <Code>{`{"error": "message"}`}</Code>.</p>
        </Section>

        <Section id="endpoints" title="Endpoints">
          <Table
            head={["Method and path", "Returns"]}
            rows={[
              [<Code key="a">GET /projects</Code>, <>All projects live for you now (router projects included, with no cap). Add <Code>?type=regular</Code> or <Code>?type=router</Code> for one kind, and <Code>limit</Code> / <Code>offset</Code> to page through a long list: <Code>total</Code> and <Code>nextOffset</Code> say what is left</>],
              [<Code key="b">{"GET /projects/{projectId}"}</Code>, "One project, including when it is paused or closed"],
              [<Code key="c">{"GET /changes?since={ISO time}"}</Code>, "Projects published, updated, paused or closed since that time (up to 7 days back)"],
              [<Code key="d">GET /router-links</Code>, "One router link per country that has live surveys"],
              [<Code key="q">GET /questions</Code>, "The questions we target and set quotas on, with their keys and answer codes"],
              [<Code key="e">{"GET /reconciliation?since={ISO time}"}</Code>, "Your completes approved or rejected since that time (up to 35 days back)"],
              [<Code key="l">GET /languages</Code>, "Languages and countries with live projects for you, and the router locales with their live survey counts"],
              [<Code key="st">{"GET /projects/{projectId}/stats"}</Code>, "Live counts for one project: entrants, completes, terminates, over quota, quality terms, closed, conversion – for all suppliers and for your own traffic"],
              [<Code key="sg">GET /security-groups</Code>, "Live projects that exclude each other (see Entry security)"],
              [<Code key="bi">GET /blocked-ips</Code>, "System block list: hashed IPs refused on every project"],
              [<Code key="pbi">{"GET /projects/{projectId}/blocked-ips"}</Code>, "Hashed IPs this project will refuse (one entry per IP, security group)"],
              [<Code key="el">POST /eligibility</Code>, "Check a respondent before you send them: project open, country, your answers against targeting, already entered, IP and security group"],
              [<Code key="tr">GET /termination-reasons</Code>, "The status and reason codes used in postbacks and eligibility answers"],
            ]}
          />
          <h3 className="pt-2 font-semibold text-slate-900">GET /projects</h3>
          <Pre>{`curl -H "X-Api-Key: oev_your_key_here" \\\n  "${BASE}/projects?type=regular"`}</Pre>
          <Pre>{PROJECT_EXAMPLE}</Pre>
          <p>Values are an example; your feed carries real projects.</p>
          <h3 className="pt-2 font-semibold text-slate-900">{"GET /projects/{projectId}"}</h3>
          <p>Same object, wrapped as <Code>{`{"project": {…}}`}</Code>. Use it to re-check one project before sending more traffic.</p>
          <h3 className="pt-2 font-semibold text-slate-900">GET /changes</h3>
          <Pre>{`curl -H "X-Api-Key: oev_your_key_here" \\\n  "${BASE}/changes?since=2026-12-02T07:00:00Z"`}</Pre>
          <Pre>{CHANGES_EXAMPLE}</Pre>
          <p>Store <Code>until</Code> and pass it as the next <Code>since</Code>, so you never miss a change.</p>
          <h3 className="pt-2 font-semibold text-slate-900">GET /router-links</h3>
          <Pre>{LINKS_EXAMPLE}</Pre>
          <h3 className="pt-2 font-semibold text-slate-900">GET /reconciliation</h3>
          <Pre>{RECON_EXAMPLE}</Pre>
          <p><Code>respondentId</Code> is always your own ID – the value you put in place of <Code>[identifier]</Code>.</p>
        </Section>

        <Section id="fields" title="Project fields">
          <Table
            head={["Field", "Type", "Meaning"]}
            rows={[
              [<Code key="1">projectId</Code>, "string", <>Our project ID (for example <Code>SR2934</Code>). Use it in reports and when you contact us</>],
              [<Code key="2">type</Code>, "REGULAR | ROUTER", "Regular study, or a masked survey reached through the router"],
              [<Code key="3">name</Code>, "string", <>Project name. Router projects show <Code>Survey SRxxxx</Code> only</>],
              [<Code key="4">projectType</Code>, "string", "For information only; API projects are ad hoc"],
              [<Code key="5">status</Code>, "LIVE | PAUSED | CLOSED", <>Send traffic only while <Code>LIVE</Code></>],
              [<Code key="6">country</Code>, "string", <>ISO 3166 country code, for example <Code>US</Code>; the UK is <Code>GB</Code></>],
              [<Code key="6b">countries</Code>, "array", <>Every study country of a multi-country study, for example <Code>{`["US","GB","IN"]`}</Code>; the first is <Code>country</Code>. Send respondents from these countries only</>],
              [<Code key="7">language</Code>, "string", <>Language code, for example <Code>en</Code>, <Code>pt</Code></>],
              [<Code key="7b">clientId</Code>, "string", "A stable, masked ID of the buyer behind the project (no name). Use it to cap surveys per buyer and track quality per buyer"],
              [<Code key="8">ir</Code>, "number", "Expected incidence rate, %"],
              [<Code key="9">loi</Code>, "number", "Expected length of interview, minutes"],
              [<Code key="10">cpi</Code>, "number", <b key="b">Your payout per approved complete</b>],
              [<Code key="11">clientCpi</Code>, "number", "Present only if your agreement includes it: the client CPI shown to you. Router studies (type ROUTER) always show the full client CPI"],
              [<Code key="12">currency</Code>, "string", <>Currency of the CPI fields, usually <Code>USD</Code></>],
              [<Code key="13">nRequired</Code>, "number", "Completes the project still needs in total (not your own allocation); it falls as any supplier completes"],
              [<Code key="14">completes</Code>, "number", "Completes so far, all suppliers"],
              [<Code key="14b">entrants</Code>, "number", "Starts so far, all suppliers"],
              [<Code key="15">devices</Code>, "object", <><Code>desktop</Code>, <Code>mobile</Code>, <Code>tablet</Code>: true when that device is allowed</>],
              [<Code key="16">surveyLink</Code>, "string | null", <>Entry link with <Code>[identifier]</Code> to replace; <Code>null</Code> when not live</>],
              [<Code key="17">targeting</Code>, "array", <>Who qualifies. Each item: <Code>questionKey</Code>, <Code>question</Code>, <Code>answers</Code> (text) and, for regular projects, <Code>answerCodes</Code>. Age questions also carry <Code>ranges</Code>: <Code>{`{"min":25,"max":34}`}</Code>, with <Code>max: null</Code> for an open band such as 65+. A ZIP code question carries <Code>{`"answerType":"ZIPCODE"`}</Code>: <Code>answers</Code> are the qualifying ZIP / postal codes, and a respondent with any other ZIP is terminated. Send only respondents whose ZIP is in the list; pass it on the entry link as <Code>p_STANDARD_ZIPCODE=10001</Code> (ZIP+4 is accepted). A <Code>CSEC</Code> item lists the socio-economic classes that qualify; the class is worked out from the CSEC questions in our pre-screener, and other classes are terminated</>],
              [<Code key="18">quotas</Code>, "array", <>Open quotas only: a full quota is removed from the list. Each has <Code>name</Code>, <Code>conditions</Code> (one per question; more than one for a nested quota such as Female 25-34), <Code>target</Code>, <Code>completes</Code>, <Code>remaining</Code>. A respondent fits a quota by matching every condition of it</>],
              [<Code key="19">b2b</Code>, "boolean", "Router projects only: true when the survey targets working professionals"],
              [<Code key="20">securityGroup</Code>, "string | null", "Regular projects: masked ID of the project's security group (projects in a group exclude each other)"],
              [<Code key="21">uniqueIp</Code>, "boolean", "Regular projects: true when the project allows one entry per IP"],
              [<Code key="20">updatedAt</Code>, "string", "Last change to this project"],
            ]}
          />
          <p>Fields may be added over time; ignore any you do not use. Existing fields will not change meaning without notice.</p>
        </Section>

        <Section id="questions" title="Questions and answers">
          <p>
            Every question has a stable <Code>questionKey</Code>; match on it, not on the question text, which can be
            worded differently between targeting, quotas and the screener. <Code>GET /questions</Code> lists our
            question bank and the router&apos;s screening questions per country, with the answer codes and texts. The bank
            is in English; router questions are in each country&apos;s language as our client supplies them.
          </p>
          <Pre>{QUESTIONS_EXAMPLE}</Pre>
          <p>
            <b>Skip questions you already know.</b> Add the answers to the entry link as{" "}
            <Code>{"p_<questionKey>=<code or text>"}</Code> (any case; several answers joined with <Code>|</Code>; age as a
            number of years). Those questions are filled in and not asked. A value that matches no answer is ignored and the
            question is asked as usual. Example:{" "}
            <Code>{"…/router?l=ENG-US&s=xxxx&rid=ABC-1&p_age=34&p_gender=Female"}</Code>
          </p>
        </Section>

        <Section id="respondents" title="Sending respondents">
          <ol className="list-decimal space-y-1 pl-6">
            <li>You send the respondent to an entry link with your own respondent ID in place of <Code>[identifier]</Code>.</li>
            <li>We screen them: the project&apos;s pre-screener, or the router&apos;s profiling questions.</li>
            <li>Qualified respondents take the survey; anyone who does not qualify comes straight back to you as a terminate.</li>
            <li>We record the outcome and redirect the respondent to your matching URL, with your ID filled in.</li>
            <li>Later, the client approves or rejects each complete (see Reconciliation).</li>
          </ol>
          <p>
            <b>Entry links.</b> Use letters, digits, <Code>-</Code> and <Code>_</Code> in your respondent IDs so they stay
            safe in a URL, and keep the rest of the link exactly as returned.
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li><b>Regular project:</b> use the project&apos;s <Code>surveyLink</Code>. One entry per respondent per project; a repeat entry with the same ID is blocked. There is no rule across projects: the same respondent may take part in any number of different projects.</li>
            <li>
              <b>Router:</b> use the country link from <Code>/router-links</Code>. The respondent answers up to 13 short
              questions and is placed in the best-matching live survey. <b>The same respondent can use the router link
              again</b>: each time they are sent to a survey they have not tried yet.
            </li>
            <li>
              <b>Router studies with direct links</b> (if agreed for your account): each <Code>ROUTER</Code> study&apos;s{" "}
              <Code>surveyLink</Code> goes straight to that study. The survey needs the respondent&apos;s age and gender;
              add <Code>&amp;p_AGE=34&amp;p_GENDER=Female</Code> to the link so they are not asked again
              (gender: Male/Female or M/F).
            </li>
          </ul>
          <p><b>Redirects back to you.</b> We need these five URLs from you before go-live, each with <Code>[identifier]</Code> where your respondent ID goes:</p>
          <Table
            head={["Outcome", "When", "Example"]}
            rows={[
              ["Complete", "Qualified and finished the survey", <Code key="1">https://yourpanel.example/complete?rid=[identifier]</Code>],
              ["Terminate", "Screened out by our pre-screener, our fraud check or the client", <Code key="2">https://yourpanel.example/term?rid=[identifier]</Code>],
              ["Over quota", "Their quota or the survey was full", <Code key="3">https://yourpanel.example/oq?rid=[identifier]</Code>],
              ["Quality terminate", "The client removed them for quality", <Code key="4">https://yourpanel.example/qt?rid=[identifier]</Code>],
              ["Survey closed", "The project was paused or closed when they arrived", <Code key="5">https://yourpanel.example/closed?rid=[identifier]</Code>],
            ]}
          />
          <p>Every outcome sends the respondent back to you with your ID, including those who leave at our pre-screener.</p>
        </Section>

        <Section id="redirects" title="Redirect security">
          <p>
            Every redirect back to you carries, after your own parameters, <Code>project_id</Code> (our project ID, for
            router projects too), <Code>client_id</Code> (the same masked buyer ID as in the feed), on completes{" "}
            <Code>cpi</Code> (your payout for that complete), and last{" "}
            <Code>hash</Code>: the HMAC-SHA256, in lower-case hex, of the full URL before <Code>&amp;hash=</Code>, keyed
            with your secret. Reject a redirect whose hash does not match.
          </p>
          <Pre>{HASH_EXAMPLE}</Pre>
          <Pre>{HASH_VERIFY}</Pre>
          <p>
            Hash the URL exactly as it arrived, before decoding any parameter. If your template already has a{" "}
            <Code>hash</Code> parameter of its own, tell us: ours replaces it.
          </p>
        </Section>

        <Section id="sync" title="Keeping in sync">
          <p>
            Poll <Code>/changes</Code> every 5 minutes and stop traffic to any project whose status is not <Code>LIVE</Code>.
            That alone keeps you in step; webhooks are an optional faster signal.
          </p>
          <ol className="list-decimal space-y-1 pl-6">
            <li>On start-up, load <Code>GET /projects</Code> and store each project by <Code>projectId</Code>.</li>
            <li>Every 5 minutes, call <Code>{"GET /changes?since=<until from your last call>"}</Code> and apply each change.</li>
            <li><Code>PAUSED</Code>, <Code>CLOSED</Code> or a <Code>surveyLink</Code> of <Code>null</Code> means <b>stop sending now</b>. <Code>LIVE</Code> again means you may resume.</li>
            <li>Once a day, reload <Code>GET /projects</Code> in full to catch anything missed.</li>
          </ol>
          <p>Poll each endpoint about once a minute at most; calls a few seconds closer together are fine.</p>
        </Section>

        <Section id="webhooks" title="Webhooks (optional)">
          <p>
            Give us an HTTPS URL and we POST an event to it the moment something changes on a regular project or a
            reconciliation finishes. You also get a webhook secret to check each call came from us.
          </p>
          <Table
            head={["Event", "Sent when"]}
            rows={[
              [<Code key="1">project.published</Code>, "A regular project is made available to API vendors"],
              [<Code key="2">project.unpublished</Code>, "A regular project is taken off the API feed"],
              [<Code key="3">project.paused</Code>, "A regular project is paused"],
              [<Code key="4">project.resumed</Code>, "A paused regular project is live again"],
              [<Code key="5">project.closed</Code>, "A regular project is closed"],
              [<Code key="6">reconciliation.completed</Code>, "The client approved or rejected your completes"],
            ]}
          />
          <Pre>{WEBHOOK_EXAMPLE}</Pre>
          <p>
            For <Code>reconciliation.completed</Code>, <Code>data</Code> holds <Code>approved</Code> and <Code>rejected</Code> lists
            of <Code>{`{ "respondentId", "projectId" }`}</Code>.
          </p>
          <p>
            <b>Verify the signature.</b> Each call carries <Code>{"X-OE-Signature: sha256=<hex>"}</Code>, the HMAC-SHA256 of
            the raw request body with your webhook secret:
          </p>
          <Pre>{VERIFY_EXAMPLE}</Pre>
          <p>
            Reply with any 2xx status within 5 seconds. Each webhook is tried once and not retried, and router-project
            changes are not sent as webhooks – so keep polling <Code>/changes</Code> as your source of truth.
          </p>
        </Section>

        <Section id="security" title="Entry security, eligibility and reasons">
          <p>
            We check every new entry before the respondent reaches the client survey. A respondent who fails a check comes
            straight back to you on your <b>Terminate</b> URL, and the postback (if you use one) carries the reason.
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li><b>Blocked IP</b> (<Code>BLOCKED_IP</Code>): an IP with 2 or more quality terminations in 30 days is blocked on every project for 30 days. List: <Code>GET /blocked-ips</Code>.</li>
            <li><b>One entry per IP</b> (<Code>DUPLICATE_IP</Code>): on projects with <Code>uniqueIp: true</Code>, an IP that already entered is refused. List: <Code>{"GET /projects/{projectId}/blocked-ips"}</Code>.</li>
            <li><b>Security group</b> (<Code>SECURITY_GROUP</Code>): projects with the same <Code>securityGroup</Code> exclude each other – a respondent ID or IP that entered one is refused by the others. Groups: <Code>GET /security-groups</Code>.</li>
          </ul>
          <p>
            <b>IP hashes.</b> We never share IP addresses. Every IP in these lists is the SHA-256 hash, in lower-case hex, of the IP
            as text: IPv4 dotted (<Code>1.2.3.4</Code>), IPv6 in lower case as sent, and <Code>::ffff:1.2.3.4</Code> counts as{" "}
            <Code>1.2.3.4</Code>. Hash your respondent&apos;s IP the same way to compare. Example: <Code>1.2.3.4</Code> →{" "}
            <Code>6694f83c9f476da31f5df6bcc520034e7e57d421d247b9d34f49edbfc84a764c</Code>.
          </p>
          <h3 className="pt-2 font-semibold text-slate-900">POST /eligibility</h3>
          <Pre>{ELIGIBILITY_EXAMPLE}</Pre>
          <p>
            Send <Code>ip</Code> (we hash it and do not keep it) or your own <Code>ipHash</Code>, and any answers you know, keyed by{" "}
            <Code>questionKey</Code>. A <Code>true</Code> answer means nothing we can check up front stops this respondent; our
            pre-screener still decides at entry.
          </p>
          <h3 className="pt-2 font-semibold text-slate-900">Termination reasons</h3>
          <p>
            <Code>GET /termination-reasons</Code> lists every code with its status and meaning, for example{" "}
            <Code>CLIENT_TERMINATE</Code>, <Code>PRESCREEN_NOT_QUALIFIED</Code>, <Code>QUOTA_FULL</Code>, <Code>FRAUD_CHECK</Code>,{" "}
            <Code>COUNTRY_NOT_IN_STUDY</Code>, <Code>SECURITY_GROUP</Code>.
          </p>
        </Section>

        <Section id="postback" title="Server-to-server postback (optional)">
          <p>
            Give us a URL template and we call it from our server with a GET on <b>every outcome</b> of every respondent you send,
            in addition to the browser redirect. Placeholders: <Code>[identifier]</Code> (required), <Code>[status]</Code>,{" "}
            <Code>[reason]</Code>, <Code>[project_id]</Code>, <Code>[cpi]</Code> (payout, completes only), <Code>[client_id]</Code>.
          </p>
          <Pre>{POSTBACK_EXAMPLE}</Pre>
          <ul className="list-disc space-y-1 pl-6">
            <li><Code>[status]</Code> is one of <Code>COMPLETE</Code>, <Code>TERMINATE</Code>, <Code>OVER_QUOTA</Code>, <Code>QUALITY_TERM</Code>, <Code>SURVEY_CLOSE</Code>; <Code>[reason]</Code> is a code from <Code>GET /termination-reasons</Code>.</li>
            <li>Signed like our redirects: <Code>hash</Code> = HMAC-SHA256 (hex) of the whole URL before <Code>&amp;hash=</Code>, keyed with your secret.</li>
            <li>Reply with any 2xx or 3xx within 5 seconds. A network error or 5xx is retried once. A postback can occasionally repeat: treat it as idempotent by <Code>[identifier]</Code> + <Code>[project_id]</Code> + <Code>[status]</Code>.</li>
          </ul>
        </Section>

        <Section id="recon" title="Reconciliation and invoicing">
          <p>
            You are paid for completes the client <b>approves</b>; rejected completes are not paid. After the client
            reviews a project&apos;s data we mark each of your completes <Code>APPROVED</Code> or <Code>REJECTED</Code>, and
            you see the result through <Code>GET /reconciliation</Code> (and the webhook, if you use one).
          </p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Match results to your records by <Code>respondentId</Code> (your ID) and <Code>projectId</Code>.</li>
            <li>Invoice approved completes at the <Code>cpi</Code> shown for that project when the respondent completed.</li>
            <li><Code>since</Code> filters on <Code>reconciledAt</Code> and looks back up to 35 days; store the time of each pull.</li>
            <li>Rejections can arrive up to 7–9 days after a complete on regular projects, and up to 30 days on router projects.</li>
            <li>A rejected complete can later be approved if the client agrees to keep it. It is then listed again, with the new status and a new <Code>reconciledAt</Code>.</li>
            <li><Code>reason</Code> is reserved for a rejection reason code and is <Code>null</Code> for now.</li>
            <li>To dispute a rejection, send us the <Code>projectId</Code> and <Code>respondentId</Code> values; the dispute window follows your agreement with us.</li>
          </ul>
        </Section>

        <Section id="golive" title="Go-live checklist">
          <p className="font-semibold text-slate-900">What we need from you</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>The five redirect URLs (complete, terminate, over quota, quality terminate, survey closed)</li>
            <li>A technical contact name and email</li>
            <li>Your webhook URL, if you want webhooks</li>
            <li>Your S2S postback URL template, if you want postbacks</li>
            <li>The countries you plan to send to</li>
          </ul>
          <p className="font-semibold text-slate-900">What we send you</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Your supplier ID and API key (separately)</li>
            <li>Your webhook secret, if you use webhooks</li>
          </ul>
          <p className="font-semibold text-slate-900">Testing together</p>
          <ul className="list-disc space-y-1 pl-6">
            <li>Call <Code>GET /projects</Code> with your key and get a 200 response</li>
            <li>Open a router link with a test ID and check you land back on your redirect URL with the same ID</li>
            <li>Confirm your system stops traffic when <Code>/changes</Code> reports <Code>PAUSED</Code> or <Code>CLOSED</Code></li>
            <li>Agree a start date and daily volume per country</li>
          </ul>
          <p>Questions about this integration: contact your Opinion Elite account manager.</p>
        </Section>

        <footer className="border-t border-slate-200 pt-6 text-xs text-slate-500">© Opinion Elite · Vendor API v1</footer>
      </main>
    </div>
  );
}
