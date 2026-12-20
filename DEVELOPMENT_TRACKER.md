# ArionSchool ERP Development Tracker

## v2.0.190 • Final isolated regression

**COMPLETED AND VERIFIED** • 159/159 tests, zero failures, cancellations or skips. The encrypted restore verified login, school, class, pupil and balance through the API after restoring 1,639 documents across 131 collections in 19.418 seconds through API verification. Additional suites passed for the menu walkthrough, large register, 5 website tests, 6 mobile session and web checks, and Android runs of 1/1, 5/5 and 2/2 including parent tests. Backend runs directly in Node. Existing bundle size, browser support database and toolchain deprecation warnings remain.

**IN PROGRESS** • Commercial readiness and remaining device coverage are separate from these local acceptance results.

## 20 December 2026 • v2.0.190 and mobile v1.0.59 build 60

**COMPLETED AND VERIFIED** • [Navigation](PORTAL_NAVIGATION_TEST_REPORT.md) covers 159 successful menu clicks across six accounts. The new staff choices API limits general staff and teachers to their own names and identifiers. Account responses now carry effective module grants. No new database migration or customer subscription edits. The production ERP, company console, landing and website builds passed. Android debug build installed. Native and web checks are separated in [mobile evidence](MOBILE_E2E_TEST_REPORT.md).

The isolated 1,250-pupil check included duplicate import timestamps and another school. Full pages took 132–167 ms, picker pages 83–89 ms, exact test searches 171–252 ms, the dashboard 142 ms and attendance stats 20 ms on one local run. Five malformed requests returned HTTP 400. These timings do not predict production capacity.

**IN PROGRESS** • The next vertical workflow is Android exam marks entry through publication, linked family results and an issued PDF report, including a second child and a different school. Also outstanding are native administration beyond daily operations, two-way communication, offline writes and token renewal. The mobile report details the boundaries. Older milestone scores below are historical.

**BLOCKED — EXTERNAL DEPENDENCY** • See [providers and signing](DEPENDENCY_RESOLUTION_REPORT.md) and [pricing policy and billing](PRICING_IMPLEMENTATION.md). No deployment, store publication or real payments.

## v2.0.189 • Marketing and roster checks

**COMPLETED AND VERIFIED** • Public site browser suite 5/5, launch quote to company inbox, 30 feature cards, school pilot article and demo form. [Website](WEBSITE_REDESIGN_TRACKER.md) · [Pricing](PRICING_IMPLEMENTATION.md) · [SEO](WEBSITE_SEO_REPORT.md). The isolated student list check passed for 1,250 pupils, scoped search, stable paging on equal timestamps and invalid queries. Full regression and device checks are recorded separately.

## v2.0.188 • Portal navigation

**COMPLETED AND VERIFIED** • Role-based navigation registry and route checks. Desktop and phone lifecycle passed with isolated MongoDB. See [audit](PORTAL_NAVIGATION_AUDIT.md) and [test coverage](PORTAL_NAVIGATION_TEST_REPORT.md). Native Android and website work remain in progress.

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

## 20 December 2026 • Public catalogue and CRM v2.0.183

Added explicit plan publication, limited public fields, bounded enquiry validation, retry deduplication and CRM campaign attribution. The owner inbox has literal search, status filters and pagination. School and company builds passed. The isolated public marketing and company API tests passed 4/4. Website browser acceptance follows in the next checkpoint.

## 20 December 2026 • School portal authentication v2.0.182

Login, registration, forgotten passwords, password resets and workspace access notices share a light, responsive school layout with an original campus illustration. Schools retain their logo, welcome copy, accent and attribution setting. Google Identity Services loads on the login route, sizes its button to the form and offers a retry when the SDK fails to load. Registration follows the public registration setting and supports students and parents. Students awaiting a school link can recheck their account without requesting an invalid dashboard ID.

