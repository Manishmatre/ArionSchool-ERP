# Launch blockers

See PROJECT_AUDIT.md for severity, evidence, dependencies and test expectations. This register is intentionally open.

- P0 • partial coverage of owner isolation, password change and live notifications. Audit remaining aggregate reports, file access, legacy role checks, background jobs, remaining suspension paths and account recovery via SMTP. Test socket delivery across multiple backend processes before scaling horizontally.
- P0 • school setup now uses transactions. Legacy tenant migration, multi-school family billing restrictions, plan entitlements and financial reconciliation remain open. Review invoice retries, payment webhooks, custom-domain verification and permanent erasure separately.
- P0 • attendance management confirmation, QR, filtering, date boundaries and teacher scope require regression checks. Student and parent access must use verified links.
- P0 • encrypted MongoDB restore passed in isolation. Production scheduling and off-site replication are not enabled. Key escrow, storage ACLs, retention, uploaded-file recovery, server roles, rollback, alert delivery and tested recovery at school scale remain open. See [database recovery](DATABASE_RECOVERY.md).
- P1 • duplicate route definitions, unsupported role fallbacks, large bundles, browser data warnings, lack of complete browser, accessibility and performance evidence.
- External • SMTP and Google sign-in, payment merchant sandbox, notifications, storage, domains, GPS and device acceptance remain unverified. Review consent, retention, children's data, processor terms, billing and incident handling with qualified reviewers before launch.

- Mobile • Android export and focused checks succeeded. Expo lint initially reported 85 errors and 47 warnings across the app. The two modified JavaScript files now pass targeted lint. A separate root-wide scan including Node build scripts returned 91 errors and 47 warnings. Triage the full backlog and dependency audit before shipping. Native iOS, Android and offline logout still require device verification.

- P0 • direct school enrollment and admission confirmation now share a transaction. School profile changes and deactivation now share the same campus lock. Transfers, CSV imports, enquiry conversion, promotion and year close now run under the school lock. Reconcile legacy profiles with missing or inconsistent yearly enrollments before closing a year. Legacy course enrollment and payments run after the school transaction and can fail separately. Review existing duplicate school codes and roll numbers and reconcile historical missing charges before rollout.
- P0 • direct creation returns a generated login to the creator once. Admission confirmation can create a new parent login with a distinct email and mobile. Existing family linkage, guardian verification, enforced initial password rotation and SMTP delivery still need acceptance. The admissions list now uses server pagination.
- P0 • calendar and class tests cover school owners and direct cross-school API requests. The platform academic picker, existing legacy records, teacher allocation and migrations across historical promotion records need separate browser verification.
- P0 • review ledger differences after class changes. A class correction preserves existing charges. Do not assume that a new class price is automatically applied. Legacy deactivations without the new marker need explicit login review. Attachments upload separately from profile writes. Verify private file handling and retry behavior with actual storage before release.

## Company-first release blockers

The portal uses real company records, but several business processes remain incomplete. See [company tracker](COMPANY_PORTAL_TRACKER.md). Financial posting is manual. Processor settlement, webhook verification, refunds, credit notes, tax, expenses, retries and full subscription state transitions remain open. The legacy assignment endpoint now shares the subscription transaction and rejects payment fields. Report paging and export are server-side but the current calculation reads projected records in memory. Run large-data tests before rollout. Dashboard refresh is polling, not streaming. Company employee roles use one template and explicit permissions. Custom role definitions, dual-role switching, automated invites, delivery monitoring and attachment scanning need further work.

## Company tenant operations v2.0.157

The school profile reports measured user, staff and student BSON bytes. File storage, separate branch entities and storage enforcement are outstanding. Integration status currently covers branding and recorded domain configuration. Additional provider diagnostics, application-wide entitlement coverage checks, a primary-administrator transfer procedure, assisted review of legacy staff records and production email delivery remain open. The school staff form now requires the operator to set or generate an initial password and share it privately. The platform invitation flow still requires manual link delivery.

## Company lifecycle v2.0.158

Cancellation is immediate. Restoration preserves the previous term. Scheduling end-of-term cancellation, collecting automatic renewals, reconciliation, failed attempts and retry, provider verification and auditable refunds are still open. The company actor history begins with changes made through the new billing services. Review [provider inputs](COMPANY_PROVIDER_CHECKLIST.md) before planning any staging deployment.

## Company payments v2.0.159

The previous manual-only flow now has an independent Razorpay adapter. Merchant account ID, merchant key ID, API secret and webhook secret are absent in this workspace. Gateway checkout and processor reconciliation require sandbox tests. The school help desk is the delivery channel for payment requests. An external checkout created before a contract change can still capture late and requires review. Unpersisted processor orders after a network or database failure must be checked in the merchant dashboard. No automated refund, credit note, dispute handling, tax computation or bank payout reconciliation is claimed. The order state report counts current open and failed orders, excluding superseded revisions.

## Report operations v2.0.160

Period matching rows still use application memory before paging and export. The worker limits each CSV to 32 MiB and compressed storage to 12 MiB. Test simultaneous large exports, file retention, database permissions and multi-process scheduling on staging infrastructure. Scheduled jobs use IST and download in the portal. Outbound delivery belongs to the communication phase.

## Campus administration v2.0.161

