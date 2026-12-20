# Release decision

## v2.0.190 • Final isolated regression

**COMPLETED AND VERIFIED** • 159/159 tests, zero failures, cancellations or skips. The encrypted restore verified login, school, class, pupil and balance through the API after restoring 1,639 documents across 131 collections in 19.418 seconds through API verification. Additional suites passed for the menu walkthrough, large register, 5 website tests, 6 mobile session and web checks, and Android runs of 1/1, 5/5 and 2/2 including parent tests. Backend runs directly in Node. Existing bundle size, browser support database and toolchain deprecation warnings remain.

**IN PROGRESS** • Commercial readiness and remaining device coverage are separate from these local acceptance results.

## 20 December 2026 • v2.0.190 and mobile v1.0.59 build 60

**COMPLETED AND VERIFIED** • [Navigation](PORTAL_NAVIGATION_TEST_REPORT.md) covers 159 successful menu clicks across six accounts. The new staff choices API limits general staff and teachers to their own names and identifiers. Account responses now carry effective module grants. No new database migration or customer subscription edits. The production ERP, company console, landing and website builds passed. Android debug build installed. Native and web checks are separated in [mobile evidence](MOBILE_E2E_TEST_REPORT.md).

The isolated 1,250-pupil check included duplicate import timestamps and another school. Full pages took 132–167 ms, picker pages 83–89 ms, exact test searches 171–252 ms, the dashboard 142 ms and attendance stats 20 ms on one local run. Five malformed requests returned HTTP 400. These timings do not predict production capacity.

**IN PROGRESS** • The next vertical workflow is Android exam marks entry through publication, linked family results and an issued PDF report, including a second child and a different school. Also outstanding are native administration beyond daily operations, two-way communication, offline writes and token renewal. The mobile report details the boundaries. Older milestone scores below are historical.

**BLOCKED — EXTERNAL DEPENDENCY** • See [providers and signing](DEPENDENCY_RESOLUTION_REPORT.md) and [pricing policy and billing](PRICING_IMPLEMENTATION.md). No deployment, store publication or real payments.

## 20 December 2026 • Mobile v1.0.57 build 58 and school API v2.0.187

Verified locally in the exported Expo web application and isolated HTTP server. Teachers recorded attendance, published and withdrew homework, requested revision and graded the revised response. Students and parents saw the saved feedback. The parent changed between linked children, checked fees, timetable, attendance and assigned transport, then requested leave. The administrator approved leave, reviewed concessions and a verified admission, and checked a visitor in and out. The teacher's staff leave was rejected. Tests covered cross-school access, unrelated students, repeated decisions, overlapping leave, and attendance conflicts.

Full ERP suite passed 157/157. The backup drill restored 131 collections and 1,636 documents and validated login, school, class, student and fee balance in 18.116 seconds from restore start. Expo Doctor passed 21/21. Mobile lint, project-wide mobile JavaScript type checking, SDK dependency checks, three Expo exports, school web and company builds passed. The mobile session and browser suite passed 6/6. The new sparse leave reservation index is compatible with the recovery format. See MOBILE_APP_AUDIT.md for exact scope and commands.

Commercial release remains on hold. Next verify the same flows on signed Android and iOS builds, including QR, notifications, file handoff and provider sign-in. No device was attached. Three moderate mobile production dependency findings remain. External provider verification and production deployment stay pending.

## 20 December 2026 • School product website v2.0.186

Replaced the sample portal on both public builds and the signed-out ERP homepage with one school purchasing journey. The two locally served original illustrations, reduced-motion support, department selector, feature links and demo form are shared. Customer access is separate. Updated page metadata and removed the preview components.

Website, landing, ERP and company console builds passed. Chrome and the isolated API passed 5/5 public tests and 2/2 desktop and phone lifecycle tests. Verified layouts from 320 to 1440 pixels, links, enquiries and transfers through year close. No deployment or live providers. Mobile workflow repairs are next.

## 20 December 2026 • Family records and school sessions v2.0.185 / mobile v1.0.56 build 57

