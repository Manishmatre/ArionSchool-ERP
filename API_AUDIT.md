# API review

Express routes use /api and bearer tokens. The legacy guard also accepts tokens in query strings. Migrate download clients before removing that transport. Avoid logging tokenized URLs. The baseline throttles production API requests at 200 per 15 minutes per IP, with an additional 20 per minute on login and registration. No public versioning or universal API-key scope contract was verified.

- auth and users own sign-in, profile and session revocation. Test invalid identity, disabled accounts, stale tokens and tenant filtering.
- platform-admin contains public lead, configuration and availability endpoints plus protected school management. subscriptions also has plan and assignment writes. Protect both surfaces independently.
- students, attendance and academics (also academic) consume shared school identifiers. Validate every referenced record server-side. Include legacy route aliases in tests.
- reports and ai aggregate records. Authentication alone does not authorize access to a school's revenue or student summaries.
- payments/razorpay receives external payment events. Require signature validation against original bytes, event deduplication, amount and beneficiary matching, durable posting and replay tests before activation.
- uploads, template assets, Socket.IO and background tasks also need access checks. No assumption of private storage based on a URL prefix.

There were 432 direct router method declarations at baseline, excluding chained route methods. Full request/response contract and per-endpoint verification are pending.

## v2.0.149 contract changes

- PUT /api/users/change-password needs currentPassword and newPassword. A successful request revokes the current session. POST /api/auth/logout revokes other tokens at the same version. Login responses carry id and _id.
- /api/reports is restricted to administrators and accounting. Subscription plan mutations are platform operations. Student, fee, AI and visitor routes check additional ownership and assignment rules. AI student summaries reject unavailable data.
- Socket.IO requires auth.token and ignores caller-selected identity and room IDs. Configure the reverse proxy for /socket.io or set VITE_SOCKET_URL. The old temporary receipt-generation endpoint is removed.

## v2.0.150 school setup and access

The platform routes require a super administrator. POST /api/platform-admin/schools and POST /api/platform-admin/leads/:id/convert now take the same complete school form. Select a real active plan. Supply name, code, board, street, city, state, six-digit pincode, ownerName, ownerMobile and ownerEmail. Set subscriptionStatus to trial or active. Trial length comes from the plan. A blank adminPassword triggers generation and one-time display in the console. The response never echoes a supplied password. No receipt or payment is inferred.

School directory GET accepts literal search, status, page and limit (1–100). PUT updates the linked school, branding and principal in one transaction. DELETE deactivates the campus while retaining its records. Restore with PATCH /api/platform-admin/schools/:id/status. Billing suspension is independent. GET /api/subscriptions/my-subscription no longer creates a free trial.

A suspended, inactive or pending campus receives 403 for protected operations. Expired trials and subscriptions return 402 after grace. The account and billing recovery routes remain accessible. Enabled-module checks cover the route families listed in backend/services/schoolAccess.js. Legacy campuses without a plan or expiry retain access pending review. Accountless family relationships, public routes, alternate reports, plan quotas and scheduled jobs need independent coverage.

## v2.0.151 academic calendar

GET, POST, PUT and DELETE under /api/academics/sessions use the existing school. Platform staff select an existing campus for creation. GET /api/campuses?fields=directory returns ID, name, code and status. Supply sessionName, startDate and endDate as calendar dates (YYYY-MM-DD) and a Boolean isCurrent. PUT accepts partial changes. Conflicts including overlaps, protected deletions and duplicate names return 409. Invalid dates return 400. The first year is automatically current. Changing the current year never moves students.

## v2.0.152 academic directory

Class and section mutations under /api/academics and /api/academic validate school, teacher, year, class and section associations. Creation assigns the current year by default when available. Capacity must be positive and integral. A reduction below the active roster is rejected. An in-use class or section returns 409. Student creation and updates reject invalid school placements. The class listing groups sections by ID in one pass. Year filtering, text search and paging operate on the loaded school directory in the ERP.

## v2.0.153 admission and student creation