Groups intentionally retain separate tenant data and subscriptions. Reassignment currently covers school administrators. Staff, family and student transfers require their own linked-record workflows. Administrators deliver invitation links directly until verified messaging is available. Existing sessions must reauthenticate after handoff. Validate school login origins, invitation handling and historic school mappings in staging before migration. No live customer accounts were moved.

## Promotions v2.0.162

Codes are assigned by company billing staff. There is no customer self-service coupon entry. Eligible reservations retain the quoted discount until removed, cancelled or settled. Expiring a campaign stops new reservations. Reconcile unresolved orders before adjusting an existing quote. Live Razorpay acceptance is BLOCKED pending a dedicated merchant test account and signed staging callback endpoint. None of the four company merchant inputs were set in the local backend environment. The isolated ledger tests do not verify a provider charge.

## Add-on scope v2.0.163

This workflow supports negotiated whole-term module prices for individual paid INR subscriptions. Mid-period proration, prepaid credits and customer self-service changes are outside the verified path. A campus can use a module only during its paid dates and with the campus setting enabled. The full cross-role and mobile module access matrix still needs verification. No provider settlement has been tested.

## File metering v2.0.164

Scope begins at deployment with new files handled by the metered paths. Pre-existing Cloudinary objects, legacy local files, generated files stored directly in older database fields and derivatives need an ownership inventory and reconciliation. The available provider configuration is not identified as isolated staging. No external write or deletion was performed. Verify cloud upload, cleanup, multi-file compensation, interrupted reservations and off-site file restore with a dedicated account. Review ambiguous provider operations manually before releasing capacity. School help desk attachments are measured in the local replica set. File scanning is separate work.

## v2.0.165 • Renewal scope

Renewal requests and reminders work inside the applications. Scheduled debits, mandates and external notifications have no acceptance evidence. A company operator must handle failed attempts. Live Razorpay checkout and refund verification remain blocked until dedicated staging configuration is available.

## v2.0.166 • Provider acceptance

The local request ledger supports paid company gateway orders. Real merchant authorization, capture, refund submission, processed notification and reconciliation remain BLOCKED. External refunds without matching receipts, additional captures, unresolved orders and discrepancies require merchant review. A missing provider response keeps the reservation open. Existing gross revenue reports include original receipts. No amount is automatically deducted from the historical invoice and no tax credit is inferred.

## v2.0.167 • Company finance boundaries

The INR cash book is based on recorded payments, expenses and refund confirmations. Processor acceptance, settlement statements, external corrections, credit notes and GST treatment still require separate implementation or evidence. Confirm finance policy and tax identity before financial release.

## v2.0.168 • Tax and credit scope

The software checks GSTIN format only. Finance must independently confirm registration, supply rules, applicable rates, approved identifier series and rounding. The register records approved documents. Statutory generation, e-invoicing, returns, remittance and automatic application of credits are unverified. Existing invoices without a GST snapshot keep an unspecified breakdown.

## v2.0.169 • Employee invitations

The environment has no PLATFORM_ADMIN_URL and invitation email is disabled. No employee message was sent. Use an approved staging sender, HTTPS origin and test mailbox to verify SMTP acceptance and inbox receipt. The school employee account system is separate.

## v2.0.170 • Sales scope

Finance approval of the real commission policy and payroll payout remain open. A later credit or refund triggers a review flag and cannot automatically reverse a settled payout. Previously undated conversions do not receive backdated targets or commissions. PDF envelope checks and private downloads do not constitute malware scanning. Production attachment acceptance still needs a scanner.

## v2.0.171 • External support verification

No local ClamAV daemon is configured and email alerts are off. Production attachment uploads and downloads are blocked without a clean verdict. No positive scan, detection or real email delivery is claimed. The scanner integration currently covers company help and sales attachments. Other school uploads require their own acceptance evidence.

## Communications v2.0.172

Only local inbound validation and unavailable-channel behavior have been verified. Real provider connection, delivery callbacks, timeout reconciliation, external retry policy, number migration and multi-school provider mapping remain open. Interrupted submissions become unconfirmed to avoid resending blindly. Legacy in-app notice visibility needs separate tenant enforcement. Company email, push, SMS and cross-channel campaigns remain open.

## In-app announcements v2.0.173

The new in-app channel has independent publication and acknowledgement tracking. External provider campaigns, inbox delivery, approved message templates, consent policies across external channels and high-volume validation are still open. The inbox shows the latest 50 items. Earlier records with no trusted audience are retained for operator review. An administrator must review old schedules before any re-publication.

## Provider checks v2.0.174

The configured Cloudinary API answered a read-only ping. No storage workflow was exercised with remote assets. SMTP TLS/login verification returned 525 and PLATFORM_ADMIN_URL is absent. Resolve mail access and verify the company HTTPS origin before enabling invitation or support delivery. Dedicated company Razorpay sandbox, WhatsApp and ClamAV inputs remain unavailable. SMS and device push require a selected provider and controlled recipients.

## Monitoring v2.0.175

The operational view is local to the ERP and requires its API and database to be available. Independent uptime and outage alerts, external paging and load acceptance remain open. A successful worker check does not imply a delivered message or a settled invoice.

## Company settings v2.0.176

Google sign-up enforcement shares the registration check but needs a live OAuth acceptance test. Company timezone and invoice currency remain fixed at Asia/Kolkata and INR. The maintenance option is advisory. Verify DNS and certificates separately before changing deployment origins. The dedicated company payment preflight still exits 2 with four missing merchant inputs and no staging HTTPS origin.
