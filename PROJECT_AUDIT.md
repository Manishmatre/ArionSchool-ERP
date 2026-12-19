# ArionSchool ERP • 19 December 2026

Baseline `56eae12` (web 2.0.148). Treat the November module ratings as historical claims. [Master feature register](MASTER_FEATURE_CHECKLIST.md) supersedes those ratings for release decisions. A source inventory cannot establish that every action works.

## Reading the baseline

The findings below describe the initial checkout at 56eae12. The latest changes and remaining gaps are recorded separately in [the development tracker](DEVELOPMENT_TRACKER.md), [test evidence](TESTING_STRATEGY.md) and [known issues](KNOWN_ISSUES.md). Retain this baseline to compare regressions.

## Evidence

- School portal uses React, Vite, Axios, React Router and auth/branding/socket contexts. Static scan of frontend/src counted 302 JS/JSX files, 168 page files, 334 route declarations, 1,096 button tags, 122 forms, 58 modal/dialog tags and 242 selects. Includes 41 repeated absolute route declarations, including attendance, transfer certificates and exams. Counts are source occurrences, not unique user actions.
- Platform console has 15 source files, 11 routes and 13 forms. Landing and website are separate Vite builds with two forms each. Expo mobile has 37 source files and no installed dependencies at baseline.
- Express mounts MongoDB/Mongoose routers from backend/server.js. 77 route files, 79 controllers, 97 model files, 7 middleware files, 4 services and 24 test files. Socket.IO and scheduled work need separate authorization. Review [API](API_AUDIT.md), [database](DATABASE_AUDIT.md) and [security](SECURITY_AUDIT.md).
- Four production builds exited 0. School portal and console emitted bundle size warnings (3431 and 780 kB main JS before gzip). Stale browser data warnings. Backend suite passed 77 of 80 with 3 opt-in skips. No tracked CI workflow or .env file found. No failure log in backend/logs at baseline.

## Findings and required evidence

Estimates are engineering effort, excluding service approvals. S = up to two days, M = up to a week, L = multiple weeks. Issues below refer to baseline. See [open issues](KNOWN_ISSUES.md) for disposition.

- **BROKEN / critical / M — identity and school access.** The two role guards grant owners every super-admin route outside one URL prefix. Student detail, attendance and academic queries also treat owners as global. Restrict role inheritance and enforce campus ownership against User and Student. Exercise school A, school B, unassigned, parent, owner and company administrator across reads and writes.
- **BROKEN / critical / M — passwords.** User profile accepts an omitted current password. Platform resets leave active tokens. Mobile omits the current credential. Require proof, invalidate prior sessions and outstanding resets, test concurrent changes, stale tokens and invalid input.
- **BROKEN / critical / M — real-time messages.** Socket joins accept browser identifiers and multiple controllers send student, payment and visitor events globally. Authenticate connections and test room isolation and revocation.
- **PARTIAL / high / M — setup.** Provisioning writes campus, account, academic session, branding and subscription sequentially. Branding fields disagree with schema. Status activation overwrites billing. Validate input, use atomic writes and test rollback and concurrent duplicates.
- **PARTIAL / high / L — billing.** Multiple plan write surfaces, inconsistent grace and module checks. Exercise quotas, paid vs trial transitions, denial, recovery and callback replay.
- **BROKEN / high / M — academic years.** Existing current flags change before validation. The campus reference can diverge. Require transactional changes, date checks and history protection. Test duplicates, rollover, deletion and failure rollback.
- **PARTIAL / high / L — finance, exams, attendance.** Model tests and limited HTTP coverage do not prove school-day rules, balance reconciliation or marks publication. Exercise the journeys in TESTING_STRATEGY.md with fixture records and persisted totals.
- **PARTIAL / medium / M — navigation.** Compare duplicate route roles, redirect targets and sidebar access before pruning. Test each portal and direct links, including invalid and mobile states.
- **MISSING / high / L — recovery evidence.** No verified encrypted restore or recovery time measurement found. Require a staging restore and reconciliation before rollout.
- **BLOCKED / high / L — external systems.** No verified production payment, messaging, DNS, device or legal acceptance evidence. Use configured sandbox accounts, provider receipts, signed callbacks and a market-specific review.

The inventory covers the named product areas. Per-control interaction, load, production configuration and external acceptance audits remain open.

## Company portal baseline at 7956086

The separate platform-admin build already contained a dashboard, tenant onboarding, plans, billing, leads, domains, user management, audit and settings screens. The previous browser run verified one super administrator converting a lead, editing the school and reversing deactivation. All protected company APIs depended on super_admin. Missing controls included assigned-record access, company support conversations, date-filtered business reports, live company employee invitations and transaction-safe manual renewal recording. Delivery status now lives in [the company tracker](COMPANY_PORTAL_TRACKER.md). Keep the school ERP and mobile phases behind company verification.