- POST /api/admissions/:id/convert checks school access and applicant state, class, open year and active section where applicable. Optional parentEmail requires a separate email and guardian phone. The response includes studentCredentials and, when created, parentCredentials. No automatic linking to an existing login based on contact details.
- POST /api/students enrolls active students. The server creates identifiers and generates studentCredentials when the password is omitted. A user-supplied password is never echoed. Both creation responses use Cache-Control no-store. The direct creation response includes welcomeEmailSent. Mail contains no password.
- PUT /api/admissions/:id cannot set enrolled or change status after conversion. DELETE preserves enrolled records. A conflicting login, exhausted plan, duplicate roll number or repeated conversion produces 409. Invalid placement including a full section produces 400. School boundaries are derived from the session for school users.

## v2.0.155 student profiles

- PUT /api/students/:id now applies an explicit field mapping. It rejects a school switch, changing an existing academic year, a conflicting admission or roll number and invalid section placement. An assigned school login is required. A login email change requires a platform administrator. Admission officers cannot change enrollment status. Transferred and graduated records cannot be reopened here.
- Course, payment and fee total inputs on this endpoint now return 400. Use the dedicated enrollment and finance workflows. This intentionally changes the legacy profile API, which could rewrite financial history. Existing ERP profile forms send no course or payment inputs.
- DELETE /api/students/:id is a reversible deactivation. It keeps the student, school membership, placement and ledger. Enrollment status and student login state change in the same transaction. Reinstatement via PUT with active status checks capacity and subscription limits. Independent account suspensions are preserved.

## Company portal v2.0.156

All paths below start with /api. Company users sign in through POST /auth/login with portal set to company. Load the authorized role and grants from GET /platform-admin/session. School employees use school authentication. The exception for support is limited to authorized school administrators at /company-help.

| Endpoints under /platform-admin | Access and contract |
|---|---|
| GET /overview and GET /reports/:kind | Separate overview and reports grants. Optional from and to inclusive India dates up to 366 days. Reports support literal search, page, limit 1–100 and format=csv. |
| GET /health | Health grant. Database ping, allocated database bytes and current API process information. |
| GET and POST /team, PATCH /team/:id, GET /team/:id/activity | Super administrator. Invite, edit, disable, reissue and view recent activity. POST /public/activate exchanges a one-time token for a password. |
| GET /sales and PATCH /sales/:id | Sales grants. Assigned scope unless authorized for all. Submit version, activity type and details. Assignment requires edit and all-record grants. |
| GET and POST /support, GET and PATCH /support/:id, GET /support/options, GET /support/:id/files/:file | Assigned support scope or all-ticket grant. Versioned replies, notes, assignments, escalation and resolution. Multipart accepts one attachment. Only super administrators may PUT /support/sla. The parallel /company-help routes use the school's authenticated tenant and hide notes and assignment events. |
| GET /subscriptions, /plans, /invoices | Finance grant or super administrator. |
| POST /subscriptions/:schoolId/invoices | Finance write and read grants or super administrator. Confirmed method, reference and exact plan amount required. Returns 201 on posting, 200 on identical replay and 409 on conflicting reference. Arbitrary duration overrides removed. |
| PUT /subscriptions/:schoolId | Super administrator. Plan and account updates use a transaction and check existing active student and staff counts. |

These are additive contracts on the existing /api base. Formal API versioning and compatibility testing with older external consumers remain open.

## Company tenant management v2.0.157

The following routes require super_admin under /api/platform-admin. The existing finance read grant also permits listing plans.