COMPLETED AND VERIFIED in the local API and Chrome harness. Document reads check school, linked child, student ownership and revocation. Mobile sign-in reaches the assigned admin dashboard without firing student requests. An empty campus shows zero counts and no attendance percentage. The core app and company console built. The isolated suite passed 157/157, website passed 5/5, mobile client and Expo web passed 6/6. No skipped or cancelled tests. The recovery drill restored 131 collections and 1,636 documents with login and balance checks in 23.194 seconds from restore start.

IN PROGRESS on devices. Expo produced Android, iOS and web bundles. The SDK dependency check, scoped JavaScript type check and lint on changed mobile files passed. Full mobile lint has 80 errors and 34 warnings in other files. Compatible dependency updates removed the critical and high findings from the mobile production audit. Three moderate findings remain in the Expo fingerprint dependency chain. Keep the commercial release on hold. See MOBILE_APP_AUDIT.md for commands, session migration, remaining device gates and the distinction between profile verification and token renewal.

Next fix existing mobile lint failures and verify native session revocation, child switching and saved file handoff on Android and iOS before signing. Preserve the academic operations queue beginning with teacher allocation and timetable conflicts.

## 20 December 2026 • Public website and CRM acceptance v2.0.184

COMPLETED AND VERIFIED locally. Both public builds now share 23 requested destinations and four guides with static HTML, social metadata, sitemap and error documents. School, company, website and landing builds passed. The isolated Chrome website check passed 5/5 including company publication, live quote, demo, contact, pricing filters, saved attribution and rate limiting. The full suite passed 153/153 with zero skips. The first backup drill rejected the new partial index. The unique sparse replacement preserves retry protection. A fresh backup and restore verified login, school, class, student and fee balance with 131 collections and 1,620 documents in 21.901 s from restore start through API checks. See SEO_AUDIT.md and PUBLIC_WEBSITE_AUDIT.md.

Hold live release. Confirm canonical host, routing, public plan selections, privacy and terms approval, CDN and real-device acceptance. No deployment. Next address mobile session persistence and family document access.

**Hold commercial launch.** Score = passed acceptance gates divided by the 18 criteria in section 17 of the directive, equally weighted. No partial credit. This is an evidence score, not a percentage of code written. At baseline 1/18 (5.6%) passed. **Current evidence covers 2/18 (11.1%)**. The earlier denominator combined user documentation with known limitations. The historical entries below use the corrected count.

- [x] Production web builds for ERP, console and both public sites
- [ ] Critical runtime errors excluded across supported clients
- [ ] Core school operations verified end to end
- [ ] Tenant boundaries verified across all sensitive resources
- [ ] Authentication and permissions verified across roles
- [ ] Server subscription restrictions verified
- [ ] Financial accuracy and transaction history reconciled
- [ ] Student, parent and teacher workflows verified
- [ ] Exams and attendance calculations verified
- [ ] Critical and high security issues closed
- [ ] Required unit, integration and end-to-end suites pass
- [ ] Performance measured against accepted targets
- [x] Encrypted application database backup successfully restored in isolation
- [ ] Production configuration validated and documented
- [ ] Monitoring and error reporting verified
- [ ] New school onboarding accepted
- [ ] User documentation available for all supported roles
- [ ] Known limitations and external dependencies documented across the supported product

## Deployment and recovery

Separate staging and production MongoDB credentials, upload buckets, SMTP, OAuth clients, AI and payment accounts. Set MONGODB_URI, JWT_SECRET, JWT_EXPIRE, NODE_ENV, FRONTEND_URL, PLATFORM_ADMIN_URL, LANDING_URL and allowed socket origins via a secret manager. Validate HTTPS, proxy trust, body limits, private files, domain ownership, logging redaction, health and readiness probes, alert delivery, worker uniqueness and retries. Before release preserve the previous build and restore-tested backup. Run migrations and canary smoke checks. Roll back traffic on errors, reconcile intervening writes before restoring data. No production deployment is authorized by a successful local build.

## Pilot onboarding

Verify school contact and campus, plan and trial dates, profile, year and terms, classes, sections and subjects, staff assignments, fee policies and role invitations. Map spreadsheet fields, verify encoding and dates, preview rejected rows, resolve duplicate identities and reconcile per-class counts and opening balances. Confirm student and guardian links in separate sessions. Obtain school sign-off before invitations and billing.

## Foundation checkpoint v2.0.149

