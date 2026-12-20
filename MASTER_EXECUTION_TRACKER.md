# ArionSchool ERP execution tracker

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

Baseline on 20 December 2026 was clean main at aa65bdd, v2.0.182. The directive starts at v2.0.178. The admissions and annual results checkpoints are already present. Keep SCHOOL_PROGRESSION.md and the production browser regression in scope.

| Milestone | Evidence and remaining gate |
| --- | --- |
| Repository inventory | Reviewed the development and company trackers, readiness and known issues, API, database, school progression, security, recovery, and mobile guides. There are four React builds, one Expo project, one Express API and shared MongoDB. |
| v2.0.183 public catalogue and CRM | 4/4 focused checks passed with disposable MongoDB. Existing prices stay private until an owner opts in. Website-to-console verified at v2.0.184. |
| Public site and discovery | Local verification passed. See PUBLIC_WEBSITE_AUDIT.md and SEO_AUDIT.md. |
| Android and iOS | See MOBILE_APP_AUDIT.md. Client and API verified under isolation. Physical device runs, automatic renewal and wider role acceptance are outstanding. |
| Academic operations | Preserve progression and results. Next verify allocation, timetable conflicts, staff availability, attendance, homework and review. |
| Company operations | Continue the open gates in COMPANY_PORTAL_TRACKER.md including live provider acceptance. |
| Capacity and security | See SCALABILITY_AUDIT.md, KNOWN_ISSUES.md and SECURITY_AUDIT.md. No production load claim. |
| Commercial launch | Hold. Require operator approval for deployment and evidence for each open release gate. |