- GET /schools/:id returns selected school fields, last review and identity version, session and account summaries, measured BSON bytes, effective modules, subscription and invoice details, domain and branding configuration, and 25 recent school events and ticket summaries.
- PATCH /schools/:id/verification appends the operator decision. Supply verified, note, version and previous from the loaded profile. A concurrent review or stale identity returns 409.
- PATCH /schools/:id/features accepts a nonempty map of supported boolean settings in enabledModules. The effectiveModules response applies the plan allowlist.
- GET /users accepts schoolId, leadership, role, search, page and limit up to 100. Protected primary operators cannot be detached, disabled or deleted. Editing users excludes returned passwords.
- GET /plans returns the supported module keys. POST /plans and PUT or DELETE /plans/:id share validation with /api/subscriptions/plans. Archive through isActive. Assigned plans reject deletion or billing cycle changes.
- POST /api/subscriptions/assign uses the shared subscription transaction and rejects payment fields. Use the separate ledger endpoint for verified manual settlements.
- POST /api/staff requires the initial password. Both PUT /api/staff/:id and PUT /api/staff/:id/status check active staff capacity on reactivation. Staff write conflicts return 409.

## Company lifecycle v2.0.158

POST /api/platform-admin/subscriptions/:schoolId/lifecycle requires a super administrator. Send action (cancel or restore), a nonempty reason up to 500 characters and version equal to the subscription's updatedAt. Concurrent or stale decisions return 409. The company billing list, profile and school my-subscription API expose effectiveStatus and graceEndsAt. The existing PUT accepts optional version and gracePeriodDays as an integer from 0 through 365. Generic updates and new payment posting cannot bypass cancellation. A retry of a previously recorded payment still returns its original invoice.

## Company gateway v2.0.159

| Endpoint | Access and behavior |
|---|---|
| GET /api/platform-admin/orders | Finance read, paged by 20 with optional school ID. Reports configuration availability and mode without secrets |
| POST /api/platform-admin/subscriptions/:schoolId/orders | Finance write, version must match the subscription updatedAt. Uses current INR price and a dedicated merchant |
| POST /api/platform-admin/orders/:id/reconcile | Finance write. Retrieves provider attempts for the stored order and applies the same transaction as signed callbacks |
| GET /api/company-help/checkout | Authenticated school owner or administrator. Only returns a payable order belonging to that school and revision. The public checkout key ID is available only with configuration |
| POST /api/company-help/checkout/confirm | Checks ownership, Checkout signature, and the provider payment record. Client-reported success cannot create an invoice |
| POST /api/platform-admin/public/company-payments | Requires the company signature over raw request bytes, merchant ID and delivery ID. Supports payment.failed and payment.captured. Unknown orders are ignored |

The manual invoice route now rejects the Razorpay method and reserved PAY_ references. Historical entries remain untouched.

## Company reports v2.0.160

Under /api/platform-admin/report-schedules use GET and POST /, PATCH and DELETE /:id, POST /:id/run, GET /history, GET /history/:id/download and POST /history/:id/retry. Require reports and reports.schedule. Own records only except super administrators. Changes check revisions. Runs return 202. Duplicate retries and non-ready downloads return 409. Expired files return 410. Current access is checked at generation and download. Existing dashboard and report URLs use the same IST range and ledger calculations.

## Campus administration v2.0.161

Super administrators use /api/platform-admin/schools/:id/campus. GET / returns memberships, pending invitations and paged history. GET /find?code= resolves one existing candidate. PUT and DELETE /branches/:child require the expected code. POST /primary requires the current primary ID or null, the candidate account ID and keepPrevious. POST /invitations issues a private link for an email and name or source campus and sourceUser. PATCH and DELETE /invitations/:invitation require a matching revision. The unauthenticated rate-limited POST /api/platform-admin/public/campus-activate exchanges a single-use token and password.

The global directory blocks changing tenant or moving an identity between portals. Legacy /api/users updates and deletes redirect leadership management to the authorized company directory with 409. Company password reset and support impersonation now require the displayed primary ID. Update the console and API together.

## Promotions v2.0.162

Under /api/platform-admin, GET /promotions supports page, search and archived with the finance grant. Super administrators can POST /promotions, PATCH /promotions/:id and DELETE /promotions/:id to archive. Changes require the current revision. Use percentage or INR decimal values and from/to calendar dates. Returned fixed amounts use paise and percentages use basis points.

