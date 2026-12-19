# Delivery sequence

1. **P0 • foundation.** Reproduce all three skipped suites on disposable Mongo. Enforce school boundaries across login, sessions, role checks, account administration, student ownership, attendance, reports, live events and stored files. Recheck denied paths as well as successful ones.
2. **P0 • school setup.** Provision school, administrator, branding, active year and subscription together. Bind academic edits to the selected campus. Verify duplicate handling, rollback, status recovery and dates.
3. **P0 • school operations.** Enquiry to one enrollment and fee obligation, attendance and corrections, exam publication, immutable receipts and ledger reconciliation. Verify teacher and family access. Run encrypted backup and clean restore.
4. **P1 • launch requirements.** Verify subscriptions, quotas, invoices, onboarding, portals, timetable, communications, analytics, monitoring, accessibility and all 20 journeys. Review terms and processor disclosures for the selected markets. Run a controlled school pilot only when acceptance gates pass.
5. **P2 • extended operations.** Accounting, HR, payroll, library, transport, assets, health, safeguarding, certificates, events, CMS, workflows and automation. Verify each school's entitlements before enabling.
6. **P3 • later extensions.** Hostel, cafeteria, AI, advanced dashboards, hardware, external integrations and customization. Existing access and privacy defects remain P0 even here.

Track each capability in MASTER_FEATURE_CHECKLIST.md. P0 and P1 are required for launch. No standalone mobile or public-site release is implied by a web build.

## 19 December 2026 checkpoint

Session lifecycle and the first tenant regression suite are in place. Next enforce campus and subscription state across authenticated operations and notifications. Follow with transactional onboarding and academic setup, then admissions, attendance, fees, examinations and backup restoration. Keep all remaining feature rows open until verified.

## v2.0.150 checkpoint

School creation and lead conversion are transactional. Campus, basic subscription status and manual feature switches have regression coverage. Implement atomic academic-session changes next, followed by class and section consistency. Plan limits and billing reconciliation remain separate open work.

## v2.0.151 checkpoint

The owner calendar workflow is covered. Next make class and section lifecycles consistent with school years and enrollment capacity. Then cover admission, enrollment history and promotion.

## v2.0.152 checkpoint

Class and section maintenance now has browser and API evidence. Next prioritize the student creation and admission conversion transactions, concurrent final-seat allocations and enrollment history. The remaining P0 and P1 gates are unchanged.

## v2.0.153 checkpoint

Two new-student paths now have browser, transaction and contention evidence. Next run an isolated encrypted backup and restore drill. Apply the same placement and history constraints to student edits, imports, transfers, enquiry conversion and promotion. Reconcile existing fees before enabling payment workflows.

## v2.0.154 checkpoint

The encrypted database and scheduling drill passed locally. Next make student profile changes, section reassignment and withdrawal update the roster and enrollment history atomically. Cover active limits and last-seat races across edits, transfers, imports and promotion. Reconcile class fees and historical obligations, then exercise attendance corrections and role-restricted exam publication. Continue production recovery tasks in [the recovery procedure](DATABASE_RECOVERY.md).

## v2.0.155 checkpoint

Profile and section changes, soft deletion, withdrawal and reinstatement have local workflow coverage. The next step is the separate transfer and alumni actions. Preserve historical marks, enrollment, guardians and receipts, handle existing manual login restrictions, and exercise capacity and school boundaries during transfer and promotion. Enquiry conversion, bulk imports, financial reconciliation, attendance corrections and exam release remain P0.

## 19 December 2026 • Company portal first

The latest directive prioritizes the [company portal](COMPANY_PORTAL_TRACKER.md). The school lifecycle backlog is retained for the next phase. Verify company operations including employee access, assigned records and billing before starting more school or mobile changes. Validate real provider callbacks in a sandbox before production.
