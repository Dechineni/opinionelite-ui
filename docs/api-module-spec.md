# Opinion Elite – API module spec (copied from the PanelIQ sample manager)

Source: insights.panelliq.com → API (reviewed 1 Dec 2026).
Rule from the owner: copy the structure, settings, filters and tables.
**Do not add the Acuity KP integration** — that belongs to PanelIQ. Opinion Elite's client API is Toluna.

Page: **API** in the left menu (after User). Header: "API – Client API projects, router and reports".
A **Client** picker (All clients + API clients) sits top-right and filters every tab.

Tabs: Dashboard · API projects · Client connections · Rate card · Router & supplier links · Reconciliation · API reports

---

## 1. Dashboard

Tiles (today, client filter applies): Live API surveys · Countries live · Router entries today ·
Completes today · Terms today · Over quota today · Quality terms today · Revenue today.

**Live surveys by country** – Country (name + code) · Languages · Live surveys · B2B ·
Routable (CPI ≥ $0.50) · Completes still needed · Entrants · Completes · Terms · OQ ·
Quality terms · Avg CPI · Max CPI · "Router links" link.

**Router performance by supplier** – Supplier · Entries today · In progress · No matching survey ·
Sent to a survey · Age & gender fallback · Age-only fallback · Closest match · Completes · Terms ·
OQ · Quality · Conversion.

**Live API surveys** – ID (+ client survey ID, "not routed" tag when CPI < $0.50) · Survey ·
Client · Country-language · CPI · IR · LOI · Needed / done · Entrants · Terms · OQ ·
Quality terms · Devices · Targeting (pre-screener). Sorted by CPI, highest first.

## 2. API projects

Filters: search "Project name, our ID or client ID" · status (All, Bid, Booked, Live, Paused,
Closed, Invoiced) · country with counts ("All countries (314)", "Australia (16)" …) · Search.
Right side: "N API projects".

Columns: ☐ · ID · Project (client survey ID + "client ID …") · Client · Country (ENG-US style) ·
Status · CPI · IR · LOI · Needed / achieved · Entrants · Terms · OQ · Quality terms ·
Drop rate · Created · ⋯

Row menu: Open · Clone · Add country (new project in group)… · Add to group… · Set Live ·
Paused · Closed · Invoiced.

Opinion Elite status mapping: Live = ACTIVE, Paused = INACTIVE, plus CLOSED, INVOICED, BID.

## 3. Client connections

Text: for clients that publish a supply API, we act as the supplier; their live projects are
checked on a schedule and API projects are created, updated or paused. Their targeting
becomes the pre-screener, with no quotas.

Table: Connection (name, type · base URL) · Client · Supplier ID · Token (masked) · Every (min) ·
Auto-launch · Projects (live) · Last sync (+ result line "N surveys in feed · N created ·
N updated · N paused" or the error) · Test · Sync now · ⋯

Add/edit form: Client · Name · Type · API base URL · Supplier ID (from client) ·
Token (from client) · Check every (minutes, default 10) · Launch live projects automatically ·
Pause projects that disappear from their list · Connection on.

"Redirects to give the client": Complete · Terminate · Over quota · Quality terminate ·
Security terminate, each with Copy. Respondent ID accepted as rid, id or uid.

Opinion Elite: type = **Toluna** (uses the existing Toluna fields on the client).

## 4. Rate card

Header "Rate card (<name>) – loaded <date>" · Upload new rate card (Excel).
Settings: Currency · Valid until · B2B / niche premium % · Reject API projects priced below
the rate card · Save settings.
Price check: country · B2B tick · Get price.
Grids: CPI by region × IR band × LOI band. Regions: USA/CA, LATAM, EU5, UAE, Nordics + ROEU, APAC.
IR bands: 1-2, 2.1-4.9, 5-9.9, 10-14.9, 15-19.9, 20-29.9, 30-59.9, 60-79.9, 80-100 %.
LOI bands: 0-4, 5-9, 10-14, 15-20, 20-25, 25-30, 30-40, 41-44, 45-50 min.
Countries → region mapping (each country: price on request or one region) · Save mapping.

## 5. Router & supplier links

Router suppliers: + Add supplier. Text explains the routing order (below).
Table: Supplier · Payout ("US$0.00 per complete" / "% of client CPI") · Redirects
(Complete, Terminate, Over, Quality, Security chips) · Status (On/Off) · Edit · Switch off.

Add/edit supplier: Supplier (from vendor list) · Payout type (Fixed $ per complete |
% of client CPI) · Payout value · Redirects: "Vendor list redirects" or "Enter manually" ·
Complete · Terminate · Over quota · Quality terminate · Security terminate (optional, quality
link used if empty). Placeholder [identifier].

Country router links: Country / language picker (● live marks languages with live surveys) ·
Download all live-country links · one link per supplier with Copy and Test.
Link format: `/router?l=ENG-US&s=<supplier key>&rid=[identifier]` — `&test=1` tests without counting.

Router pre-screener (per country-language) · Rebuild from profiles.
Columns: # · Router question · Profile question used · Question text · Answers · Shown to.
The 13 questions: Age (number) · Gender · Region · State · Education · Income · Ethnicity ·
Employment status · Job title* · Industry* · Revenue* · Department* · Decision maker in
department* (*shown to employed only). "not available in this country" when no profile exists.

Respondent page: one question per screen, progress bar, Next →.

### Routing order (PanelIQ)
Never below $0.50 CPI. 1) full match; 2) only age & gender match; 3) only age matches;
4) closest match. Within each step, spread evenly: the qualifying survey with the fewest
respondents in the last 24 h goes first. In fallbacks the client's own screener judges the
rest. On finish the respondent goes back to the supplier with their own ID.

## 6. Reconciliation

"Reconcile API surveys": paste (one ID per line) or Upload file · count · Reconcile.
Each ID is matched to its survey and supplier. Surveys can still be live: only completes up to
the client's latest approved one are judged; newer completes stay pending. Client picker limits
the lookup. Clients can also send this through the API and it is applied automatically.

## 7. API reports

Report: Client invoicing · Vendor reconciliation · Vendor invoicing. Vendor filter.
Time: This month · Today · This week · This quarter · This year · Custom dates (From/To complete
date) · Run report. API surveys only, by complete date; client filter applies.
Download Excel (summary + detail).

- Client invoicing summary: Client · Projects · Billable completes · Approved · Rejected (quality)
  · Pending recon · Amount. Detail: Client · Project ID · Client project ID · Project · Country ·
  First complete · Last complete · CPI · Billable completes · Approved · Rejected · Pending · Amount.
- Vendor reconciliation summary: Vendor · Completes sent · Approved · Rejected · Pending ·
  Approval %. Detail: Complete date · Vendor · Vendor respondent ID · Our ID · Project ID ·
  Client project ID · Client · Country · Result.
- Vendor invoicing summary: Vendor · Billable completes · Countries · Amount · Avg CPI ·
  Completes with no rate. Detail: Vendor · Country · Project ID · Project · Billable completes ·
  Avg vendor CPI · Amount.