PUT /subscriptions/:schoolId/discount reserves a code with the current subscription version. DELETE releases it. Both require finance.write. The subscription list includes amountPaise. Manual posting and company payment order validation use the same server-side net price. An optional version check protects new manual invoice submissions. Existing receipt references remain idempotent. No new provider credentials or endpoints are exposed.

## Subscription add-ons v2.0.163

PUT /api/platform-admin/subscriptions/:schoolId/add-ons is limited to super administrators. Send the subscription version, agreement reason and complete items array of module key and decimal INR price. An empty array clears upcoming charges. The server returns the next amount in paise and the subscription timestamp. The school profile lists supported modules, included and currently paid modules, configured charges, paid periods and effective campus settings. Each invoice retains its own item prices. Concurrent updates, plan overlap and unresolved orders return 409.

## Storage v2.0.164

GET /api/platform-admin/schools/:id returns usage.storage to a company administrator. It includes total allocated bytes, plan limit in bytes or null, stored file count and source bytes split by upload, generated, support, reserved and review. No URLs or provider secrets are returned in these totals. An upload that would exceed the tracked limit returns 413 in multipart and help desk flows. A proposed plan reduction below tracked usage returns 409. Upload ownership follows the authenticated campus. Company staff attachments do not consume customer capacity.

## v2.0.165 • Renewals

GET /api/platform-admin/renewals supports status, school and page under finance access. POST /api/platform-admin/renewals/refresh requires finance.write. GET and POST /api/company-help/renewal use only the authenticated school administrator or owner’s tenant. The request checks the displayed plan, end time and amount in paise. A stale request returns 409.

## v2.0.166 • Company refund ledger

The /api/platform-admin routes include GET /refunds for finance readers with optional order, school, status and page, POST /orders/:order/refunds for finance writers with requestId, invoice, amountPaise and reason, and POST /refunds/:id/withdraw or /reconcile for finance writers. POST /refunds/:id/submit requires the super administrator, exact invoice and amount and dedicated sandbox configuration. The signed /public/company-payments handler accepts refund.created, refund.processed and refund.failed. Requests without a local receipt are ignored. Secrets and internal merchant IDs are omitted from responses.

## v2.0.167 • Company finance

Under /api/platform-admin/finance, GET /expenses accepts search, category, status and page. POST /expenses saves a draft. PATCH and DELETE /expenses/:id edit or discard the draft. POST /expenses/:id/post confirms the expense. POST /expenses/:id/reverse requires a reason and owner authorization. Updates require the current numeric version. Repeated references and stale writes return 409. GET /cashbook accepts from, to, type, page and search. Use format=csv to stream all matching rows. Read access requires finance. All writes require finance.write.

## v2.0.168 • Tax and adjustment records

GET /api/platform-admin/finance/tax/:school returns the latest profile and up to 20 recent revisions. PUT requires an owner, prior revision and approval reference. GET /api/platform-admin/finance/credits/:invoice returns the original tax snapshot, notes and remaining gross balance. Add format=csv for history. POST on that path records an approved note. POST /api/platform-admin/finance/credits/:invoice/:note/void voids the latest still-active entry. Both writes require an owner, invoice number and revision. No processor is contacted.

## v2.0.169 • Company team

The existing super-admin team list now returns custom definitions, roleRevision and recent changes. POST, PATCH and DELETE /api/platform-admin/team-roles accept name and revision, plus permissions for create or edit. The invitation and employee-edit endpoints accept primary job, roles, selected permissions and roleRevision. A member revision guards edits from the UI. Activation is single use. Activity includes the employee access history. Mail status accompanies invitation results without a delivery claim.

## v2.0.170 • Sales performance

Under /api/platform-admin/sales, GET /performance accepts month, employee, status and page. PUT /goals accepts month, optional employee, target, rateBps, reason and revision. New settings use revision -1. POST /commissions/:school requires the current amountPaise, decision status and reason. Settings and decisions require the owner. POST /:id/documents accepts one PDF, kind and current lead version. GET /:id/documents/:file checks current lead access and the file link. Unconverted lead deletion removes its files transactionally.

## v2.0.171 • First response escalations

