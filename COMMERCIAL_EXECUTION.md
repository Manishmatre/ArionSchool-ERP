# ArionSchool commercial execution record

## Company release checkpoint v2.0.176

**Release on hold.** Seventeen implementation versions follow the verified v2.0.159 baseline. See the version entries below for the changes, failure investigations, reruns and recovery evidence.

| Measure | Evidence and limits |
| --- | --- |
| Development | Company dashboard and reporting, branches, licensing, finance, access, CRM, support, communication, integration checks, operations and configuration have implementation checkpoints. External campaigns and provider-dependent flows remain open. |
| Functional verification | Production web clients ran against the API and disposable MongoDB. Tested workflows include lead conversion through school login, sales, finance, role changes, escalation, scoped publication, consent, history, incidents and registration settings. No native device or complete academic lifecycle acceptance is claimed. |
| Automated tests | 147/147 tests passed with no skips. Recovery restored 131 collections and 1,398 documents. See the final verification table below. Line and branch coverage percentages were not measured. |
| Security verification | Targeted authorization, callback signature, replay, school isolation, session, secret redaction and file-policy checks ran. Independent review and broader role and tenant testing remain open. |
| Commercial acceptance | Two of 18 criteria have acceptance evidence. See [the full release checklist](RELEASE_READINESS.md). |
| External systems | Cloudinary ping passed. SMTP verification returned 525. Company Razorpay sandbox credentials and origin, WhatsApp settings, scanner, controlled email and push recipients, staging assets and DNS are outstanding. See [the provider checklist](COMPANY_PROVIDER_CHECKLIST.md). |

### Next acceptance work

First run the dedicated company Razorpay sandbox through real checkout, signed capture, failure, replay, refund and reconciliation. Record redacted provider IDs and compare the invoice, subscription period and refund balance. No production deployment is authorized. Complete provider and school acceptance in the order defined by the company-first directive. The first school lifecycle task is enquiry conversion through admission, enrollment, transfer and promotion. Mobile, independent security review, load acceptance and infrastructure recovery still require separate verification.

### Implementation references

- [Company feature status](COMPANY_PORTAL_TRACKER.md), [operator workflows](COMPANY_ADMIN_GUIDE.md) and [known issues](KNOWN_ISSUES.md)
- [API changes](API_AUDIT.md), [database changes](DATABASE_AUDIT.md), [recovery procedure](DATABASE_RECOVERY.md) and [test evidence](TESTING_STRATEGY.md)

## Verified baseline on 19 December 2026

The company portal remains first. Work started from clean main at 88dad70. GitHub main matched that SHA. The application version, both web manifests and the backend manifest reported 2.0.159. The release checklist still records 2 of 18 gates. This count measures release evidence only.

The baseline checks ran before implementation on Windows with Node 22.19.0, MongoDB 7.0.24 and headless Chrome. Both npm run build commands exited 0 in platform-admin (11.68 s) and frontend (36.23 s). In backend the isolated-check.js --recovery run with ARION_BROWSER_TEST enabled passed 89/89 tests with zero skips in 81.51 s, including school and company browser workflows with empty error lists. Recovery rebuilt 103 collections and 451 documents, then checked sign-in, school, class, student and fee balance through the restored API. No customer database or live provider was used.

The first implementation target is report scheduling, history, failures and query cost. Track results per milestone. The school, mobile, infrastructure and release phases remain subject to the company-first order in the directive.

[Company tracker](COMPANY_PORTAL_TRACKER.md) · [Known issues](KNOWN_ISSUES.md) · [Release checklist](RELEASE_READINESS.md) · [Test strategy](TESTING_STRATEGY.md)

## Dashboard and scheduled reporting v2.0.160

The owner can configure recurring exports and authorized employees can operate their own schedules. The API worker persists jobs before claiming them. It catches up in batches of 20, flags interrupted runs after 15 minutes and pauses a schedule if the owner loses access. Retry keeps the prior run. The ledger groups dashboard totals in MongoDB and restricts detail queries to selected data. Historical classification uses the earliest eligible payment before date filtering.

### Report benchmark

Run node scripts/isolated-check.js scripts/report-performance.js from backend with the local MongoDB binary. The test refuses a nonempty school or subscription collection and requires a disposable loopback database. Three service timings per report on the same machine and fixture design gave the medians below in milliseconds. This measures single requests. No concurrent load guarantee follows from these timings.

| Report | v2.0.159 at 88dad70 | v2.0.160 |
|---|---:|---:|
| Dashboard | 1094 | 848 |
| Schools | 672 | 192 |
| Renewals | 478 | 318 |
| Revenue | 441 | 316 |
| Leads with no matches | 384 | 2 |

Both versions passed the benchmark assertions across 2,000 schools and 40,000 invoices. The two-day range contained 4,000 renewals and INR 493,800. Historical paid revenue was INR 4,938,000. Estimated monthly and annual recurring revenue equaled INR 82,300 and INR 987,600. An intermediate aggregation was slower and another iteration failed the totals test. Restricting detail projection and correcting the expression variables resolved both. Local logs are scaleBase159.log and scale160f.log in backend/logs.

