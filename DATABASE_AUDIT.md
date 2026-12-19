# Database review

Mongoose uses one MongoDB application database. SchoolCampus maps to franchises and registers the Franchise alias. Most records reference franchise, SchoolSubscription uses school. User.franchise is the primary campus. TenantMembership has a unique user/school pair and assignment metadata but is not a universal authorization mechanism. Do not assume membership across an owner's schools.

The initial scan saw 146 explicit index declarations and 56 unique field declarations. These counts include overlapping definitions. Inspect deployed indexes before any migration. No production indexes were dropped. AcademicSession has a compound name constraint and a nonunique current flag. Multiple current years, cross-school references, and missing tuition allocations need reconciliation before adding stricter constraints.

For releases capture an encrypted backup, restore into an isolated database, compare collection counts, per-school financial totals, representative references and indexes, record durations and obtain approval of actual RPO/RTO. Production recovery objectives still require measurement. Use a transaction-capable replica set, preflight duplicate and orphan reports, apply additive migrations before switching readers and retain rollback snapshots. Never use staging fixture cleanup against a shared deployment.

## v2.0.149

No production writes or backfill. The existing User tokenVersion is incremented atomically. Reset fields are cleared on credential changes. New visitor numbers include the document ID to avoid count-based collisions. Existing pass numbers remain valid. Removed the redundant WebsiteSettings _id index declaration. Student deletion now archives records and preserves financial history. Review historic orphans and campus assignments before deploying.

## v2.0.150 provisioning

MongoDB must support multi-document transactions. A replica set or sharded deployment is required. The local verification database is a disposable single-member replica set. Creation commits SchoolCampus, User, AcademicSession, SchoolBranding, SchoolSubscription and optional PlatformLead together. Monthly, quarterly and annual terms clamp to the last valid day of the target month. Lifetime subscriptions have no period end. The school calendar starts in April in India. Creation and editing reuse existing fields and unique indexes. Redundant unique declarations were removed from the plan and subscription schemas. Existing rows have not been rewritten.

Before rollout, reconcile legacy subscriptions, custom-domain duplicates, duplicate current years and inactive schools. Retain audit and billing history. Permanent erasure requires a separate retention and export workflow.

## v2.0.151 academic calendar

SchoolCampus.academicRevision is a private number incremented in the same transaction as a session change. The first increment creates the field on existing schools. The per-school write orders concurrent changes to AcademicSession.isCurrent and SchoolCampus.academicSession. No existing calendar was rewritten. Review existing overlaps and duplicate current flags before rollout. Student enrollments and promotions are separate from selecting a current year.

## v2.0.152 classes and sections

SchoolClass and Section changes take the campus academicRevision lock. Class creation and creation of its default section commit together. Deletion checks existing references, including pupil history, worksheets, finance, timetable, examination and promotion data. An unused class and its sections are deleted in one transaction. The checks on student placement outside that transaction can race another admission. A unified enrollment transaction remains required.

## v2.0.153 school enrollment

The new optional SchoolCampus.studentSequence is excluded from ordinary projections. New school placements use the campus academicRevision lock and initialize the counter from existing student count, skipping collisions. The same MongoDB transaction reserves capacity, checks active student limits, creates login records, links the student to the campus, creates StudentEnrollment for the class and open year, and writes the applicable school-class FeeObligation rows with source enrollment. Admission conversion also links its application and optional parent in the transaction. Fee policies must be active and match the campus, class and year, with an undated policy as fallback. An absent policy creates no charges. A replica set or transaction-capable cluster is required. No production migration, historical repair or backfill ran. These guarantees exclude legacy post-enrollment course payments and alternate placement writers listed in KNOWN_ISSUES.md.

## v2.0.154 database recovery

