# ArionexTech company portal

## Sign in and assign access

Use the separate platform-admin site. The school ERP and company operations have different routes. Existing company super administrators sign in on /login. School administrators can follow the school support link to /help. School users do not receive a company session.

Open **Company team → Invite employee**. Enter the employee's name, email, department and designation. Choose a role template and check the individual permissions before creating the invitation. Use a secure private channel to deliver the link displayed once. The link expires in 48 hours. Automatic email delivery is not configured. The recipient sets a password on /activate and signs in through /login.

- Use Edit for department, designation, role or permission changes. Each change ends the employee's existing sessions.
- Use Deactivate to end access and invalidate pending invitations. Reinvite generates a new single-use link. The employee must activate it to regain access. Activity shows the most recent 50 recorded actions and logins.
- The operations, sales, finance, technical, support and auditor templates set initial permissions. Company administration, including team management, is reserved to super administrators. The reports permission includes cross-school financial and aggregate usage exports. Grant it only to trusted staff.
- Sales and support view permissions cover assigned records. All-records permission expands visibility to all records in that area. Editing or responding requires the corresponding write permission. Assigning work requires both edit and all-records permissions. An employee cannot use the company account to open school ERP records.

## Business activity

The company dashboard refreshes every 30 seconds while visible. Choose the starting and ending days in India time and apply the dates. The period covers up to 366 calendar days. Current campus counts, current plan prices and upcoming renewals remain snapshots. Click a metric with report access to inspect its underlying records. Search before exporting to limit the CSV to the intended records. Export includes all matching pages.

Collected revenue uses positive paid INR invoices excluding waivers. It does not constitute an audited profit or net-refund statement. MRR divides active quarterly prices by three and annual prices by twelve. ARR uses the unrounded monthly sum multiplied by twelve. Trials, expired periods, suspended schools and lifetime plans contribute no recurring amount. Older paid invoices without an explicit classification are treated as initial for the first payment and renewals thereafter. Historical trial conversion cannot be inferred reliably. Storage on the dashboard measures MongoDB allocated collection and index bytes. It excludes external file storage.

## Onboard and bill a school

Use **School Onboarding Leads** to capture or convert an enquiry. Use **Sales pipeline** to assign work to an active salesperson. Open a lead to record calls, meetings, demonstrations, quoted amounts and follow-up dates. The due filter returns pending contacts. A sales stage cannot create a school. Use the onboarding form to confirm campus details, administrator, subscription and school year.

In **Billing & Invoices**, verify settlement outside the portal before recording a payment. Choose the payment method, enter the confirmed manual settlement reference and confirm. A payment covers one period at the plan price. A paid trial starts its first paid period on the payment date. Current paid plans extend from the later of the current end or the payment date. Repeating an identical payment reference returns the original invoice. A conflicting reference requires reconciliation. Manual posting cannot declare a Razorpay payment or use a reserved PAY_ reference.

## Support

School administrators sign in at /help to open a categorized ticket, follow up and rate a resolution. Company support managers use **Customer support** to open a case for a school or assign an existing ticket. Administrators configure first-response targets in hours, applied to new tickets. An escalation shortens the deadline if necessary. A school-visible reply is required before resolution. A new public reply reopens a resolved conversation.

Use **Internal note** for staff-only discussions. The message and its attachment remain private to authorized support staff. The attachment limit is one PDF, PNG or JPEG up to 3 MiB per message. Do not upload secrets or unnecessary student information. The server checks supported signatures and access, but production malware scanning is still required. When another operator changes a ticket, refresh and review the conversation before resubmitting.

## Health and recovery

The health page shows the current API process, a measured database ping and MongoDB storage. A failed or unavailable check needs operator investigation. See [recovery procedures](DATABASE_RECOVERY.md) for the separate encrypted backup worker and restore checks. Production alerts, off-site replication and external-provider testing remain pending.

## Review school details and access

1. Open **Schools & Tenants**. Search by code or name and click the school name. Check the board, affiliation, registered address, owner contact and primary administrator against your source records.
2. Enter the basis of your review without adding identity documents or secrets. Choose **Verify school**. Use **Withdraw verification** with a reason to reverse your decision. When registration details change, review the new details before verifying again. Review is an internal operator decision, independent of domain checks and school activation.
3. **Subscription** and **Billing** link to the school's records. **Usage** measures active staff and students, account counts and BSON bytes from three collections. This measure excludes file uploads. See Tracked file storage on the same tab for new managed files. **Campuses** shows the registered campus, its academic sessions and linked branches.
4. **Users** shows the campus leadership, assignments, invitations and a link to the leadership directory. The primary administrator must stay assigned and active. **Activity** and **Support** show the latest 25 events and tickets. Click a ticket to open the conversation. **Integrations** shows recorded domain and branding configuration.
5. **Settings** changes only the selected school. The sliders shortcut in the directory opens the same settings. A disabled checkbox marked **Excluded by plan** requires a plan change.

