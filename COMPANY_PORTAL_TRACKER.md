# ArionexTech delivery tracker

The 19 December 2026 company-first directive supersedes the next-task ordering in earlier trackers. Baseline 7956086 has a separate console, a shared Express API and MongoDB, plus Expo and school clients. The last run established onboarding evidence for the super administrator. A page or endpoint by itself does not establish a verified workflow.

| Feature | Platform | Role | Frontend | Backend | Database | Logic | Permissions | Tests | Build | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|
| Company dashboard and reports | Company web | Admin, overview and reports grants | Dashboard, 17 reports, export | Shared filters and calculations | Subscription, usage and activity | IST periods, current snapshots, 30-second polling | Separate report and dashboard grants | API, Chrome, CSV | Web passed | Scheduled CSV, private history and retries verified. 2,000-school single-request benchmark passed. Staging load tests open |
| Tenant management | Company web | Super administrator | Ten tabs, review, leadership links, plan-aware settings | Tenant profile, review and administrator endpoints | CompanyReview, CompanyBranch, CompanyCampusInvitation and CompanyCampusEvent | Review validity tied to identity | Owner only, primary account protected | HTTP and Chrome passed | Web passed | Branch grouping, scoped handoff, invitation activation and separate-login reassignment verified locally. Live delivery open |
| Plans and subscriptions | Company and school web | Administrator and finance reader | Plan limits, module controls, archive, school staff integration | Shared assignment and validation | SubscriptionPlan, Staff | Plan and staff limits, cancellation, restoration, grace and history | Owner writes, server module checks | CRUD, last-slot race, plan edit and school staff Chrome passed | Web passed | Promotions, add-ons, manual settlement and paid access verified locally. New file quotas and renewal requests verified locally. Provider acceptance, legacy inventory and external delivery open |
| Company finance | Company portal and school help desk | Finance and authorized school leadership | Manual posting, checkout, order and invoice ledgers | Signed callbacks, server confirmation and reconciliation | CompanyOrder, CompanyPaymentEvent, CompanyReceipt, CompanyRefund, CompanyRefundDelivery, CompanyExpense, CompanyTaxProfile, CompanyCreditRegister, invoices | Idempotent capture and renewal, failed attempt and review | Finance read/write, own school only | Isolated signature, replay, mismatch and browser checks passed | Both clients passed | Local refund requests, expense posting, correction and cash book exports verified. Tax snapshots and credit register verified locally. Merchant acceptance, statutory documents, filings and bank reconciliation open |
| Employee permissions | Company web | Administrator | Invite, activate, edit, deactivate, history | Dedicated permissions | User, LoginActivity, CompanyRoleBook and CompanyTeamEvent | Expiring invitation, revocation | Profile and action grants | API and Chrome passed | Web passed | Ten templates, custom role updates, multiple assignments, granular exceptions, revocation, expiry, audit and activation verified locally. Staging email pending |
| CRM | Company web | Sales | Assign and record activity | Versioned lead history | PlatformLead, CompanySalesDocument, CompanySalesGoal, CompanyCommission | Follow-ups, proposals, stages and conversion | Assigned or all | Scope, quote and stale update tests passed | Web passed | Targets, performance, private PDFs and first paid commission approval verified locally. Scanner acceptance and finance policy pending |
| Support | Company web and /help | Support, school administrator | Scoped inbox and replies | Versioned conversation, attachment, targets | CompanyTicket, CompanyAttachment, CompanyResponseTarget, CompanyEscalationRule, CompanySupportAlert | Routing, deadlines, escalation, rating | School, assignment and internal notes | API and Chrome passed | Web passed | Automatic escalation and unavailable-scanner blocking verified locally. Actual scanner and email acceptance open |
| Communication | Company and school web | Company owner, school administrators and individual recipients | Templates, scheduling, history and preference | Versioned publication and receipt checks | Notification, User, WhatsAppPreference, WhatsAppIncoming, WhatsAppDelivery | Company in-app campaigns and local notices. School WhatsApp intake and consent | Scoped management, audience and counts | HTTP, Chrome and DB passed | Web passed | External delivery, scale and multi-channel consent remain open |
| Integrations | Company web | Owner | Readiness, search, history and retry | Fixed checks and callback activity | CompanyIntegrationCheck | Six service checks and interrupted run recovery | Super admin only | API and Chrome passed | Web passed | Cloudinary ping passed. SMTP 525, sandbox, scanner and messaging acceptance remain open |
| Monitoring | Company web | Health readers and owner | Health and incidents | Worker history, queue counts and owner actions | CompanyWorkerRun, CompanyIncident | Sampled status and guarded incident changes | Health grant and owner-only incidents | API and Chrome passed | Web passed | Out-of-process monitoring and paging remain open |
| Settings | Company and school web | Owner and public readers | Company profile, contact, registration, advisory and plan defaults | Validated revision, change history and restricted public view | PlatformConfig, CompanySettingsRevision | Save, reload, signup gating and prospective trial settings | Owner writes only | API and Chrome passed | Web passed | Live Google, DNS and TLS verification open. INR and IST fixed. See v2.0.176 below |
| School ERP | School web | School roles | Partial | Partial | Existing | See development tracker | Partial | Prior evidence | Prior | Resume after company phase |
| Parent, teacher, student and school administrator | Android and iOS | School roles | Partial | Partial | Existing | Role journeys pending | Partial | No device acceptance | Android JS only | Awaiting stable API |
| Release | All | Operators | Pending | Pending | Pending | No production deployment | Review required | Pending | Pending | See RELEASE_READINESS.md |