The /api/platform-admin/support owner routes are PUT /escalations/rule with enabled, afterMinutes, agent, email and revision, POST /escalations/check and POST /escalations/:id/resend. GET /options exposes settings only to the owner. Support staff can filter escalated tickets in their own scope. Customer responses omit internal events, assignee, alert and rule. Required scanner errors return 503 and scanner rejection returns 422.

## Communications v2.0.172

GET and POST /api/communications/whatsapp-webhook require the configured challenge or signature respectively. The POST body must use a matching business account and phone ID. GET /api/communications/whatsapp-status exposes per-school readiness, current eligible count and 12 recent outcomes without contact details. POST /api/communications/broadcast and /api/automation/trigger-{absentee,fee-reminders,birthdays} queue eligible recipients or reject the request, returning 503 when configuration is missing. HTTP 202 means queued only. GET /api/communications/ptm-teachers returns only active staff identifiers and names. Meeting reads, creation and booking check scope and booking rejects conflicts.

## In-app announcements v2.0.173

Company /api/platform-admin/broadcast and /broadcasts routes are owner-only. PUT /broadcasts/:id updates an unpublished item with its version. DELETE archives. GET lists company history with read totals. School /api/notifications now supports PUT /:id for versioned drafts, scoped publish, archive, inbox, single notice, statistics, read receipts and PUT /preferences. External delivery flags are rejected in this in-app workflow. Dates require an explicit time zone. Published messages are immutable.

## Integrations v2.0.174

Owner-only GET /api/platform-admin/integrations returns server configuration issues, optional fixed callback paths, last recorded inbound event times and ten checks for each supported service. POST /api/platform-admin/integrations/:id/check accepts an empty body and a fixed provider ID. Status reflects a recorded attempt. Inspect data.state for passed, blocked, failed or interrupted. User-provided endpoints, credentials and custom payloads are refused. The response and persisted history exclude provider responses, keys and contact details.

## Company operations v2.0.175

GET /api/platform-admin/operations requires health access. It returns aggregate counts and at most ten sample times per worker. Owner-only GET and POST /api/platform-admin/operations/incidents list and open incidents. GET supports page and status filters. PATCH /api/platform-admin/operations/incidents/:id acknowledges an open record or resolves an acknowledged record. Duplicate or out-of-order attempts return 409.

## Company configuration v2.0.176

Owner GET /api/platform-admin/config returns editable values and revision, recent change metadata and actual gateway mode. PUT accepts the same editable values and current revision. No gateway, AI or credential fields can be saved through this route. Public GET /api/platform-admin/public/config returns contact and product details, primary and app domains, advisory status and current message, public registration policy and web version. GET /api/platform-admin/plans includes defaultTrialDays. POST uses that value when omitted. POST /api/auth/register and first-time Google sign-up enforce the public registration switch.

## School progression v2.0.177

Staff use GET and POST /api/admissions/enquiries, PUT and DELETE /api/admissions/enquiries/:id and POST /api/admissions/enquiries/:id/apply. The existing conversion endpoint closes the enquiry with the application. POST /api/students/import accepts one placement, rows and a required preview boolean. GET /api/students/:id/lifecycle returns history. Transfer and alumni posts revoke student access. GET /api/promotions/eligible-students reads the selected class and year. POST /api/promotions/process-batch accepts 1–100 unique decisions. GET /api/promotions/history returns paged snapshots. GET and POST /api/promotions/rollover check outstanding enrollments and advance the campus calendar respectively.

## Exam results and progression v2.0.178

POST /api/school-exams validates the school year and schedule. GET /api/school-exams/marks requires the exam, class and subject plus section when applicable. It returns the yearly roster, saved marks and revision. POST /api/school-exams/marks/bulk checks the school, subject and enrolled students and saves the full submitted sheet transactionally. POST /api/school-exams/:id/publish is restricted to school management and checks started sheets before locking results. GET /api/school-exams/report-card/:studentId/:examId uses the exam-year enrollment, attendance and marks. Families require verified student access and a published exam. Seating uses the exam school and year.