## Manage a plan

Use **Subscription Plans** and select **Create Pricing Plan** or the edit icon. Set the cycle, price in INR, capacities, trial days and included modules. A zero student or staff limit means unlimited. Feature descriptions are display text. The checkboxes control access. A plan change affects each assigned school on its next API request. Clearing all modules blocks all twelve optional module groups. A more permissive plan preserves previous school-level exclusions.

Clear **Active & Available** to archive, then save. Restore with the same setting. Existing assignments keep access under their contract. Create a separate plan for a new billing cycle when schools are already subscribed. To lower a capacity below current use, first address the affected school's active records.

An administrator adding school staff enters or generates an initial password and shares it through a private channel. Save it before submitting the form. A configured SMTP welcome message contains the sign-in link only. Staff creation and reactivation reserve capacity before enabling the login. A rejected hire leaves no partial account.

## Cancel, restore or extend a subscription

In **Billing & Invoices**, locate the school. An owner can edit the grace period using whole days from 0 to 365. A term in grace shows the precise access deadline. With zero grace, the school loses access when its term ends. Automatic renewal opens a request during the last 30 days. No charge is attempted.

**Cancel subscription** ends access immediately. Check the school name and enter the decision reason before confirming. This turns off automatic renewal, preserves all invoices and leaves the campus record intact. Use **Restore subscription** with a reason to reopen the original term. An expired term still needs renewal. A previously suspended subscription remains suspended. Recheck the renewal preference after restoration. Neither decision issues a refund or adds time.

Review the last 25 change events from **Schools & Tenants → school name → Subscription**. The log shows who acted, the recorded statuses and the reason or invoice reference. There is no fabricated history for changes before tracking began.

## Request an online company payment

1. Configure a dedicated company merchant in staging using the [provider checklist](COMPANY_PROVIDER_CHECKLIST.md). If merchant settings are missing, **Payment orders** explains why online payment is unavailable.
2. In **Billing & Invoices**, find the subscription and choose **Request online payment**. Confirm the school and INR price. The request becomes available to the school administrator. No email or automatic charge occurs. Repeating the request for the same subscription revision returns the existing open order.
3. The school owner or administrator signs in at **/help**. Check the plan, order and price. Use **Pay subscription** to open Razorpay. If the last attempt failed, use **Retry payment** on the same order after confirming no debit occurred. For an uncertain transaction, contact billing before paying again.
4. The finance team checks **Payment orders**. Use **Reconcile** to fetch the order payments from Razorpay. Pending or authorized attempts cannot extend access. Once the server verifies capture, the ledger shows the invoice number. The payment is posted at the server processing time.
5. If the amount, school contract or currency has changed, a capture goes to review. Compare the order ID and payment ID with the merchant dashboard. Keep the case open for a documented refund or correction. No automatic reversal is performed. Avoid changing plan terms with an order outstanding.

## Scheduled company reports

In Reports, select a report and open Schedules. Company administrators have access. For an employee, grant both Reports and report scheduling. Choose a name, filter and time in IST. The period follows the scheduled day. For example, yesterday means the last complete local day. Snapshot reports use data at generation time. Day 31 runs on the last available day of shorter months.

Save, edit, pause or resume the schedule. Run now makes a separate copy without moving the regular time. Open History to filter by schedule or use Run history to see every permitted job. Download a ready CSV within 30 days. Only the owner and company administrators have access. Removing a schedule stops future scheduling and keeps its history.

For a failed run, read the reason. Restore any revoked access before retrying and resume the schedule separately. Retry uses the original period and reads the current ledger. A failed retry has its own entry. To reduce an oversized export, narrow the period or search and run the edited schedule. The worker checks every 30 seconds while the API is running. Files stay in the portal. There is no automatic email delivery.

## Campuses and leadership

Open Schools and choose the main school. Under Campuses, look up an existing school by its exact code. Check the name and city before linking. Each group uses one slot for the main campus and one per linked branch. Only the main campus can link or detach. Each school retains its existing subscription, address, school code, settings and data. Open Settings or Administrators on the correct campus to change access. Detaching revokes pending moves involving that branch.

Under Users, enter the new administrator's name and a fresh login email. Copy the private activation link and share it securely with the verified recipient. It can be used once within 48 hours. Replace link invalidates the earlier one. Revoke cancels the invitation. The recipient sets a password, then uses the school sign-in link. Set VITE_ERP_APP_URL to the school web origin when building the console for staging.