### Verification of v2.0.160

On Windows with Node 22.19.0, Chrome and disposable MongoDB 7.0.24, both npm run build commands passed. The backend isolated-check.js --recovery suite with ARION_BROWSER_TEST enabled passed 92/92 with zero skips in 98.94 s. Both browser error lists were empty. The restored API verified login, school, class, student and fee balance after recovering 106 collections and 496 documents in 11.32 s through API confirmation.

| Check | Expected | Observed |
|---|---|---|
| reportSchedules.test.js | IST boundaries, single scheduled occurrence under contention, owner-only access with administrator override, expiry, revocation and retry | Passed. Two workers produced one run. Peers received 404, readers 403, expired file 410, repeat retry 409. Interrupted jobs marked failed |
| Ledger dates and ties | Count historical renewals and exclude future and waived charges | Passed for equal timestamps, IST midnight, failed and pending entries |
| sessionBrowser.test.js | Author, reload, edit, pause, resume, run, inspect the CSV and delete the schedule | Passed after fixing the dropdown label. The downloaded file contained the provisioned school code |
| scripts/report-performance.js | Reconcile 40,000 invoices and compare service timings against 88dad70 | Passed separately. See the benchmark in COMMERCIAL_EXECUTION.md |

Local evidence in backend/logs includes all160.log, reportsChrome160bbuild.log, school160.log and scale160f.log. The local performance sample excludes concurrent traffic. Production restore and off-site backup remain open.

Scheduled reports, run history, retries, dashboard calculations and filtered reports passed the local checks. Both web builds passed, 92/92 tests passed with zero skips, and the isolated restore recovered 106 collections. Commercial release stays on hold at 2/18 gates. Next address campus grouping and administrator handoff.

## Company school management v2.0.161

Campus grouping, branch settings, invitation issuance, activation, primary transfer and secondary administrator reassignment now use existing school profiles. An explicit confirmation controls whether the outgoing primary keeps access. Cross-campus moves require a fresh identity. The former login and all its school records remain at the source. CompanyBranch, CompanyCampusInvitation and CompanyCampusEvent record ownership, invitation lifecycle and access decisions. Grouping enforces maximum campuses on linking, plan edits and subscription reassignment.

The first directory regression exposed a transaction return-value assumption in the installed database driver. Responses now explicitly retain the created or edited account. The report worker uses the same correction for multiple due slots. The first Chrome run reached primary transfer and failed while selecting a reassignment. Explicit select labels corrected this. Serving Inter from the console build removed external font requests during activation.

### Verification of v2.0.161

Windows, Node 22.19.0, Chrome and disposable MongoDB 7.0.24. The school production build passed in 47.25 s and the company console in 11.49 s. The first 95-test pass identified unsupported partial indexes during backup. Replacing these with unique sparse reservations preserved the recovery contract. The complete isolated-check.js --recovery rerun passed 95/95 in 167.51 s with zero skips. Recovery verified API login, school, class, student and fee balance for 109 collections and 638 documents in 15.05 s through the API.

| Check | Expected | Observed |
|---|---|---|
| companyCampus.test.js | Last slot can be claimed once. Nested groups and quota reductions are rejected | Passed. Simultaneous requests returned 200 and 409. Plan edit and reassignment below usage returned 409 |
| Invitations and leadership | No cross-tenant handoff, stale resets, replay or inactive sessions. Preserve grants locally | Passed. Concurrent activation returned 200 and 400. Old sessions returned 401, new logins succeeded, the new tenant received no copied grants. Pagination, revocation, expiry and detach also passed |
| sessionBrowser.test.js | Provision, link, save branch settings, invite, activate, transfer, reassign and detach through the portal | Passed with empty error lists on campus, console and school journeys. Changing branch transport access preserved the main campus setting |
| reportSchedules.test.js | One worker pass catches up three missed weekly runs | Passed alongside the existing two-worker contention test |

Local evidence in backend/logs includes school161.log, branch161bbuild.log, branch161b.log and all161b.log. This verifies local software workflows. Real invitation delivery and production tenant migration remain unverified.

Company administrators can group existing campuses, manage independent settings, invite and reassign school administrators and transfer primary access. Both clients built. 95/95 tests passed without skips and the restore recovered 109 collections. Next implement subscription promotions. Commercial acceptance remains 2/18.

## Subscription promotions v2.0.162

The console supports campaign setup, editing, search, archiving and per-school reservations. Campaign eligibility uses inclusive IST days. A transaction serializes reservations on each code and each subscription. Percentage arithmetic uses integer basis points and half-up rounding to paise. The reservation stores the agreed price separately from subsequent campaign edits. A cancellation releases a slot. Confirmed invoice posting redeems one slot and records its terms. The company gateway uses the same amount for order creation and validation. Provider acceptance remains BLOCKED.

### Verification of v2.0.162