80/80 local tests pass, including one owner web journey and selected tenant denials. Cross-role, payment, operational and recovery acceptance remains incomplete. Gate count unchanged at 1/18 (5.6%). See [test evidence](TESTING_STRATEGY.md#foundation-20149).

## School onboarding v2.0.150

The two tested browser journeys passed. Plan limits, self-service verification, domain setup, live provider acceptance and the other core journeys remain open. No new release gate met. Score 1/18 (5.6%).

## Academic calendar v2.0.151

85/85 local tests pass. No additional launch gate met. School-wide workflow and recovery coverage is still incomplete. Score 1/18 (5.6%).

## Classes and sections v2.0.152

85/85 tests passed on a disposable replica set. Section capacity races, the wider admissions lifecycle and cross-role acceptance remain open. No additional launch gate met. Score 1/18 (5.6%).

## Enrollment v2.0.153

86/86 passed locally, including both school enrollment paths. The wider school, finance and recovery gates are still open. Score 1/18 (5.6%).

## Recovery v2.0.154

The [isolated recovery drill](TESTING_STRATEGY.md#database-recovery-20154) verifies a database restore and a working API against it. The two evidenced criteria are a production web build and encrypted database recovery. Full disaster readiness requires off-site, file and operational recovery tests. Score 2/18 (11.1%). Continue to hold commercial launch.

## Student lifecycle v2.0.155

Local profile editing, withdrawal, reinstatement, login revocation and fee preservation passed. The dedicated transfer and alumni actions, all promotion paths and financial reconciliation remain open. Score 2/18 (11.1%).

## Company operations v2.0.156

89/89 tests and two web builds pass. Company onboarding, granular access, settlement and support coverage improved. Commercial launch stays on hold. Production gateways, retention, scalability, the complete role matrix and the other ecosystem phases still need verification. The prior 18-gate score remains 2/18.

## Tenant controls v2.0.157

Company profile, review and quota tests passed locally. This adds regression coverage without closing another product-wide gate. Separate branch support, external storage, production email, financial reconciliation, provider checks and device evidence remain open. [See evidence](TESTING_STRATEGY.md#company-portal-20157).

## Subscription decisions v2.0.158

[Local lifecycle checks](TESTING_STRATEGY.md#company-portal-20158) passed, including restoration and grace deadline behavior. No provider, device or deployment gate is closed by this result. [External inputs and remaining provider work](COMPANY_PROVIDER_CHECKLIST.md).

## Company gateway v2.0.159

Both production builds, isolated payment callbacks and database restoration passed. A live merchant, live provider delivery and native devices have no acceptance evidence. Hold commercial launch. [Staging checklist](COMPANY_PROVIDER_CHECKLIST.md#company-billing-in-staging) · [Test evidence](TESTING_STRATEGY.md#company-portal-20159).

## 19 December 2026 • Company reporting v2.0.160

Scheduled reports, run history, retries, dashboard calculations and filtered reports passed the local checks. Both web builds passed, 92/92 tests passed with zero skips, and the isolated restore recovered 106 collections. Commercial release stays on hold at 2/18 gates. Next address campus grouping and administrator handoff. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Campus management v2.0.161

Company administrators can group existing campuses, manage independent settings, invite and reassign school administrators and transfer primary access. Both clients built. 95/95 tests passed without skips and the restore recovered 109 collections. Next implement subscription promotions. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Promotional pricing v2.0.162

Single-invoice promotions, limits, cancellation and immutable invoice terms passed local verification. Both production builds passed. All 97 tests passed with zero skips. Restore verified 110 collections. Next implement subscription add-ons. Live Razorpay verification remains BLOCKED. Commercial acceptance stays at 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Subscription add-ons v2.0.163

Per-school module pricing, paid term access, company ledger and school permission checks passed locally. Both web builds and 99/99 tests passed without skips. Recovery verified 110 collections. Next implement file usage and quota enforcement. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • School storage quotas v2.0.164

Both builds and 101/101 tests passed with no skips. Restore verified 111 collections. School attachment accounting and quota rejection passed locally. Cloud upload completion, deletion, recovery and legacy inventory remain unverified. Next implement renewal preparation and reminders. Commercial acceptance stays at 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Renewal management v2.0.165

Both builds and 104/104 tests passed with no skips. Restore verified 112 collections. In-app reminders, school requests, automatic requests and manual settlement passed locally. Live Razorpay verification is BLOCKED. Next implement refund initiation, tracking and reconciliation. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Company refund controls v2.0.166

Local request, withdrawal, history, access and signed failure handling passed. Both web builds and 106/106 tests passed with no skips. Recovery verified 114 collections. Live merchant acceptance is BLOCKED and production refund submission is disabled. Next implement company expenses and a cash book with exports. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Company expenses and cash book v2.0.167

Expense drafts, posting, audit history, owner corrections, cash book and CSV passed locally. Both clients built and 109/109 tests passed without skips. Restore verified 115 collections. Merchant and bank verification remain open. Next implement opt-in tax settings and credit notes. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Invoice tax and credit register v2.0.168

Both production builds, 113/113 tests without skips and recovery of 117 collections passed. GST-inclusive invoice snapshots and credit-note records passed locally. External registration, filing, refund confirmation and bank settlement remain open. Next implement employee roles and invitation controls. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Team roles and invitations v2.0.169

Custom roles, multiple assignments, individual exceptions, audit, session revocation and link activation verified locally. Both builds and 125/125 tests passed without skips. Recovery verified 119 collections. Live invitation email is unverified. Next implement sales targets, incentives, analytics and documents. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Sales performance and documents v2.0.170

Both web builds, 129/129 tests without skips and recovery of 122 collections passed. Team and individual sales settings, conversion metrics, scoped PDF exchange and first-invoice commissions were verified locally. Real compensation approval, payouts and file scanner acceptance remain open. Next implement automatic support escalation, agent alerts and scanning. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Support escalation and file scanning v2.0.171

Company owners can set an escalation deadline, assignee and optional alert, run checks and review outcomes. The worker rechecks staff access. Production support and proposal files require a passing scan. Both web builds passed, 132/132 tests passed and recovery restored 124 collections. Live email and scanner verification remain blocked. Commercial acceptance stays at 2/18. Next, close unsigned WhatsApp callbacks and inaccurate dispatch counts. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Signed WhatsApp intake and school communication controls v2.0.172

School WhatsApp now verifies signatures and school identity, honors registered parent consent, and distinguishes queued, accepted and delivered states. Meeting bookings enforce school scope and concurrency. Recovery preserves TTL settings. Both production builds passed. WhatsApp provider testing remains blocked. Commercial acceptance stays at 2/18. Next, scope in-app announcements and scheduled publication. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Scoped in-app publication, scheduling and acknowledgement v2.0.173

Company owners can save templates, schedule, publish, withdraw and review in-app announcements. School administrators can manage local drafts. Read receipts and personal company preferences persist. Checked tenant boundaries, revoked author access, exam alerts and concurrent publishing. Both production builds passed. External campaigns remain open. Commercial acceptance stays at 2/18. Next, verify integration readiness without exposing credentials. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Company integration checks and provider history v2.0.174

The owner can inspect configuration, run and retry fixed connection checks, review history and identify recorded webhook activity. Both production builds passed with 144/144 tests and restored API verification. A separate real Cloudinary ping succeeded. The SMTP server returned 525 on verification. No message or payment was sent. Commercial acceptance stays at 2/18. Next, monitor workers and incidents. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Worker monitoring and incident resolution v2.0.175

System health shows five workers, queue counts, 24-hour errors and recent history. Owners can log, acknowledge and resolve incidents. Health readers have aggregate access only. Both production builds and 146/146 tests passed. Recovery restored 130 collections. External monitoring and paging remain open. Commercial acceptance stays at 2/18. Next, connect company settings to their actual workflows. [Execution record](COMMERCIAL_EXECUTION.md)

## 19 December 2026 • Company settings and registration enforcement v2.0.176

Company settings persist with validation, stale-write protection and audit history. The school web app displays the advisory, public signup checks the policy, and new plans pick up the default trial period. The payment status reflects actual server configuration. All four web production builds passed. Hold release at 2/18. First external priority is the dedicated company Razorpay sandbox lifecycle including provider-confirmed refund and reconciliation. Regression passed 147/147 with no skips. Restored 131 collections and verified the API. [Execution record](COMMERCIAL_EXECUTION.md)