To transfer primary access, select another active school administrator at that campus and confirm. By default the outgoing account is disabled. Select Keep the previous administrator active only if continued access is intended. Both users must sign in again. Their roles and permissions remain with their accounts. Future school contact edits leave the transferred login unchanged.

To move an active secondary school administrator to another linked campus, use Assignment from the source campus Users tab. Select a destination and supply a different login email. If the user is primary, transfer that responsibility first. The old account stays active until the new invitation is accepted. Activation disables it and creates a separate destination account with the school administrator role. It copies no custom grants or student links. Review Campus and access history on both schools. Use the company directory to change leadership roles within the same school.

## Promotional codes

In Billing & Invoices, open Promotions. Company administrators can create and edit a percentage or fixed INR discount for one plan or all INR plans. Give it a unique code, an inclusive date range in India and a maximum number of uses. Codes cannot be renamed or reused after archiving. Search by code and use Archived only to inspect retired campaigns.

In Subscriptions, find the school and choose Apply code. A billing writer can reserve one discount against the next invoice. The next amount is shown before payment. Remove discount releases a reservation. A reservation holds a slot until removed, cancelled or settled. Closing or editing the campaign leaves that commitment in place. The same school can redeem the same code only once. Discounts must leave a positive payment. A current outstanding provider order must be resolved before changing the reservation.

Verify the actual amount received before recording a manual payment. An invoice records the original terms and the discounted amount. Revenue reports use the amount actually posted. The discount does not permanently change subscription pricing or estimated recurring revenue.

## Module add-ons

In Schools & Tenants, open a school and choose Subscription. For a paid INR plan with excluded modules, check the modules the school has agreed to purchase. Enter each agreed price in INR per plan period and a reason or agreement reference. Review the next amount before saving. Clear a checkbox and save to remove the charge from future invoices. The next payment includes the selected extras. A promotion reduces only the base price.

A saved selection alone never grants access. Posting the matching invoice gives the campus the module from the billed start until the exclusive end of the paid term. For advance renewals this may be a future date. Paid periods are shown on Subscription. The campus Settings switch, subscription status and user role still apply. Removing an upcoming charge preserves access for time already paid. To change plans or include that module in the base plan, first clear the corresponding upcoming charges. Use Billing and the invoice ledger to review historic prices.

## Tracked file storage

Open Schools & Tenants, choose the school and open Usage. Tracked file storage measures original source bytes for new files handled by the school upload pipeline, generated files and school-submitted support attachments. The plan limit uses decimal GB. Company support notes and replies are excluded. Database record size is displayed separately.

Available capacity includes deductions for pending reservations. Interrupted reservations older than 15 minutes appear under Needs reconciliation. Ambiguous provider responses retain capacity. Confirm whether the remote object exists before releasing any unresolved reservation. A successful managed removal releases the recorded bytes. Data that predates metering, untracked legacy files and provider transformations are excluded. Establish a verified baseline inventory before enforcing a contracted quota against older schools.

## Renewal desk

Use **Billing & Invoices** and open the renewals queue. Run the check to refresh due subscriptions now or allow the 15-minute check to run. Review failed or mismatched amounts before opening an order. A school administrator can review the current term in Help and request renewal. Check the settled filter for the final amount and invoice after posting. Closed terms include cancellations.

## Reviewing refunds

Go to **Billing & Invoices → Payment orders → Review refunds**. Check the school, invoice and available balance. Enter a rupee amount and reason to reserve it. In **Refunds**, filter requests and open **Request history**. Withdraw a request while it awaits approval. Finance staff cannot submit it to the processor.

With a configured test merchant the owner can confirm **Submit test refund**. Check the merchant receipt and status after a timeout. **Check refund status** searches by the same receipt if the provider ID has yet to arrive. Retry only the same request after checking the merchant dashboard. Keep unexpected captures and amount differences for manual review. The original subscription and paid invoice stay in the ledger.

## Company finance

Open **Company finance → Expenses** and choose **New expense**. Use the original payment reference, date, amount and payee. Select the category and method, describe the business purpose and save a draft. Edit or discard a draft from the row. Post only after checking the payment. A posted entry is locked. The owner can reverse it with an explanation. Review **Expense history** for prior values.

In **Cash book**, choose dates in IST and apply them. Filter by entry type or search for the school, payee, reference, description or category. The totals include all matching pages. **Export cash book** downloads the same selection with separate inflow and outflow columns. Use **Billing & Invoices** for the original payment and refund records.

## Subscription GST settings and credits

In **Billing & Invoices → Subscriptions**, open **GST settings** on the relevant paid plan. An owner can enable inclusive tax, supply the approved seller and recipient details, place of supply code, service accounting code, total percentage and components, then enter the approval reference. Confirm the recipient address before saving. Uncheck the setting and record a reason to disable it for future invoices. The existing amount already includes any configured tax.