Windows, Node 22.19.0, Chrome and isolated MongoDB 7.0.24. Production builds passed in 66 s for school and 18.91 s for company. The isolated-check.js --recovery run passed 97/97 in 132.08 s, zero skips and empty school, company and campus browser error lists. Recovered 110 collections and 706 documents and verified the restored school API through fee balance in 12.47 s.

| Check | Expected | Observed |
|---|---|---|
| companyPromotions.test.js | Round to paise, reject invalid campaigns and guard plan scope | Passed for percentage and fixed amounts, restricted roles, wrong plans, closed offers, date and limit validation, search and archive |
| Concurrent reservation and ledger | One final slot, stable price under edits, no duplicate invoice, release on cancellation | Passed. Two schools returned 200 and 409. INR 999.95 less 10% posted INR 899.95 with a single use even after replay. Report matched the invoice |
| sessionBrowser.test.js | Create, edit, reserve, release, reapply, record and archive a code | Passed. The console displayed INR 1,080 due on an INR 1,200 plan. The invoice recorded INR 120 off. The campaign showed one use after posting |

Local logs include promo162.log, promoUI162.log, promoUI162build.log, school162.log and all162.log. This verified manual ledger posting in the isolated application. No merchant payment was executed.

Single-invoice promotions, limits, cancellation and immutable invoice terms passed local verification. Both production builds passed. All 97 tests passed with zero skips. Restore verified 110 collections. Next implement subscription add-ons. Live Razorpay verification remains BLOCKED. Commercial acceptance stays at 2/18.

## Subscription module add-ons v2.0.163

The company administrator can maintain a school's upcoming module charges with an agreement reference. Shared billing computes the price after the base plan discount plus additional modules. Invoice posting stores item prices and paid access intervals. School API checks use the paid period and campus switch. Upcoming changes affect recurring estimates and leave past payments untouched. Plans cannot include a module that would also be charged separately on a pending subscription.

### Verification of v2.0.163

Windows, Node 22.19.0, Chrome and a disposable MongoDB 7.0.24 replica set. The school build took 50.55 s, company 12.30 s. The isolated-check.js --recovery run passed 99/99 in 147.07 s with zero skips. All three Chrome error lists were empty. A fresh database recovered 110 collections and 755 documents with restored API confirmation in 14.14 s.

| Check | Expected | Observed |
|---|---|---|
| companyAddOns.test.js | Exact access boundaries, campus isolation, no access from a draft or incorrect payment | Passed. Fees stayed blocked until posting. Another school stayed blocked. Cancellation and campus switches revoked access and restoration respected the existing paid term |
| Pricing and history | Percentage applies to the base price, module price retained on the invoice, next charges editable | Passed. INR 800 less 10% plus INR 45.25 posted INR 765.25. Recurring estimate INR 845.25. Several subsequent edits preserved the invoice |
| sessionBrowser.test.js | Save module selection, reload, post, view paid interval and remove from next term | Passed. The UI showed INR 799.25, recorded the INR 99.25 add-on and returned the next invoice to INR 700 while displaying the paid interval |

Local evidence includes extras163.log, school163.log, all163build.log and all163.log. Only manual invoice posting was verified. Gateway acceptance remains blocked.

Per-school module pricing, paid term access, company ledger and school permission checks passed locally. Both web builds and 99/99 tests passed without skips. Recovery verified 110 collections. Next implement file usage and quota enforcement. Commercial acceptance remains 2/18.

## Tracked school storage v2.0.164

The company Usage tab now separates source bytes, provider reservations, uncertain operations and database records. School authentication supplies the tenant identity. Help desk attachments and ledger entries use a shared transaction. The managed cloud path reserves before upload, records confirmed uploads and releases confirmed removals. Older reservations and unknown outcomes retain capacity for reconciliation. No hosted storage or production school was changed. A source inventory and staging provider verification remain open.

### Verification of v2.0.164

The local Windows run used Node 22.19.0, disposable MongoDB 7.0.24 and Chrome. Company production build passed in 13.43 s and school in 51.15 s. The isolated-check.js --recovery run passed 101/101 in 144.08 s with no skips or browser errors. Restore verified 111 collections and 782 documents through the restored API in 16.44 s.

| Check | Expected | Observed |
|---|---|---|
| companyStorage.test.js | Claim last available bytes once. No partial ticket. Protect the other school. Reject quota reductions | Passed. Two simultaneous school attachments with one slot returned 201 and 413. Exactly one ticket was stored. The other tenant retained its own allowance. Both downgrade paths returned 409 |
| Provider boundaries | Reject over-quota multipart before network, release confirmed non-uploads and flag old reservations | Passed. Profile upload returned 413. The missing-configuration path retained zero reserved bytes. A 16-minute hold remained allocated for review |
| sessionBrowser.test.js | Upload an actual PNG through school help, download identical bytes and see the persisted company meter | Passed after reload. School, company and campus errors were empty |