[Recovery procedure](DATABASE_RECOVERY.md) and [local measurements](TESTING_STRATEGY.md#database-recovery-20154). The operator reads the primary in one snapshot session and checks for concurrent catalog changes. The restore recreates supported collections and indexes in an empty isolated database, then compares each collection's count and digest in identifier order. No application schema changes or production database access in this phase. A historical restore requires separate reconciliation with external files, signed-in sessions and payment providers.

## v2.0.155 profile and placement changes

Student.loginDisabledByEnrollment is an optional nonselected flag. It records whether an enrollment state change disabled a live student account. Restoration only re-enables accounts with that flag. StudentEnrollment now permits inactive and suspended as well as withdrawn. No backfill ran. Check previously deactivated users manually before restoring access.

Profile updates take the same campus write lock as enrollment. The transaction saves Student, its linked student User and the current StudentEnrollment record when placement changes, updates the linked admission number when corrected, and appends a timeline entry for placement changes. Prior academic years are preserved. Editing a profile does not migrate payments or recalculate a class-change balance. Initial class assignment on an unplaced active record can create class charges. Historical financial reconciliation is still required.

## Company portal v2.0.156

User gains a company_employee role, a company profile and optional private invitation hash and expiry. PlatformLead gains an interaction log, follow-up date and sales stage. CompanyTicket includes a versioned event history, school, assignment, deadline and rating. CompanyAttachment stores protected binary contents separately. CompanyResponseTarget stores first-response hours. CompanyReceipt reserves the normalized settlement reference as its primary key. SchoolSubscription invoice subdocuments retain the original plan name, actor and classification for new manual settlements.

These collections and fields are additive. No existing subscription, permission or invoice was backfilled. Existing legacy references are checked before company posting. Reconcile legacy references before importing financial history. Configure MongoDB transactions and indexes before rollout. The aggregate dashboard reads projected school and billing records on demand. Measure historical invoice volume, report export memory and ticket growth before commercial scale.

## Tenant limits and review history v2.0.157

CompanyReview is append-only. The unique school and previous-review index prevents competing decisions based on one review. Compare the current registration fingerprint with the latest decision to determine validity. No uploaded identifiers or documents are duplicated. Build the compound indexes before admitting traffic.

SubscriptionPlan.allowedModules is optional. Missing lists preserve legacy school settings. An explicit empty list denies all mapped module groups. Existing descriptive features are preserved. Verify legacy limit values against the new integer constraints before editing. Staff uses SchoolCampus references and permits the existing free-text job titles and visiting faculty option. Active staff and account writes run together under the same school revision lock as student capacity checks. No historical invoices, subscriptions, user assignments, synthetic legacy staff or school identity records were rewritten. Investigate historical anomalies separately.

## Company lifecycle v2.0.158

SchoolSubscription accepts cancelled, records the prior state and reuses cancelledAt and cancellationReason. CompanySubscriptionEvent holds before and after contract fields, school, subscription, actor, action, reason or invoice reference, and timestamps. Company billing writes persist events in the same MongoDB transaction. Replays do not append duplicate payment events. Existing subscriptions require no baseline rewrite. Cancelled legacy records without a saved prior state reopen as expired for review. Build the school and timestamp history index during deployment.

## Company gateway v2.0.159

CompanyOrder holds the school, subscription revision, plan, amount in paise, merchant binding, operator and provider order. Unique indexes cover the provider order and each subscription revision per merchant. CompanyPaymentEvent records the delivery ID, payment ID, event state, source, outcome and optional reconciliation actor. A second unique index protects each order, payment and state even when a duplicate arrives under another delivery ID. No full provider payload or payment instrument data is retained.

Captured payments reuse the invoice, CompanyReceipt and subscription event transaction. A successful settlement writes order state and delivery history in that transaction. Failed attempts grant no time. Stale or mismatched captures are flagged for review. No customer record migration is required. Create and validate the indexes before exposing the route.

## Scheduled reporting v2.0.160

CompanyReportSchedule stores owner, time, filters, revision, next occurrence and archive state. CompanyReportRun stores immutable settings per request, date range, unique occurrence or retry key, state, counts and failure details. CompanyReportFile holds compressed CSV bytes keyed to a run. The worker removes expired files after 30 days. A transactional replica set and unique run key index are required. Deploy the new model indexes and the added order, ticket, lead and login activity indexes before switching on multiple workers. No existing invoices or user grants are rewritten.

## Campus administration v2.0.161

CompanyBranch uses the existing child campus ID as its unique key, indexed by main campus. CompanyCampusInvitation stores a digest, expiry, revision and any pinned source identity. Unique sparse indexes on pendingEmail and pendingMove prevent duplicate invitations. Acceptance and revocation clear both reservations. CompanyCampusEvent stores actor and action history with references and no passwords or activation secrets. There is no backfill or new login for existing schools. SchoolCampus.admin remains the primary pointer. Membership changes, assignment and invitation acceptance use MongoDB transactions. Preserve the event collection in backups because recorded handoffs also separate owner contact edits from transferred logins.

## Promotions v2.0.162

CompanyPromotion stores a unique code, fixed or percentage value, optional plan scope, IST eligibility interval, redemption cap, reserved and used counts, revision and archival state. SchoolSubscription.discount is optional. Invoice subdocuments and CompanySubscriptionEvent before/after states store snapshots. The subscription and promotion counters change in a transaction. No backfill or modification of old invoices is necessary. Plan deletion is blocked for referenced campaigns.

## Subscription add-ons v2.0.163

SchoolSubscription.addOns and the invoice addOns snapshot contain module keys and paise per term. SchoolSubscription.modulePeriods holds billed access intervals. A null end denotes a lifetime term. Adjacent intervals at the same rate can be merged. Expired periods may leave the access projection on subsequent payment. Invoice details remain unchanged. CompanySubscriptionEvent preserves the prior and new selections and the operator's reason. All fields are optional for historical records. No backfill is required.

## Storage v2.0.164

CompanyStorageFile stores a school, actor, source byte count, category and reservation state. Unique sparse indexes identify a stored URL or support attachment. Company totals aggregate this ledger. A school write serializes reservations, subscription changes and plan reductions. Customer ticket attachments and their byte charge commit together. Cloud operations run outside database transactions. Unknown outcomes hold capacity. This release creates no inferred inventory for legacy files. The ledger backup stores metadata only for remote objects. A provider backup and restore test is still required.

## v2.0.165 • CompanyRenewal

The subscription, trial or renewal kind and end timestamp identify each queue record. Stage stamps, request owner and invoice reference persist across scans. Added indexes for open and historical requests and subscription trial deadlines. The worker populates eligible records at runtime. No historical payment was rewritten.

## v2.0.166 • CompanyRefund and CompanyRefundDelivery

A unique request ID, a unique sparse provider ID, payment and invoice links, integer amount and status history keep refunds separate from existing payments. The order version serializes reservations without changing its business timestamp. Delivery IDs protect signed notifications against replay. In-flight requests retain the balance until a confirmed outcome. No historical invoice migration is required.

## v2.0.167 • CompanyExpense

Company expenses have a globally unique normalized payment reference, paid date, integer paise amount, category, payment method, vendor and purpose. Status, payment date and correction date support reporting. Version checks preserve concurrent edits. Draft changes keep prior values and an actor history. Discarded drafts and reversed postings remain available for audit. Existing school expenses and invoices are untouched.

## v2.0.168 • Tax and credit register

CompanyTaxProfile keeps a unique school and revision pair. SchoolSubscription.invoices.tax embeds the exact terms and paise breakdown in new invoices only. CompanyCreditRegister uses the invoice ID, optimistic concurrency and a unique sparse document-number index. The service checks duplicates within the same register. Original paid dates, amounts and tax snapshots remain untouched.

## v2.0.169 • Employee access

User.company stores the primary job, assigned roles, exceptions and effective grants. Existing employees keep their original stored access. CompanyRoleBook serializes catalog and assignment changes. CompanyTeamEvent records employee, actor, action, affected roles and prior and updated grants. Updates invalidate active tokens through the existing user version. Invitation tokens remain hashed in storage.

## v2.0.170 • Sales records

PlatformLead stores the actual conversion timestamp and document references in activity. CompanySalesDocument stores the private PDF. CompanySalesGoal stores monthly target and commission policy revisions. CompanyCommission uses a school ID primary key with unique lead and invoice references. No historical commission is generated. Payment terms and owner decisions remain recorded separately from invoices.

## v2.0.171 • Support rule and alert records

CompanyEscalationRule stores revision history and CompanySupportAlert uses the ticket ID as a unique key. One MongoDB transaction claims an overdue ticket and persists the alert alongside the first internal system event. Mail dispatch is outside the transaction. CompanyTicket has a first reply, escalation and deadline index. Existing attachments pass the same download check as new uploads.

## Communications v2.0.172

WhatsAppPreference records number-bound active consent, latest decision and inbound time. WhatsAppIncoming uses the provider message ID as a deduplication key and expires after 30 days. WhatsAppDelivery stores the school, parent, request kind, pending content, consent decision, outcome, provider ID when confirmed and status times. Pending content is removed on processing. A signed reply and its deduplication record share a transaction. Requires a replica set. No migration of unverified legacy phone data. Direct database access includes sensitive contact data, so restrict operator access and set retention before going live.

The recovery catalog now preserves single-field TTL settings. Indexes are rebuilt after row verification, then the restored catalog is compared against the original. Automated restore checks include the 2,592,000-second callback retention period.

## In-app announcements v2.0.173

Notification adds origin, school, version, author, archivedAt, archivedBy and failure fields, a template state and indexes for scheduled checks and audience lookups. User adds mutePlatformAnnouncements. Publication and receipt updates use MongoDB conditional writes. No records are deleted or automatically attached to a guessed school. Previously global company notices, direct recipient rows and school-specific admin alerts have explicit legacy read paths. Review ambiguous unscoped legacy notices separately before assigning a school. They stay out of the new management lists and worker.

## Integration check history v2.0.174

CompanyIntegrationCheck stores provider, actor, start time, elapsed milliseconds and an enumerated outcome with a generic explanation. A sparse unique running key serializes attempts per provider. The next list or check closes attempts interrupted for over one minute. The history has a 90-day TTL and provider/time index. No credentials or raw provider messages are stored.

## Worker history v2.0.175

CompanyWorkerRun records the worker name, start and end, duration and outcome. A seven-day TTL bounds retention. Worker failures are sampled without persisting raw error strings. CompanyIncident stores the affected worker, title, severity and ordered notes with actor and timestamp. A status and update time index supports the owner-only paginated list. Closure retains history.

## Company configuration v2.0.176

PlatformConfig gains revision, defaulting to zero for existing configurations. CompanySettingsRevision stores a unique revision number, actor, timestamp, changed field names and approved non-secret before and after values. The singleton and revision are written together on a MongoDB replica set. Reads have no initialization side effect. Existing plans and subscriptions are unchanged.

## School progression v2.0.177

Additive fields on Enquiry, Student, StudentPromotion and AcademicSession preserve requested class, final exits, old and new rolls, decision totals, results and year closure actor/date/target. Admission has an index on franchise and enquiry. Existing data is retained. Transactions require a replica set. New placements use the destination fee policy and exclude repeat admission charges for continuing students. No production migration or backfill ran.

## Exam publication v2.0.178

SchoolExam stores the publication time and actor. StudentMark stores the theory and practical parts, theory limit and grading scale alongside the existing total and subject threshold. A section is optional for a class with no active sections. Existing marks with only a total remain readable. The deployment needs no destructive migration.