The school and platform builds passed. The isolated serial regression suite passed 152/152 and verified recovery of 131 collections with 1,614 documents. Chrome covered student and parent registration, successful and rejected sign-in, password visibility, single-use resets, mobile sign-in, session reload and student linking. The final focused browser and auth API checks passed 2/2. Additional isolated checks followed an actual reset link through a local SMTP inbox and checked school branding at seven widths from 320 to 1440 pixels.

Google returned HTTP 403 for the local origin on the configured Web client. A live Google account sign-in and external mail delivery remain unverified. See [School portal sign-in](README.md#school-portal-sign-in).

## 20 December 2026 • Light school portal preview v2.0.181

The ERP homepage and both public sites now share the light preview in `shared/SchoolPreview.jsx` and `shared/SchoolPreview.css`. The ERP homepage uses the school name, logo and accent. The signed-in portal keeps its chosen theme. Open `/#preview` in the ERP or `/#live-previews` on the standalone sites.

Visitors can change fee selections, preview a matching receipt, explore the report card, switch exam halls, reveal the answer in a sample lesson and view a transfer certificate. The standalone sites also show attendance. These examples use local sample records. They cannot collect payments, issue records or change school data.

Chrome checks covered 320–1366 px layouts, all 16 fee combinations, five payment methods, keyboard navigation, direct links and the portal login link. The four print views each rendered as a single A4 page. All four web builds passed. The initial concurrent run hit the local socket connection limit in the tenant test. That test passed independently and all 151 tests passed with `node scripts/isolated-check.js --recovery --test-concurrency=1` and browser checks enabled. Recovery restored 131 collections and 1,607 documents. A final browser run after the direct-link fix passed 3/3, including the public preview and desktop and phone school workflows.

## 20 December 2026 • ArionSchool ERP by ArionexTech v2.0.180

Updated the public sites, school and company portals, mobile app v1.0.55 build 56, email and report defaults, app icons, documents and release names. The logo source is [the vector master](scripts/arionschool.svg). Run `node scripts/render-brand.js` with backend dependencies installed to regenerate bundled art. Known factory settings are mapped on read. Custom school logos, white labels, historical record IDs and the native application identifiers are retained. New app installers require actual release binaries.

All four web builds passed. The isolated regression suite passed 151/151 and restored 131 collections with 1,603 documents. The final focused checks passed 13/13 including an additional local Chrome check of default branding, app availability and school identity. Android prebuild and both Expo exports passed. Existing mobile lint and JavaScript type diagnostics were unchanged from the prior commit. Signed installers, production domains, support contacts, OAuth and external delivery remain unverified.

## 20 December 2026 • Small-screen web layout v2.0.179

- Simplified the home header and hero, kept the school identity and portal login together, and made the mobile menu, product previews, login and demo form accessible on narrow screens. A 320-pixel Chrome submission saved one demo lead and showed the submitted number.
- Updated sidebar, search, scrollable tab controls, phone notifications, filters, pagination and modal sizing. Moved the phone AI launcher to the sidebar. Student, applicant, exam, marks, leave and discipline rows now show labels on phones. Wide reports scroll locally. Fixed an undefined variable in school course listing without changing the API contract or database schema.
- Audited 70 school route entries at 320, 390, 768 and 1024 CSS pixels, including redirects. Five narrow layouts needed more work across calendar, discipline and leave views. The ten-route recheck passed with Hostel enabled, and the disabled school retained its 403. The initial school workflow caught the success toast blocking enrollment. After correction the 320-pixel touch check and the maintained 360-pixel and desktop school journeys passed against the isolated API and MongoDB.
- School and console production builds passed. The clean regression run passed 150/150 with zero skips or cancellations. The recovery drill restored 131 collections and 1,606 documents. Login, school, class, student and fee balance checks passed against the restored API.
- Next, check real-device keyboards, safe areas, Safari and increased system font sizes. External provider acceptance stays pending.

## 19 December 2026 • Published results and historical report cards v2.0.178

The school workflow now connects intake, enrollment, transfers and promotion to marks entry, approval, published results and printable report cards. The browser check reopens the source report after rollover and verifies the original placement. API checks cover teacher assignments, year, subject, tenant and family access, invalid marks, incomplete sheets, concurrent writes, locked results, exit access and fees. The school and console production builds passed. The clean regression run passed 149/149 with no skips or cancellations. The isolated backup restored 131 collections and 1570 documents. The restored API verified login, school, class, student and fee balance. [School workflow guide](SCHOOL_PROGRESSION.md) · [Test strategy](TESTING_STRATEGY.md). Next, verify teacher allocation, timetable conflicts and daily attendance as one workflow. External acceptance and commercial release remain on hold.

## 19 December 2026 • Admission through year close v2.0.177

School staff can track enquiries, start applications, confirm enrollment, preview and commit CSV registrations, inspect enrollment history and record exits. Promotion uses the selected year’s published marks, explicit decisions and atomic placement checks. Year close checks all classes and records the next current year. School and console builds passed. Targeted regression passed 7/7 including Chrome with no console or HTTP errors. Exam entry and publication still need to feed this workflow directly. Provider acceptance remains pending.

## 19 December 2026 • Company settings and registration enforcement v2.0.176

Company settings persist with validation, stale-write protection and audit history. The school web app displays the advisory, public signup checks the policy, and new plans pick up the default trial period. The payment status reflects actual server configuration. All four web production builds passed. Hold release at 2/18. First external priority is the dedicated company Razorpay sandbox lifecycle including provider-confirmed refund and reconciliation. Regression passed 147/147 with no skips. Restored 131 collections and verified the API. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Worker monitoring and incident resolution v2.0.175

System health shows five workers, queue counts, 24-hour errors and recent history. Owners can log, acknowledge and resolve incidents. Health readers have aggregate access only. Both production builds and 146/146 tests passed. Recovery restored 130 collections. External monitoring and paging remain open. Commercial acceptance stays at 2/18. Next, connect company settings to their actual workflows. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Company integration checks and provider history v2.0.174

The owner can inspect configuration, run and retry fixed connection checks, review history and identify recorded webhook activity. Both production builds passed with 144/144 tests and restored API verification. A separate real Cloudinary ping succeeded. The SMTP server returned 525 on verification. No message or payment was sent. Commercial acceptance stays at 2/18. Next, monitor workers and incidents. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Scoped in-app publication, scheduling and acknowledgement v2.0.173

Company owners can save templates, schedule, publish, withdraw and review in-app announcements. School administrators can manage local drafts. Read receipts and personal company preferences persist. Checked tenant boundaries, revoked author access, exam alerts and concurrent publishing. Both production builds passed. External campaigns remain open. Commercial acceptance stays at 2/18. Next, verify integration readiness without exposing credentials. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Signed WhatsApp intake and school communication controls v2.0.172

School WhatsApp now verifies signatures and school identity, honors registered parent consent, and distinguishes queued, accepted and delivered states. Meeting bookings enforce school scope and concurrency. Recovery preserves TTL settings. Both production builds passed. WhatsApp provider testing remains blocked. Commercial acceptance stays at 2/18. Next, scope in-app announcements and scheduled publication. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Support escalation and file scanning v2.0.171

Company owners can set an escalation deadline, assignee and optional alert, run checks and review outcomes. The worker rechecks staff access. Production support and proposal files require a passing scan. Both web builds passed, 132/132 tests passed and recovery restored 124 collections. Live email and scanner verification remain blocked. Commercial acceptance stays at 2/18. Next, close unsigned WhatsApp callbacks and inaccurate dispatch counts. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Sales performance and documents v2.0.170

Both web builds, 129/129 tests without skips and recovery of 122 collections passed. Team and individual sales settings, conversion metrics, scoped PDF exchange and first-invoice commissions were verified locally. Real compensation approval, payouts and file scanner acceptance remain open. Next implement automatic support escalation, agent alerts and scanning. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Team roles and invitations v2.0.169

Custom roles, multiple assignments, individual exceptions, audit, session revocation and link activation verified locally. Both builds and 125/125 tests passed without skips. Recovery verified 119 collections. Live invitation email is unverified. Next implement sales targets, incentives, analytics and documents. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Invoice tax and credit register v2.0.168

Both production builds, 113/113 tests without skips and recovery of 117 collections passed. GST-inclusive invoice snapshots and credit-note records passed locally. External registration, filing, refund confirmation and bank settlement remain open. Next implement employee roles and invitation controls. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Company expenses and cash book v2.0.167

Expense drafts, posting, audit history, owner corrections, cash book and CSV passed locally. Both clients built and 109/109 tests passed without skips. Restore verified 115 collections. Merchant and bank verification remain open. Next implement opt-in tax settings and credit notes. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Company refund controls v2.0.166

Local request, withdrawal, history, access and signed failure handling passed. Both web builds and 106/106 tests passed with no skips. Recovery verified 114 collections. Live merchant acceptance is BLOCKED and production refund submission is disabled. Next implement company expenses and a cash book with exports. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Renewal management v2.0.165

Both builds and 104/104 tests passed with no skips. Restore verified 112 collections. In-app reminders, school requests, automatic requests and manual settlement passed locally. Live Razorpay verification is BLOCKED. Next implement refund initiation, tracking and reconciliation. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • School storage quotas v2.0.164

Both builds and 101/101 tests passed with no skips. Restore verified 111 collections. School attachment accounting and quota rejection passed locally. Cloud upload completion, deletion, recovery and legacy inventory remain unverified. Next implement renewal preparation and reminders. Commercial acceptance stays at 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Subscription add-ons v2.0.163

Per-school module pricing, paid term access, company ledger and school permission checks passed locally. Both web builds and 99/99 tests passed without skips. Recovery verified 110 collections. Next implement file usage and quota enforcement. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Promotional pricing v2.0.162

Single-invoice promotions, limits, cancellation and immutable invoice terms passed local verification. Both production builds passed. All 97 tests passed with zero skips. Restore verified 110 collections. Next implement subscription add-ons. Live Razorpay verification remains BLOCKED. Commercial acceptance stays at 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Campus management v2.0.161

Company administrators can group existing campuses, manage independent settings, invite and reassign school administrators and transfer primary access. Both clients built. 95/95 tests passed without skips and the restore recovered 109 collections. Next implement subscription promotions. Commercial acceptance remains 2/18. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Company reporting v2.0.160

Scheduled reports, run history, retries, dashboard calculations and filtered reports passed the local checks. Both web builds passed, 92/92 tests passed with zero skips, and the isolated restore recovered 106 collections. Commercial release stays on hold at 2/18 gates. Next address campus grouping and administrator handoff. [Execution record](COMMERCIAL_EXECUTION.md) · [Company tracker](COMPANY_PORTAL_TRACKER.md)

## 19 December 2026 • Company settlement v2.0.159

Company subscriptions now have a separate order ledger, a school help desk checkout, signed capture and failure processing, reconciliation, and server-side invoice posting. Owner, finance, service and school access stay separate. 89/89 local tests and both production builds passed. [Test report](TESTING_STRATEGY.md#company-portal-20159) · [Company tracker](COMPANY_PORTAL_TRACKER.md) · [Staging inputs](COMPANY_PROVIDER_CHECKLIST.md#company-billing-in-staging).

The company phase remains open. Next run the dedicated merchant sandbox failure and retry journey, compare the invoice and term against the provider, and test reconciliation with a missed callback. Implement review resolution with auditable refunds and credit notes after finance approves the adjustment rules. Mobile work and release remain gated.

## 19 December 2026 • Subscription lifecycle v2.0.158

Company-first execution continues. Immediate cancellation, restoration without new paid time, configurable grace, effective status and actor history are integrated with access and reporting. Both production web builds passed. The 89/89 test suite included both Chrome clients and the recovery drill then restored 101 collections. [Evidence](TESTING_STRATEGY.md#company-portal-20158) · [Current scope](COMPANY_PORTAL_TRACKER.md) · [External inputs](COMPANY_PROVIDER_CHECKLIST.md).

Next connect failed payment attempts and retries to a dedicated company settlement ledger and reconciliation workflow. Keep the school release, Android and iOS phases gated.

## 19 December 2026 • School profiles and plan controls v2.0.157

[Company tracker](COMPANY_PORTAL_TRACKER.md) · [Operator guide](COMPANY_ADMIN_GUIDE.md) · [Test evidence](TESTING_STRATEGY.md#company-portal-20157)

The owner console opens a ten-section tenant profile directly from the directory. A review is bound to the checked identity. Plan settings restrict school modules, and active staff admission and reactivation enforce capacity transactionally. The old assignment route no longer creates synthetic invoices. Verified the two web clients and real local API against disposable MongoDB, then restored 100 collections. Company release remains open. Continue with auditable subscription cancellations, grace and retry workflows.

## 19 December 2026 • Company operations v2.0.156

New order follows [the company portal tracker](COMPANY_PORTAL_TRACKER.md). Prior school tasks remain queued. Company dashboard, report exports, employee permissions and invitations, assigned sales activity, support with school replies, health and manual payment controls have local evidence. Both web builds passed. 89/89 tests and database recovery passed. [Operator guide](COMPANY_ADMIN_GUIDE.md) and [verification](TESTING_STRATEGY.md#company-portal-20156). Next implement tenant profiles, verification and plan enforcement. Keep the larger company phase open.

## 19 December 2026 • Student editing and withdrawal v2.0.155

87/87 tests passed, zero skipped. A school owner edited a profile, changed section and roll number, reloaded the saved data, withdrew the student and reinstated the login. The APIs rejected competing over-capacity moves, profile-based payment changes and unauthorized edits. The isolated restore rechecked login, student and fees with 95 collections and 264 records. See [tests](TESTING_STRATEGY.md#student-profiles-20155), [API changes](API_AUDIT.md#v20155-student-profiles) and [launch blockers](KNOWN_ISSUES.md).

**Next P0** • start with recordStudentTransfer and convertToAlumni in backend/controllers/studentController.js. Coordinate them with backend/services/studentProfile.js and schoolEnrollment.js. Verify transfer history, account revocation, current enrollment, certificate eligibility and financial retention under concurrent requests. Then connect the remaining enquiry, import and promotion paths, reconcile class charges and verify attendance corrections. Reuse the isolated runner and existing baseline.

## 19 December 2026 • Encrypted database recovery v2.0.154

87/87 tests passed with zero skips. Both Chrome journeys recorded zero errors. The worker scheduled a second encrypted snapshot. A separate full-suite restore verified 95 collections, 240 records and a fresh API login with the correct student, class and fee balance in 11.155 seconds. See [tests](TESTING_STRATEGY.md#database-recovery-20154), [recovery procedure](DATABASE_RECOVERY.md) and [release gates](RELEASE_READINESS.md). Commercial launch remains on hold. Two of 18 criteria have evidence.

Next P0 work starts in backend/controllers/studentController.js at updateStudent and backend/services/schoolEnrollment.js. Keep section moves, active limits, linked logins, school membership and StudentEnrollment history consistent in one transaction. Verify competing moves, rollback and school boundaries through the API and browser. Then cover withdrawal, transfers, imports, promotion and fee reconciliation. Retain the existing baseline.

## 19 December 2026 • Student enrollment v2.0.153

86/86 tests passed locally. Chrome verified both direct admission and application conversion, persistence and access to the new profile. The API and database tests verified concurrent final-seat placement, rollback, guardian and student fee access and denial of unauthorized requests. See [test evidence](TESTING_STRATEGY.md#school-enrollment-20153) and [open P0 work](KNOWN_ISSUES.md). Next verify an encrypted database restore and then apply the enrollment guarantees to other placement and financial workflows.

## 19 December 2026 • Classes and sections v2.0.152

85/85 local tests passed. Browser coverage includes year switching, class and section CRUD, reload, search, filtering and pagination. The API rejects full and foreign placements in the tested student routes. Enrollment concurrency and admission conversion remain open. Start with [known issues](KNOWN_ISSUES.md) and [the latest test record](TESTING_STRATEGY.md#classes-and-sections-20152), then the enrollment transaction. Do not repeat the baseline audit.

## 19 December 2026 • Academic years v2.0.151

85/85 tests passed including owner CRUD in Chrome, tenant boundaries, history protection and concurrent changes. School setup requires an existing campus. See [the verification log](TESTING_STRATEGY.md#academic-years-20151). Next verify classes and sections through enrollment.

## 19 December 2026 • School provisioning v2.0.150

84/84 local tests passed. Platform console lead conversion through principal login, directory edits, deactivation and restoration have live browser, API and database evidence. See [test results](TESTING_STRATEGY.md#school-onboarding-20150). The next P0 task is keeping academic sessions consistent. Full SaaS billing and onboarding acceptance remain open.

## 19 December 2026 • Access and session verification

See [the verification log](TESTING_STRATEGY.md#foundation-20149) and [release register](MASTER_FEATURE_CHECKLIST.md). Owner access, session revocation and school-scoped notifications now have isolated integration coverage. Full tenant assurance, billing, setup, academic and financial checks remain open. Earlier claims below do not establish production acceptance.


This tracker records repository evidence, not planned functionality. A module is **VERIFIED COMPLETE** only after its real UI → API → database workflow and authorization paths have been exercised.

| Priority | Module | Database | Backend | Frontend | Validation | Permissions | Integration | Tests | Production verification | Status |
|---|---|---|---|---|---|---|---|---|---|---|
| P1 | Application stability | Existing | Existing | Existing | Partial | Existing | Partial | Backend suite and frontend build pass at v2.0.131; Sidebar runtime import fixed | Auth registration browser smoke passed; production chunk-size warning remains | IMPLEMENTED |
| P1 | Authentication/session lifecycle | Added tokenVersion field (default 0; no backfill required) | Case-normalized email login; token-version validation; logout revokes sessions; password reset revokes stale sessions; public registration restricted to student/parent; validation and duplicate-key responses | AuthContext sends logout revocation; insecure public Super Admin registration page removed and legacy route redirects to login | Required name/email/password; public roles allowlisted; duplicate emails checked case-insensitively | Public registration cannot assign staff/platform roles; authenticated logout/me; inactive accounts and stale tokens rejected | Registration, login, /me, logout, password reset integrated | Live HTTP+Mongo checks: student registration, super_admin escalation rejected, case-insensitive duplicate rejected, wrong credentials, uppercase login, deactivated account, /me, logout revocation, invalid/expired reset, password reset revocation/current token; fixture and activity cleanup asserted | Local dev API+Mongo passed; browser navigation, Google OAuth, forgot-password email delivery, rate-limit behavior not exercised | TESTING |
| P1 | Student profile/dashboard authorization | Existing Student ownership references | Student access middleware on profile/dashboard routes | Existing student profile APIs | Ownership/tenant policy checks | Same-school staff, student self, linked parent | Authenticated reads through app API | Live HTTP+Mongo: 14/14 auth cases; fixtures cleaned; standard suite 66 pass, 2 opt-in integrations skipped | Development tenant fixtures verified removed after run | VERIFIED COMPLETE |
| P1 | Startup testimonial seeding | Existing Testimonial model | Removed invalid automatic sample seeding; corrected manual seeder enum | No affected user workflow | Seeder sample schema validation | Startup no longer inserts hardcoded sample reviews | Seeder validation test added | Manual seed schema validation passes; standard suite 66 pass, 2 opt-in HTTP integrations skipped by default | Restarted API; Mongo connected; seed exception absent. Existing WebsiteSettings _id-index warning remains | VERIFIED COMPLETE |
| P1 | School onboarding | Existing | Existing partial flows | Existing partial flows | Audit required | Audit required | Academic/session setup partial | No dedicated workflow test | Not verified | AUDIT REQUIRED |
| P2 | Students/admissions/enrollment | Existing | Existing partial flows | Existing partial flows | Partial | Tenant hardening ongoing | Academic structures/enrollment | Model and lifecycle unit tests exist; no complete admission workflow run | Not verified | IN PROGRESS |
| P2 | Academic year/classes/sections/promotion | Existing | Existing | Existing | Partial | Audit required | Enrollment/promotion | Related model tests pass; full rollover unverified | Not verified | IN PROGRESS |
| P1 | Attendance tenant isolation and write permissions | Existing Attendance.franchise ownership; no schema migration | Tenant guards cover list/stats, single/bulk marks, update/delete, daily roster, QR punches, and RFID; daily aggregates cast student IDs to ObjectIds; update fields are allowlisted; RFID is role-restricted | Browser-verified daily roster save/reload/edit; management page has tenant-safe delete confirmation and reads the backend attendance percentage | Invalid IDs, duplicate roster entries, invalid statuses, and empty bulk submissions are rejected | Tenant ownership checked on reads/writes; student attendance uses shared ownership policy | Attendance updates synchronize student totals and management statistics | Live HTTP+Mongo: tenant scoping, cross-school denies, same-school CRUD, daily upsert/edit without duplicates, student total recalculation, QR/RFID; live browser: mark, save, reload, edit, stats; fixtures cleaned | Dev API+Mongo and browser passed. Management UI delete confirmation was cancelled; delete API is tested, UI confirmed deletion remains unverified. Attendance reports/QR/filter/pagination remain unverified. Google sign-in origin error appears in console | TESTING |
| P3 | Attendance/staff/subjects/timetable/homework | Existing | Existing partial flows | Existing | Audit required | Audit required | Partial | Coverage partial | Not verified | AUDIT REQUIRED |
| P4 | Exams/results/report cards | Existing | Existing | Existing | Partial | Audit required | Template workflow in progress | Rendering tests exist; complete school workflow unverified | Not verified | IN PROGRESS |
| P5 | Fees/payments/accounting/payroll | Existing | Existing | Existing | Partial | Audit required | Payment/ledger integrations exist | Payment/model tests pass; end-to-end reconciliation unverified | Not verified | IN PROGRESS |
| P6 | Transport/library/inventory/HR/certificates/ID cards | Existing | Existing | Existing | Audit required | Audit required | Partial | Partial | Not verified | AUDIT REQUIRED |
| P7 | SaaS plans/subscriptions/onboarding | Existing | Existing | Existing | Audit required | Audit required | Partial | Partial | Not verified | IN PROGRESS |
| P8 | Security/testing/backups/deployment | Existing | Existing | Existing | Partial | Tenant audit ongoing | Partial | 66 backend tests; frontend production build | Backups/deployment restore not verified | IN PROGRESS |

## Current work item

**Dashboard name and AI panel placement (v2.0.134):** The school dashboard greeting now removes a leading honorific before selecting the user's first name, so it no longer displays only “Dr.”. The AI Operational Intelligence panel has been removed from both dashboards and is available through dedicated AI Insights routes and sidebar links. The insights page now gives an actionable retry state when the AI endpoint cannot return data. Frontend production build is the current verification; the live AI service response still depends on valid server-side AI configuration.

**Attendance tenant isolation and daily register** remains the active P1 slice. The browser flow verified mark → save → reload → edit, the management page now displays the persisted percentage and includes a confirmed delete action, and live API+Mongo checks cover same-school delete plus cross-school denial. The UI delete confirmation was intentionally cancelled during browser verification, so the UI’s final delete submission is not yet verified. Reports, QR poster workflow, filters, pagination, and remaining attendance edge cases are also open. Authentication registration was exercised in-browser; Google OAuth, forgot-password email delivery, rate limiting, and browser login/logout remain unaudited. The adjacent student profile/dashboard tenant slice is VERIFIED COMPLETE.

## Next recommended work

Finish attendance UI and workflow verification. Then audit tenant isolation on payments, enrollment, and certificates; resume remaining authentication checks with OAuth/email dependencies documented.