Local logs include storage164.log, usageUI164.log, all164-platform-admin.log, all164-frontend.log and all164.log. The isolation harness clears Cloudinary credentials. No external storage account was used.

Both builds and 101/101 tests passed with no skips. Restore verified 111 collections. School attachment accounting and quota rejection passed locally. Cloud upload completion, deletion, recovery and legacy inventory remain unverified. Next implement renewal preparation and reminders. Commercial acceptance stays at 2/18.

## Subscription renewal requests v2.0.165

Company billing can scan for due terms and open each school from a filtered queue. The background worker checks on startup and every 15 minutes. In-app notices cover 30 days, 7 days, 1 day, grace and overdue. Trial, automatic and school-requested renewals share one record per term. Eligibility, add-ons and discounts are checked against the current subscription. Only a recorded settlement closes the request with an invoice. This does not authorize automatic debits or email delivery.

### Verification of v2.0.165

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Company production build passed in 14.14 s and school in 60 s. Isolated regression passed 104/104 in 190.31 s with no skips. Backup restored 112 collections and 824 documents with a successful API check in 19.14 s.

| Check | Expected | Observed |
|---|---|---|
| companyRenewals.test.js | One request per eligible term, exact notice and grace boundaries, access control and cancellation | Passed including concurrent manual requests, restoration and repeated scans |
| sessionBrowser.test.js | Scan a trial, view the school notice, apply the coupon and settle at the net amount | Initial failure on the original price was corrected. The focused rerun and full Chrome suite showed ₹1,080, no browser errors |
| companySandboxCheck.test.js and check:company-sandbox | Reject absent or shared settings and unsafe staging inputs, keep values private | Passed. The actual environment lacks four dedicated merchant values and a public staging origin. No network call was made |

Local logs include renew165.log, renewUI165b.log, renewUI165build.log, school165.log and all165.log.

Both builds and 104/104 tests passed with no skips. Restore verified 112 collections. In-app reminders, school requests, automatic requests and manual settlement passed locally. Live Razorpay verification is BLOCKED. Next implement refund initiation, tracking and reconciliation. Commercial acceptance remains 2/18.

## Company refunds v2.0.166

A finance operator can request a full or partial refund on a paid company order, review the held amount and withdraw before submission. The ledger rechecks the receipt, school and invoice, and permits a single open request per payment. A requester receives the original request on an identical retry. Only the owner may submit to a configured test merchant. The server first compares provider and local payment totals. The original request ID determines a stable receipt and idempotency header. Uncertain submissions hold the reservation while the operator checks for the original receipt. Signed provider events and authenticated status lookups share the same state checks.

No live order, payment or refund was performed. Refunds made separately in a merchant dashboard are outside this automated matching workflow. Original transactions, access and invoice totals are preserved. Production submissions remain disabled.

### Verification of v2.0.166

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. School production build passed in 59.09 s. Console production build passed in 15.28 s. The isolated regression passed 106/106 tests in 169.72 s with no skips. Recovery restored 114 collections and 857 documents through the restored API in 18.94 s.

| Check | Expected | Observed |
|---|---|---|
| companyPortalHttp.test.js | Reject school access, excess, conflicting, parallel and stale operations. Preserve the invoice | Passed. The race returned 201 and 409. The original key replayed. Unconfigured submission returned 503. Withdrawal restored 120075 paise |
| Failure delivery and companyRefunds.test.js | Reject mismatches and tampering. Preserve a failed outcome on duplicate or late delivery. Reuse the original receipt | Passed using local failure-only refund inputs. No payment processor was called |
| sessionBrowser.test.js | Check 12053 paise, history after reload, filter, blocked submission and withdrawal | Passed through Chrome, HTTP and MongoDB. Browser error lists were empty |
| check:company-sandbox | No access attempt with missing configuration | BLOCKED as expected. Four merchant settings and the staging API origin are absent |

An initial duplicate variable in the extended test was corrected before the focused rerun and full regression. Local logs include refund166b.log, refundUI166build.log, school166.log, refundUI166.log and all166.log. External payment and refund outcomes remain unverified.

Local request, withdrawal, history, access and signed failure handling passed. Both web builds and 106/106 tests passed with no skips. Recovery verified 114 collections. Live merchant acceptance is BLOCKED and production refund submission is disabled. Next implement company expenses and a cash book with exports. Commercial acceptance remains 2/18.

## Company cash book and expenses v2.0.167

The company Finance page uses the existing finance permissions. Drafts retain prior values and can be discarded. Posting locks a recorded payment. Only an owner can reverse a posted expense with a reason. The correction appears on the day it is recorded. A previously posted expense stays on its original payment date.

The INR cash book combines paid invoices, processed refund records, posted expenses and reversals. The original billing ledger stays unchanged. The cash book uses India calendar dates, excludes waived and unpaid invoices, separates inflows and outflows and exports the whole matching period. Its net is collections minus processed refunds and posted expenses plus expense corrections. It does not confirm bank settlement or calculate tax.