Open **Invoices Ledger → Tax and credit notes** to inspect a posted invoice. Record an approved document number, date, amount and reason. Use the original number once. An owner can void the latest active entry with a reason. Download **Export credit history** to review current and voided entries in paise. Check the separate payment ledger before initiating any cash refund.

## Employee roles

In **Company team** choose **New role** to define permissions or **Edit role** to revise a role. Review the number of affected employees. A saved update signs them out, including employees who have individual exceptions. Reassign users before deleting a role. **Recent role changes** shows the operator and permission history.

In **Invite employee** or **Edit**, select the primary template and optional additional roles. Selecting roles restores their combined defaults. Adjust the effective permissions after selecting roles and check them before saving. **Activity** lists employee changes and recent requests. Reinviting invalidates earlier links. The link expires after 48 hours and works once. Treat it as private even after the email server accepts a message.

## Sales performance

From **Sales pipeline**, open **Targets and commissions**. Select the IST month and either the whole team or an active salesperson. Supply a school conversion target, commission percentage and approval reference. Individual rates override the team rate. Enter zero to stop new accruals for the selected scope. A conversion during a trial counts toward the school target. Only the first qualifying paid invoice generates an incentive, based on gross INR after discount including tax.

Use the status filter to review commissions. Decisions require the owner, confirmation and a reason. Check flagged credits or refunds separately. Approval does not initiate a payout. Return to the pipeline to assign leads and attach a proposal, quotation or agreement as a PDF up to 3 MiB. Open a document from the lead history.

## Support automation

In **Customer support**, set first response targets for new tickets. Under **Automatic escalation**, enable the rule, select an active agent, enter a delay from 0 to 1,440 minutes after the deadline and save. Email is optional. Use **Check overdue tickets** to run a check now. The worker processes up to 100 tickets each minute. Filter by **Escalated** to inspect the assignment, internal event and email status. If the destination has lost support access, choose a new agent. Confirm uncertain email attempts before retrying.

## School communications v2.0.172

Open School communications and check WhatsApp status. Registered parents must send START to a configured school line. A recent inbound conversation is also required. STOP or UNSUBSCRIBE opts out. Use Refresh status to inspect outcomes. Queued means waiting for processing, accepted means a provider request ID was received and delivered or read requires a signed receipt. Investigate unconfirmed items with the provider before resending. The meeting scheduler remains available independently.

## In-app announcement workflow v2.0.173

In Company → System & Broadcasts, select school administrators, students or all school users. Save a template for later use, or choose a local date and time to schedule publication. Leave the date empty to publish now. The worker checks every minute. Refresh history to verify publication. Use Review and retry for failed items. Archive hides an item from inboxes, cancels any outstanding schedule and retains the record for review. A copy is independent of the original.

School administrators can open Notifications → Manage school notices to prepare a draft, edit, schedule, publish and remove local notices. Company messages can be muted individually from the personal inbox. School notices, personal exam results and administrator-only exam alerts stay separate. Mark read and Mark all read record explicit acknowledgements.

## Integration checks v2.0.174

Open Integrations as company owner. Search by service or filter by configuration. Missing variable names refer to the server or deployment secret manager. Apply changes on the server and restart the API. Refresh status, then choose Test connection or Check again. Previous checks are dated and may predate configuration changes. A blocked result means no connection was attempted. If a check was interrupted, refresh after a minute and retry. Company payment checks require dedicated non-production test keys. No credential entry is accepted in the browser.

## System health v2.0.175

Open System health to review the most recent database measurements and worker checks. Queue counts show pending records, including future scheduled notices. Errors show records in the listed problem states updated within 24 hours. Unknown means no sample has been recorded. Stale means the last sample is over five minutes old, or 32 minutes for the renewal worker. Disabled indicates an unconfigured WhatsApp channel. Worker samples refresh every minute. Open a worker's details for previous checks and its related workspace. Retry only after checking the prior outcome.

Owners can open a warning or critical incident with a short note. Acknowledge it before resolving it. Record verification in the resolution note and use the status filter to find it later. Omit credentials and student details. Incident closure records operator action independently of worker state.

## Company configuration v2.0.176

Open System & Broadcasts to edit public product and support details, school registration and the maintenance advisory. Save company settings, then check Recent settings changes. A stale revision requires reloading before making another change. Reload settings replaces edits on screen. The advisory appears in the school web app within a minute and leaves access available. Disabling public registration closes new student and parent sign-up, including first-time Google sign-up. Existing accounts can continue signing in.

New subscription plans start with the default trial days and can override that value. Use zero for no trial. Gateway mode, currency and reporting time zone show the active rules. Change gateway credentials through authorized server configuration. Hostname edits do not update DNS or certificates.