## 2.0.156 evidence

[Company administration guide](COMPANY_ADMIN_GUIDE.md) · [Live test record](TESTING_STRATEGY.md#company-portal-20156) · [API contracts](API_AUDIT.md#company-portal-v20156)

Both web builds pass. 89/89 tests passed locally, including school and company browser journeys. Tenant profiles and plan enforcement are next. Company release acceptance is open.

## 2.0.157 evidence

Both production clients built. 89/89 tests passed, including two live browser journeys and a subsequent recovery drill for 100 collections. [Test evidence](TESTING_STRATEGY.md#company-portal-20157) · [API contract](API_AUDIT.md#company-tenant-management-v20157).

The next company work is to record auditable cancellation and reactivation, enforce configurable grace consistently in access and reports, and build payment failure and retry workflows. Keep the remaining finance, provider, operational and mobile acceptance gates open.

## 2.0.158 evidence

[Company lifecycle contract](API_AUDIT.md#company-lifecycle-v20158) · [Tests and recovery](TESTING_STRATEGY.md#company-portal-20158) · [Operator guide](COMPANY_ADMIN_GUIDE.md) · [External prerequisites](COMPANY_PROVIDER_CHECKLIST.md).

Owner actions now record before and after states in CompanySubscriptionEvent, preserve invoices, and synchronize access and reporting. Both web builds passed. 89/89 tests passed with zero skips, followed by an isolated recovery of 101 collections. The subscription and finance phase remains open.

The next task is a dedicated company payment attempt and reconciliation workflow with failure reporting, retry, verified webhook settlement, idempotency, separate provider accounts and browser tests for cross-school and duplicate callbacks. Keep refunds, credit notes, discounts, tax, expenses, communication delivery, provider verification and release testing open.

## 2.0.159 evidence and handoff

[Local gateway evidence](TESTING_STRATEGY.md#company-portal-20159) · [API contract](API_AUDIT.md#company-gateway-v20159) · [Required staging inputs](COMPANY_PROVIDER_CHECKLIST.md#company-billing-in-staging).

Both web clients built. 89/89 tests passed without skips and the isolated recovery drill restored 103 collections. No Android or iOS build was attempted. Company scope remains open.

The next acceptance test needs a separate Razorpay test account, public staging HTTPS endpoint and server-only credentials. Run the failure, retry, duplicate callback and missed callback procedure using the provider dashboard. Compare the recorded payment, invoice and new subscription term to the merchant settlement. The next finance implementation is manual review resolution with auditable reversals and credit notes. Obtain the company's refund, tax and invoice rules before financial release. Other company work includes campaign delivery, integrations, employee roles, SLA automation, monitoring and scale validation. School and mobile release gates remain open.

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