### Verification of v2.0.167

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. The school build took 54.59 s and the company build took 13.69 s. The isolated suite passed 109/109 tests in 175.57 s without skips. A fresh restore verified 115 collections, 968 documents and a working API in 18.84 s.

| Check | Expected | Observed |
|---|---|---|
| companyFinance.test.js | Prevent role violations, concurrent double posting, impossible dates and stale edits | Passed. One post succeeded, one conflicted. School and read-only writes were blocked. Posted records rejected edits |
| Cash book | Preserve the original date and later reversal. Export every matching row and escape formula prefixes | Passed. Separate days showed −5001 and +5001 paise. Net after a manual posting was 23321 paise. The 21-row case exported all rows from page two |
| sessionBrowser.test.js | Create, edit, post, reload, search, filter, download CSV, reverse and discard another draft | Passed. The saved 5249 paise appeared in the export. A full reversal returned the isolated total to zero. MongoDB retained the four recorded actions. Browser error lists were empty |

Local logs include expenses167.log, school167.log, cashUI167build.log, cashUI167.log and all167.log. No bank or provider was contacted.

Expense drafts, posting, audit history, owner corrections, cash book and CSV passed locally. Both clients built and 109/109 tests passed without skips. Restore verified 115 collections. Merchant and bank verification remain open. Next implement opt-in tax settings and credit notes. Commercial acceptance remains 2/18.

## GST settings and credit-note register v2.0.168

The company administrator can enable a school-specific, GST-inclusive price breakdown for future subscriptions. The payment amount is unchanged. Manual posting and gateway settlement use the same invoice snapshot. An unconfigured school has no inferred rate. Versioned settings retain the approval reference and earlier terms. Scope is ordinary inclusive pricing with IGST, CGST plus SGST or CGST plus UTGST.

A separate register records approved credit notes by their actual document number against the paid invoice. Partial notes allocate the original tax cumulatively. A void keeps the original entry and reason. This register does not move funds or reduce gross cash collections. Finance policy, issuer registration, filing, e-invoicing and provider acceptance remain outside local verification.

### Verification of v2.0.168

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. The school production build took 59.21 s and the company build took 12.83 s. Isolated regression passed 113/113 in 175.94 s without skips. Recovery verified 117 collections and 995 documents through the restored API in 20.66 s.

| Check | Expected | Observed |
|---|---|---|
| companyTax.test.js | Validate standard inclusive tax inputs and cumulative component rounding | All three component options balanced across six payment sizes and partial credits. Invalid settings were rejected |
| companyFinance.test.js | Isolate profiles by role, keep snapshots and prevent duplicate or excessive credits | One concurrent entry succeeded and one conflicted. Voiding restored the balance. The untaxed original and taxed second invoice remained unchanged |
| sessionBrowser.test.js | Configure a school, view discounted tax, record a credit, reload, export, void and inspect MongoDB | Passed. The ₹1,080 payment included ₹164.75 at the selected test rate. A ₹118 credit left ₹962 and the void restored ₹1,080. The register kept both actions and Chrome reported no errors |

Local logs include school168.log, tax168.log, taxUI168build.log, taxUI168.log and all168.log. Only isolated test inputs were used. No live profile was activated.

Both production builds, 113/113 tests without skips and recovery of 117 collections passed. GST-inclusive invoice snapshots and credit-note records passed locally. External registration, filing, refund confirmation and bank settlement remain open. Next implement employee roles and invitation controls. Commercial acceptance remains 2/18.

## Company employee access v2.0.169

A role catalog extends the ten built-in templates. A team member can hold a primary role and additional roles, with explicit individual exceptions. Assignments and role changes share a transaction boundary. A definition change recalculates affected grants and revokes prior sessions. An assigned role cannot be removed. Every activity record excludes invitation secrets.

New invitations and resends issue a 48-hour activation link. Administrators can opt into server-side email using a configured HTTPS portal origin and SMTP. The server distinguishes disabled, missing configuration, unconfirmed and mail-server acceptance. Actual inbox delivery remains unverified.

### Verification of v2.0.169

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Production builds passed in 71 s for school and 18.44 s for company. Isolated regression passed 125/125 in 192.91 s without skips. Recovery verified 119 collections, 1,132 documents and the restored API in 16.02 s.

| Check | Expected | Observed |
|---|---|---|
| companyRoles.test.js | Exercise each of ten role templates independently | Passed allow and deny checks across seven read areas and protected team and finance writes |
| Assignment, expiry and activation | Block stale roles, reject expired and superseded links, propagate changes and revoke sessions | Passed. Individual exceptions persisted. Removal while assigned returned 409 and the former session returned 401 |
| sessionBrowser.test.js | Create a custom role, combine it with support, activate, edit, verify history, deselect and remove | Passed with empty error lists. A first test selector matched both a dropdown and checkbox. The focused rerun selected the exact checkbox and the full run passed |
| Invitation transport | Keep mail disabled during isolated runs. Validate absent configuration and origin | Passed. No SMTP connection or message was attempted |

Local logs include school169.log, roles169.log, rolesUI169build.log, rolesUI169b.log and all169.log. Delivery requires an approved staging portal origin and test mailbox.

Custom roles, multiple assignments, individual exceptions, audit, session revocation and link activation verified locally. Both builds and 125/125 tests passed without skips. Recovery verified 119 collections. Live invitation email is unverified. Next implement sales targets, incentives, analytics and documents. Commercial acceptance remains 2/18.

## Sales targets, documents and commission review v2.0.170

Company sales uses dated lead conversions and the original first paid invoice transaction. The owner can set an IST calendar month target and rate for the team or an active salesperson. An individual setting overrides the team, including an explicit zero rate. No commission rate is assumed. A qualifying first paid invoice creates one pending record using the actual gross collected after discount. The school, lead and invoice are unique. A later rate change, payment replay or renewal does not recalculate that record.

Only the owner can approve or reject with a reason. Credits or outstanding refund requests flag the entry for review. There is no transfer of funds. The sales desk reports new leads, dated conversions, leads opened and converted in the same month and outstanding follow-ups. It restricts individual contributors to their assigned leads. Dated analytics start with captured conversion times. No missing historical dates have been invented.

### Verification of v2.0.170

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Production builds passed for school in 60 s and company in 20.18 s. The full test suite passed 129/129 in 200.39 s without skips. Backup recovery restored 122 collections and 1,187 documents, then verified the API in 20.73 s.

| Check | Expected | Observed |
|---|---|---|
| companySalesPerformance.test.js | Reject foreign document access, stale updates, excessive rates, double commissions and review conflicts | Passed. A trial, retry and renewal earned no extra commission. A credit blocked approval. Two final decisions produced one success and one conflict |
| Attachment cleanup | Delete only the removed lead’s PDFs | Passed. The removed lead retained zero documents and another lead kept its own PDF |
| sessionBrowser.test.js | Set targets, assign the salesperson, compare PDF bytes, convert the lead and approve the correct amount | Passed. Individual 5% overrode team 2%. The discounted ₹1,080 posting produced one ₹54 commission. No browser errors |

The first Chrome run exposed a JSON content type on the PDF request and a billing reload error while the console was rebuilding. Explicit multipart upload and a clean rerun passed all six focused checks. The full run also passed. Local logs include sales170.log, school170.log, salesUI170bbuild.log, salesUI170b.log and all170.log.

Both web builds, 129/129 tests without skips and recovery of 122 collections passed. Team and individual sales settings, conversion metrics, scoped PDF exchange and first-invoice commissions were verified locally. Real compensation approval, payouts and file scanner acceptance remain open. Next implement automatic support escalation, agent alerts and scanning. Commercial acceptance remains 2/18.

## Support escalation and file checks v2.0.171

The support desk has a configurable first response escalation rule, a 60-second worker and an owner-triggered check. The worker rechecks the selected support agent before assigning an overdue ticket, adding an internal system event and a single alert record. It leaves replies, resolved cases and previously escalated cases alone. Owners can request email alerts. Disabled, unavailable, uncertain and accepted mail states remain distinct. An ambiguous send never retries automatically.

Production support and sales uploads and downloads require a positive local scanner verdict. No provider was called and no external email was sent in these checks. A production-like run with the scanner deliberately unavailable returned 503 without changing the database. Local development remains explicitly unscanned without scanner configuration.

### Verification of v2.0.171

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Both production builds passed (company 13.94 s, school 63 s). Local evidence in backend/logs.

| Check | Expected | Observed |
| --- | --- | --- |
| companyEscalation.test.js and sessionBrowser.test.js | One escalation, revoked assignee excluded, no private details at school | Pass including owner edits, disabled email, reload and internal history. The initial browser run found a missing icon. Restored the existing brand icon and reran supportUI171b.log successfully. |
| isolated-check.js --require-scan scripts/check-company-file-policy.js | Scanner offline, upload and download blocked | files171.log passed 1/1 including no stored records. No running ClamAV or mail provider exercised. |
| ARION_BROWSER_TEST=1 node scripts/isolated-check.js --recovery | All tests and restored HTTP workflow | all171.log initially matched another inactive employee. Scoped the wait to the actual account, retained the DB assertion. all171b.log passed 132/132 in 212.04 s with no skips. Restored 124 collections, 1,230 documents and checked API login, campus, class, student and fee balance in 20.00 s including restore. |

Company owners can set an escalation deadline, assignee and optional alert, run checks and review outcomes. The worker rechecks staff access. Production support and proposal files require a passing scan. Both web builds passed, 132/132 tests passed and recovery restored 124 collections. Live email and scanner verification remain blocked. Commercial acceptance stays at 2/18. Next, close unsigned WhatsApp callbacks and inaccurate dispatch counts.

## School WhatsApp and meeting isolation v2.0.172

Fixed a public callback that accepted unsigned text and returned a student reply, and dispatch paths that reported success without a provider. Removed the default verification secret. The callback now authenticates the raw body, business account and phone line and binds them to an active school. It acknowledges signed requests without personal content. Parent-initiated consent and contact windows are tied to the registered number and active links. School admins see real eligibility and recent states. Parent meeting creation, lists, teacher lookup and booking enforce school boundaries. Concurrent booking uses a conditional update.

Live WhatsApp connection, queue handoff and status receipts are BLOCKED. No live token or controlled phone was used. The service currently supports one dedicated line and campus per deployment and +91 registered numbers only. The school workflow is separate from company-wide campaigns.

### Verification of v2.0.172

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. School build passed in 85 s and company in 11.57 s. No external delivery attempted.

| Check | Expected | Observed |
| --- | --- | --- |
| companyWhatsApp.test.js and sessionBrowser.test.js | Authenticated callbacks, accurate audience and unavailable controls | wa172.log passed 6/6. Verified signature tampering, wrong account and phone, cross-campus denial, concurrent duplicates, opt-out ties, stale contacts, fee and attendance data, all four unavailable actions and one winner for concurrent appointment requests. Chrome reported no errors. |
| Full regression and recovery | Production browsers, backup and restored API | all172.log passed 137 tests but backup rejected the callback TTL index. Added explicit TTL handling after digest checks and a retention assertion in databaseRecovery.test.js. all172b.log passed 137/137 with no skips in 182.54 s. Restored 127 collections and 1,266 documents. Restored login, campus, class, student and fee balance passed through the API in 14.66 s including restore. |

School WhatsApp now verifies signatures and school identity, honors registered parent consent, and distinguishes queued, accepted and delivered states. Meeting bookings enforce school scope and concurrency. Recovery preserves TTL settings. Both production builds passed. WhatsApp provider testing remains blocked. Commercial acceptance stays at 2/18. Next, scope in-app announcements and scheduled publication.

## In-app announcements v2.0.173

The company owner can save or edit a reusable template, copy a previous notice, publish now or schedule an announcement, cancel, search history and inspect read totals. School notices use their own school and audience. The shared inbox policy covers individual reads, read-all, counts and the student dashboard. Scheduled notices require a current authorized author. The worker conditionally publishes a version once, records a failed state on loss of authority and leaves a retry path for an authorized administrator. A notice is visible in the application only. This does not establish email, SMS, mobile push or WhatsApp delivery.

### Verification of v2.0.173

Windows, Node 22.19.0, Chrome and MongoDB 7.0.24. Company build passed in 12.63 s. School build passed in 39.51 s after fixing the controlled preference input.

| Check | Expected | Observed |
| --- | --- | --- |
| companyNotices.test.js | Isolation across read, publish, update and archive, version conflicts, deduplicated receipts, revoked scheduler and exam privacy | API and real database assertions passed. |
| companyNoticeBrowser.test.js | Template CRUD, cancellation, company publication, school opt-out across reload, acknowledgement, archive and local draft to inbox | A checkbox did not change immediately in noticeUI173.log. Fixed feedback on click and rollback on save failure. noticeUI173b.log passed 5/5 combined browser and API checks. Added waits for network idle at navigation to avoid a preview socket disconnect. |
| Full isolated regression and recovery | Both production apps and restored login, campus, class, student and fee balance | all173.log passed 142/142 in 215.15 s. Zero skipped and no reported browser errors. Restored 127 collections and 1,328 documents. The restored API checks passed in 18.90 s including restore. |

Company owners can save templates, schedule, publish, withdraw and review in-app announcements. School administrators can manage local drafts. Read receipts and personal company preferences persist. Checked tenant boundaries, revoked author access, exam alerts and concurrent publishing. Both production builds passed. External campaigns remain open. Commercial acceptance stays at 2/18. Next, verify integration readiness without exposing credentials.

## Integration readiness and controlled connection checks v2.0.174

Company owners can search six services, inspect unavailable settings, run a bounded read-only check, retry and review previous outcomes. The console separates configured state from previous connection attempts. Only fixed server-side checks are available. Webhook paths and latest recorded event times help distinguish reachability from actual traffic. Duplicate active checks for the same provider conflict, and an interrupted check can be recovered after one minute.

The local operator environment has 0/5 company sandbox inputs, 0/7 WhatsApp settings, no scanner port and 4/5 company email inputs. The console origin is missing. A separate TLS SMTP verify returned 525. No mail was sent. A read-only Cloudinary admin ping using the configured credentials passed. Upload, retrieval, quota, deletion and recovery with controlled staging assets remain open.

### Verification of v2.0.174

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Company build passed in 12.56 s and school in 46.93 s.

| Check | Expected | Observed |
| --- | --- | --- |
| companyIntegrationChecks.test.js | Owner-only checks, denied arbitrary input, redacted history and recovery of interrupted attempts | MongoDB ping and writable replica passed, five external services blocked in isolated configuration, stale attempt recovered. |
| companyNoticeBrowser.test.js | Access via sidebar, database retry, history after refresh and filter blocked services | Passed. A Vite socket disconnect appeared during full page navigation. Changed the test to use View all on the dashboard and retained the preference reload. checks174b.log passed 2/2 with clean browser and proxy output. |
| Full isolated suite and recovery | Both production portals and restored HTTP data | all174.log passed 144/144 with zero skipped in 220.54 s. One Vite proxy disconnect during the earlier navigation, browser errors empty. Restored 128 collections and 1,357 documents. Login, school, class, student and fee balance passed through the restored API in 15.93 s including restore. |
| Separate configured provider checks | Reachability with no message or file sent | Cloudinary Admin API ping passed. SMTP verify returned 525. No mail delivered. Merchant, WhatsApp and ClamAV tests blocked. |

The owner can inspect configuration, run and retry fixed connection checks, review history and identify recorded webhook activity. Both production builds passed with 144/144 tests and restored API verification. A separate real Cloudinary ping succeeded. The SMTP server returned 525 on verification. No message or payment was sent. Commercial acceptance stays at 2/18. Next, monitor workers and incidents.

## Operational monitoring and incident history v2.0.175

System health includes periodic worker outcomes, recent run duration, waiting items and 24-hour problem counts for automatic reports, renewal checks, escalations, in-app publication and WhatsApp delivery. Lack of configuration is explicit. Health readers see operational totals without message bodies or incident notes. Owners can record, acknowledge and resolve an incident and review the retained timeline. Each state transition requires a note and records its author. Operators use the related workspace to recover work under its original authorization rules. No automatic retry of an uncertain payment or submission.

### Verification of v2.0.175

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Company build passed in 11.73 s and school build in 50.06 s.

| Check | Expected | Observed |
| --- | --- | --- |
| companyIntegrationChecks.test.js | Current worker samples, no leak of owner notes, guarded transitions and retained timeline | opsHttp175.log passed 2/2 including duplicate transition rejection, inactive WhatsApp and active worker checks. |
| companyNoticeBrowser.test.js | Read current report worker state, create, acknowledge, resolve, reload and filter | opsUI175.log passed 3/3 with no browser errors. |
| Full isolated regression and recovery | All tests and restored API | all175.log passed 146/146 in 224.39 s with no skips and no reported browser errors. Restored 130 collections and 1,383 documents. Restored login, campus, class, student and fee balance passed through HTTP in 22.59 s including restore. |

System health shows five workers, queue counts, 24-hour errors and recent history. Owners can log, acknowledge and resolve incidents. Health readers have aggregate access only. Both production builds and 146/146 tests passed. Recovery restored 130 collections. External monitoring and paging remain open. Commercial acceptance stays at 2/18. Next, connect company settings to their actual workflows.

## Company settings, registration policy and trial defaults v2.0.176

The company configuration page now reads only editable settings plus revision metadata. Form validation covers contact details, distinct hostnames, trial limits, maintenance text and public registration. A transaction records the new revision with the operator and before/after history. Stale edits return 409. New plans inherit the company trial length when no value is supplied. An explicit zero remains valid. Existing agreements keep their terms.

Password registration and first-time Google auto-registration check the same policy. Existing login stays available. Maintenance is a visible school web advisory. It does not take the school offline. Razorpay mode follows the server gateway. INR and Asia/Kolkata reflect current billing and reporting rules. No live payment control, currency conversion, alternate time-zone calculation, DNS change or TLS provisioning is implied.

### Verification of v2.0.176

Windows, Node 22.19.0, Chrome and MongoDB 7.0.24. Production builds completed for platform-admin (14.89 s), frontend (70 s), landing (6.71 s) and website (7.62 s and service worker generation). The Vite chunk-size and Browserslist notices and Node util._extend deprecation remain advisory.

| Check | Expected | Observed |
| --- | --- | --- |
| companyNoticeBrowser.test.js | Save, reload, revision conflict, invalid fields, server gateway guard, public response, trial inheritance, advisory, disable and re-enable public signup | Initial settings176.log caught the password signup returning 201 after closure. Added the missing registration check. The full suite confirmed 403 with no created user, registration at 201 after reopening and retention of the 17-day plan trial after reverting defaults. Google OAuth remains an external check. |
| npm run check:company-sandbox | Stop on missing credentials | preflight176.log exited 2, four merchant inputs and public staging origin missing. No merchant request was made. |
| ARION_BROWSER_TEST=1 node scripts/isolated-check.js --recovery | Passing regression, production Chrome and restored API | all176.log passed 147/147, skipped 0 in 253.39 s. The local restore rebuilt 131 collections and 1,398 documents. Login, school, class, student and fee balance were verified in 20.40 s including restore. |

Company settings persist with validation, stale-write protection and audit history. The school web app displays the advisory, public signup checks the policy, and new plans pick up the default trial period. The payment status reflects actual server configuration. All four web production builds passed. Hold release at 2/18. First external priority is the dedicated company Razorpay sandbox lifecycle including provider-confirmed refund and reconciliation. Regression passed 147/147 with no skips. Restored 131 collections and verified the API.
