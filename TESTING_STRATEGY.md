# Verification strategy

Baseline commands are npm test in backend and npm run build separately in frontend, platform-admin, landing and website. Record test counts including skipped cases. Use disposable staging only for writes. Review console and API errors, reload after saves, compare independent database reads, and assert denial and rollback. Repeat at narrow and desktop widths. Never send real credentials or school data to test providers.

## Required end-to-end journeys

1. Super Admin creates a school.
2. School completes onboarding.
3. School selects a subscription plan.
4. School administrator configures academic sessions.
5. Administrator creates classes, sections and subjects.
6. Counsellor receives an admission enquiry.
7. Enquiry becomes an admitted student.
8. Student receives a fee structure.
9. Accountant records a payment.
10. Receipt is generated.
11. Teacher marks attendance.
12. Parent sees attendance.
13. Teacher creates homework.
14. Student submits homework.
15. Teacher creates an examination.
16. Marks are entered and approved.
17. Report card is generated.
18. Parent views results.
19. Administrator promotes students.
20. School renews its SaaS subscription.

Each item requires a browser run, server responses and persisted state. The baseline does not establish these journeys. Exercise boundary dates, duplicate submissions, interrupted requests, invalid files, missing permissions, suspended accounts and cross-school references on each affected path.

## Scale and resilience

Measure cold and warm API latency and error rates at 100, 1,000 and 5,000 students per school. Include concurrent attendance writes, rollovers, imports, financial callbacks, worker retries and backup recovery. Record hardware, concurrency, dataset size and p50/p95 before setting supported limits. No production capacity is inferred from build time.

## Foundation 2.0.149

On 19 December 2026 the combined run passed 80/80 Node tests in 34.0 seconds with no skips, cancellations or failures. Two mock-only AI assertions were replaced with executable policy and provider checks and the Chrome suite was added. Counts include pre-existing unit suites of varying depth. They are not a count of verified modules.

Reproduction from PowerShell with dependencies installed, Chrome and a local MongoDB executable on PATH. Set MONGOD_BIN or CHROME_PATH to override executable paths.

~~~powershell
npm.cmd --prefix frontend run build
npm.cmd --prefix platform-admin run build
$env:ARION_BROWSER_TEST = '1'
npm.cmd --prefix backend run test:isolated
~~~

The runner starts MongoDB 7.0.24 in a temporary directory as a single-member replica set, binds the API to loopback with an ephemeral secret, disables external provider keys and removes the temporary directory on exit. Tests use disposable accounts and schools. No production data or provider keys are required.

- authSessionHttp covers account status, session replay, invalid current passwords, concurrent password changes, reset expiry, single-use links and logout.
- tenantIsolationHttp covers student and parent ownership, school owners, fee receipts and denied writes, AI access, visitor check-in and checkout, and live socket isolation across role, campus and revocation. attendanceTenantAccessHttp checks attendance boundaries.
- sessionBrowser launches a clean Chrome session against the production bundle, signs in, reloads, tests platform redirection, changes a password, checks the persisted hash and version, and signs in again. Four dashboard API requests returned 200. No page or console errors. The first run exposed a socket URL pinned to localhost. Retest passed through the proxy.
- ERP, platform-admin, landing and website production builds passed. Vite warned about large chunks and old browser metadata. The proxy printed a Node deprecation warning. Android JS export passed, as did focused ESLint and JS parsing on the two edited mobile files. Full mobile lint remains open.

## School onboarding 2.0.150

Combined local run passed 84/84 in 46.5 seconds with both Chrome journeys enabled and zero skips. ERP and platform builds passed with bundle-size warnings. sessionBrowser uses an isolated Chrome profile and checks console and network errors, persistent state after reload, campus suspension and recovery, lead conversion, principal login, school edit, search, deactivation and restoration. Both final browser error lists were empty. onboardingHttp checks rollback, duplicate identities, read/write authorization, inactive plans, manual activation without a payment, date boundaries, zero grace, feature toggles, billing isolation, pagination and record retention.

Fixed a missing committed response, an early branding request during suspension and an ambiguous browser selector. No external identity, domain, mail or payment provider was exercised.

## Academic years 2.0.151

85/85 tests passed in 52.3 seconds, no skips. ERP production build passed. The owner Chrome journey now creates two academic years, edits the second, switches the current year, reloads, verifies the campus pointer in MongoDB, deletes an unused year and verifies the remaining count. Both browser error lists were empty. academicYearHttp covers teacher permissions, cross-school attempts, explicit school selection, invalid dates, duplicate and overlapping years, failed edits, class references and simultaneous current-year changes. Remaining checks include large legacy calendars and the platform campus picker.

## Classes and sections 2.0.152

The final local suite passed 85/85 tests in 60.0 seconds with no skips. Additional assertions extended the academic and browser tests. The owner created a class and its automatically linked first section, edited the class, added and edited another section, reloaded, filtered by year, searched by class code, removed the unused section and class, and paged through ten isolated fixture records. The suite checked the underlying documents and both Chrome journeys recorded no browser errors. The API cases cover inactive or unrelated data, duplicate names and codes, foreign class and section mutations, invalid capacity, deletion with enrolled students and a full section refusing student creation without leaving a login. ERP build passed with the existing chunk-size and browser metadata warnings. No load target was measured.

Mobile checks are independent. Running ESLint at the mobile root, including Node build scripts, reported 91 errors and 47 warnings in 32 files. Six of those errors are Node globals outside Expo source. The focused auth files passed. No native acceptance is implied by the successful Android JS bundle.

## School enrollment 2.0.153

ERP production build passed with the prior chunk and browser metadata warnings. The focused API and browser run passed 3/3. The final isolated run with both Chrome journeys passed 86/86 in 68.6 seconds, 0 skipped, 0 browser console errors. The web journey converted a saved application, reloaded its enrolled state, admitted a second student through the direct form and opened the profile, checking identifiers and academic records against MongoDB. Fixtures are confined to disposable storage.

The HTTP suite tested creation, approval, rejection, attempted manual enrollment, protected deletion, access by an administrator of a second school, authorizations for students and parents, duplicate logins, generated credentials, malformed passwords, rollback, capacity, subscription limits, concurrent conversion of one application and competition between two applicants for one remaining seat. After three successful enrollments it verified three placement records and six component charges. Student and guardian both logged in and could retrieve the student's fee account. No real emails, payment providers or production data were used. Concurrency coverage here is a two-request integrity test, not a throughput benchmark.

## Database recovery 2.0.154

- ERP production build passed in 49.68 seconds with existing bundle size and browser metadata warnings.
- The isolated suite ran on a loopback MongoDB 7.0.24 replica set with two built application journeys in Chrome. From backend, set MONGOD_BIN and ARION_BROWSER_TEST=1 and run `node scripts/isolated-check.js --recovery` after building the ERP and platform clients. The final run passed 87/87 tests in 66.42 seconds with no skips, cancellations or browser errors. A Node dependency emitted a util._extend deprecation warning.
- The focused recovery test restored 215 records in five collections including binary attachments, dates, decimal amounts, long identifiers, Unicode and an empty collection. The 1,281,181-byte archive took 372 ms to write and 476 ms to restore on this run. Duplicate key enforcement survived restore. The test refused a wrong key, edited or truncated file, invalid schedule, missing key, unsafe or occupied database and unsupported collection type. It also launched the worker, waited for two snapshots and restored the latest snapshot.
- The post-suite drill wrote an encrypted 26,938-byte archive of **95 application collections and 240 records** in 633 ms. An empty database was restored and checked in 6,539 ms. Elapsed time from restore start to a second working ERP API with a fresh signing key, a successful school administrator login, linked student and class lookup and a verified ₹1,340 balance was **11,155 ms**. The smaller two-test drill also passed. Times reflect small local fixtures, not production capacity or disaster recovery guarantees.
- `npm run test:recovery` runs the smaller enrollment and recovery drill. Storage, provider accounts, remote file recovery, school-scale load and production deployment are outside these runs.

## Student profiles 2.0.155

The targeted academic and enrollment suites passed 2/2. The ERP production build passed in 51.49 seconds with the existing size and browser metadata warnings. The full isolated command with Chrome and --recovery passed 87/87 in 75.97 seconds. Tests extended existing journeys. There were zero skips and both browser error lists were empty. The dependency deprecation warning remains.

- The owner edited a student's name, moved them to another section, entered a roll number, reloaded, checked placement, withdrew the student and reinstated them through the form. Database assertions checked enrollment state and sign-in availability.
- The live HTTP test checked profile and parent fields, invalid-field rollback including the linked name, duplicate roll and admission numbers, foreign and unauthorized edits, a concurrent race for the last seat, deactivation, reinstatement at quota, old token rejection, withdrawal and clearing a roll number. It compared the entire fee obligation set for equality before and after those writes.
- The post-suite drill processed 95 collections and 264 records. Backup took 645 ms. Restore and digest verification took 6,744 ms. The fresh API verified the administrator login, class, student and ₹1,340 pending balance within 11,928 ms from restore start. Production-scale throughput remains unmeasured.

## Company portal 2.0.156

Both web builds passed with the existing Vite size warnings. The targeted company API run passed 2/2. The focused Chrome run passed. The first full regression run found an unchanged date filter clearing the dashboard. The fix explicitly triggers a new request and the regression now waits for an initial result before reapplying the same dates. Final isolated run with browser tests and --recovery passed 89/89 in 89.86 seconds, zero skipped, zero errors in the monitored browser sessions. The encrypted restore verified 99 collections, 335 documents and a fresh API login plus school, student, class and balance checks in 12.283 seconds including service start.

Company coverage includes activation and rejection of reused invitations, permission revocation, deactivation and reinvitation, assigned-only sales activity and stale updates, hidden internal notes and files, cross-school ticket access denial, SLA validation, escalation, resolution, rating, concurrent duplicate payments, mismatched reference rejection, quarterly billing, search, date bounds, pagination, CSV and health. Chrome covered the dashboard, onboarding, payment, CSV download and a company administrator assigning a ticket to a newly activated employee. Separate 390-pixel browser contexts verified the employee and school help desk, resolution, internal note privacy and rating. The API suite caught a sales subdocument schema mistake during development. Repaired and retested. No mobile device or live provider was involved.

## Company portal 2.0.157

On 19 December 2026, npm run build passed in platform-admin (10.92 s) and frontend (46.40 s). In backend, ARION_BROWSER_TEST=1 with MONGOD_BIN pointing to the local MongoDB 7.0.24 executable and node scripts/isolated-check.js --recovery ran 89 tests in 93.54 s, 89 passed and none skipped. Both Chrome error arrays were empty. A link locator initially matched two different school actions. The exact school name now distinguishes the profile from its settings shortcut. The recovery drill verified login, school, class, student and fee data after restoring 392 documents across 100 collections. Backup size was 37,470 bytes, restore took 8.61 s and verification through the API took 12.851 s including startup. These figures apply only to the disposable dataset.

Company Chrome went through the ten profile sections, review persistence, the filtered leadership list, a saved staff limit, a plan-blocked checkbox, school settings, billing and a support conversation. School Chrome verified adding a teacher with a generated password, opening the saved staff profile and matching both database records. HTTP cases covered stale and unauthorized verification, private field exclusions, leadership account CRUD and pagination, primary protection, plan CRUD, legacy assignment and invalid inputs, direct access after entitlement revocation, concurrent staff admission, rollback, staff updates, reactivation, deletion, and plan reduction conflicts. External messaging and payment services were isolated. The existing chunk-size, browser-data and Node deprecation warnings remain.

## Company portal 2.0.158

On 19 December 2026 the company production client built in 10.74 s and the school client in 44.60 s. The focused lifecycle run passed 3/3 tests. Running ARION_BROWSER_TEST=1 with node scripts/isolated-check.js --recovery in backend passed 89/89 tests with no skips in 98.57 s. Both Chrome error lists were empty. The API recovery drill restored 430 documents from 101 collections in 8.807 s and verified login, school, class, student and fee balance in 12.988 s including startup. Encrypted archive size was 39,919 bytes.

Chrome edited grace days, cancelled, reloaded, restored and verified the original paid end, single invoice and recorded history. HTTP tests verified owner-only actions, two simultaneous cancellation requests yielding one committed event, stale revision handling, cancelled school access denial, no new charge on restoration, blocked bypass through legacy edits, recurring report exclusion, grace boundaries, restoration after expiry, payment renewal and regained school API access. No processor connection or store build was used. Production asset size, browser-data and Node deprecation warnings remain.

## Company portal 2.0.159

On 19 December 2026 the company production client built in 11.98 s and the school client in 43.04 s. On Windows, in backend, set ARION_BROWSER_TEST to 1 and MONGOD_BIN to the local MongoDB 7.0.24 binary, then run node scripts/isolated-check.js --recovery. The final run passed 89 of 89 tests in 90.90 s, with zero skips and no reported browser errors in either Chrome session. The encrypted backup contained 451 documents across 103 collections (41,671 bytes). Restore took 6.525 s. End-to-end API verification took 10.687 s including startup and checked login, school, class, student and fee balance. The existing large bundle, outdated browser-data and Node deprecation warnings remain.

The new tests submitted signed JSON over HTTP to the real server against disposable database orders. They exercised rejected raw-byte tampering, incorrect merchant, unauthorized school and employee, missing configuration, unknown order, failed payment visibility, concurrent duplicate captures, repeat under a new delivery ID, late failure, mismatched amount review, transaction reuse and precise term extension. A missing error helper initially caused HTTP 500 in the unconfigured path. It was fixed and the full suite was rerun. Separate Chrome sessions showed failure in the school help desk and the paid invoice in the company ledger after a signed local test capture.

No provider API response was simulated. Only the application side of the provider boundary has local evidence. Live order creation, real checkout and retry, return signature from the processor, provider reconciliation, refunds and bank settlement remain unverified. [Sandbox procedure](COMPANY_PROVIDER_CHECKLIST.md#company-billing-in-staging).

## 19 December 2026 • Company reporting v2.0.160

On Windows with Node 22.19.0, Chrome and disposable MongoDB 7.0.24, both npm run build commands passed. The backend isolated-check.js --recovery suite with ARION_BROWSER_TEST enabled passed 92/92 with zero skips in 98.94 s. Both browser error lists were empty. The restored API verified login, school, class, student and fee balance after recovering 106 collections and 496 documents in 11.32 s through API confirmation.

| Check | Expected | Observed |
|---|---|---|
| reportSchedules.test.js | IST boundaries, single scheduled occurrence under contention, owner-only access with administrator override, expiry, revocation and retry | Passed. Two workers produced one run. Peers received 404, readers 403, expired file 410, repeat retry 409. Interrupted jobs marked failed |
| Ledger dates and ties | Count historical renewals and exclude future and waived charges | Passed for equal timestamps, IST midnight, failed and pending entries |
| sessionBrowser.test.js | Author, reload, edit, pause, resume, run, inspect the CSV and delete the schedule | Passed after fixing the dropdown label. The downloaded file contained the provisioned school code |
| scripts/report-performance.js | Reconcile 40,000 invoices and compare service timings against 88dad70 | Passed separately. See the benchmark in COMMERCIAL_EXECUTION.md |

Local evidence in backend/logs includes all160.log, reportsChrome160bbuild.log, school160.log and scale160f.log. The local performance sample excludes concurrent traffic. Production restore and off-site backup remain open.

## 19 December 2026 • Campus management v2.0.161

Windows, Node 22.19.0, Chrome and disposable MongoDB 7.0.24. The school production build passed in 47.25 s and the company console in 11.49 s. The first 95-test pass identified unsupported partial indexes during backup. Replacing these with unique sparse reservations preserved the recovery contract. The complete isolated-check.js --recovery rerun passed 95/95 in 167.51 s with zero skips. Recovery verified API login, school, class, student and fee balance for 109 collections and 638 documents in 15.05 s through the API.

| Check | Expected | Observed |
|---|---|---|
| companyCampus.test.js | Last slot can be claimed once. Nested groups and quota reductions are rejected | Passed. Simultaneous requests returned 200 and 409. Plan edit and reassignment below usage returned 409 |
| Invitations and leadership | No cross-tenant handoff, stale resets, replay or inactive sessions. Preserve grants locally | Passed. Concurrent activation returned 200 and 400. Old sessions returned 401, new logins succeeded, the new tenant received no copied grants. Pagination, revocation, expiry and detach also passed |
| sessionBrowser.test.js | Provision, link, save branch settings, invite, activate, transfer, reassign and detach through the portal | Passed with empty error lists on campus, console and school journeys. Changing branch transport access preserved the main campus setting |
| reportSchedules.test.js | One worker pass catches up three missed weekly runs | Passed alongside the existing two-worker contention test |

Local evidence in backend/logs includes school161.log, branch161bbuild.log, branch161b.log and all161b.log. This verifies local software workflows. Real invitation delivery and production tenant migration remain unverified.

## 19 December 2026 • Promotional pricing v2.0.162

Windows, Node 22.19.0, Chrome and isolated MongoDB 7.0.24. Production builds passed in 66 s for school and 18.91 s for company. The isolated-check.js --recovery run passed 97/97 in 132.08 s, zero skips and empty school, company and campus browser error lists. Recovered 110 collections and 706 documents and verified the restored school API through fee balance in 12.47 s.

| Check | Expected | Observed |
|---|---|---|
| companyPromotions.test.js | Round to paise, reject invalid campaigns and guard plan scope | Passed for percentage and fixed amounts, restricted roles, wrong plans, closed offers, date and limit validation, search and archive |
| Concurrent reservation and ledger | One final slot, stable price under edits, no duplicate invoice, release on cancellation | Passed. Two schools returned 200 and 409. INR 999.95 less 10% posted INR 899.95 with a single use even after replay. Report matched the invoice |
| sessionBrowser.test.js | Create, edit, reserve, release, reapply, record and archive a code | Passed. The console displayed INR 1,080 due on an INR 1,200 plan. The invoice recorded INR 120 off. The campaign showed one use after posting |

Local logs include promo162.log, promoUI162.log, promoUI162build.log, school162.log and all162.log. This verified manual ledger posting in the isolated application. No merchant payment was executed.

## 19 December 2026 • Subscription add-ons v2.0.163

Windows, Node 22.19.0, Chrome and a disposable MongoDB 7.0.24 replica set. The school build took 50.55 s, company 12.30 s. The isolated-check.js --recovery run passed 99/99 in 147.07 s with zero skips. All three Chrome error lists were empty. A fresh database recovered 110 collections and 755 documents with restored API confirmation in 14.14 s.

| Check | Expected | Observed |
|---|---|---|
| companyAddOns.test.js | Exact access boundaries, campus isolation, no access from a draft or incorrect payment | Passed. Fees stayed blocked until posting. Another school stayed blocked. Cancellation and campus switches revoked access and restoration respected the existing paid term |
| Pricing and history | Percentage applies to the base price, module price retained on the invoice, next charges editable | Passed. INR 800 less 10% plus INR 45.25 posted INR 765.25. Recurring estimate INR 845.25. Several subsequent edits preserved the invoice |
| sessionBrowser.test.js | Save module selection, reload, post, view paid interval and remove from next term | Passed. The UI showed INR 799.25, recorded the INR 99.25 add-on and returned the next invoice to INR 700 while displaying the paid interval |

Local evidence includes extras163.log, school163.log, all163build.log and all163.log. Only manual invoice posting was verified. Gateway acceptance remains blocked.

## 19 December 2026 • School storage quotas v2.0.164

The local Windows run used Node 22.19.0, disposable MongoDB 7.0.24 and Chrome. Company production build passed in 13.43 s and school in 51.15 s. The isolated-check.js --recovery run passed 101/101 in 144.08 s with no skips or browser errors. Restore verified 111 collections and 782 documents through the restored API in 16.44 s.

| Check | Expected | Observed |
|---|---|---|
| companyStorage.test.js | Claim last available bytes once. No partial ticket. Protect the other school. Reject quota reductions | Passed. Two simultaneous school attachments with one slot returned 201 and 413. Exactly one ticket was stored. The other tenant retained its own allowance. Both downgrade paths returned 409 |
| Provider boundaries | Reject over-quota multipart before network, release confirmed non-uploads and flag old reservations | Passed. Profile upload returned 413. The missing-configuration path retained zero reserved bytes. A 16-minute hold remained allocated for review |
| sessionBrowser.test.js | Upload an actual PNG through school help, download identical bytes and see the persisted company meter | Passed after reload. School, company and campus errors were empty |

Local logs include storage164.log, usageUI164.log, all164-platform-admin.log, all164-frontend.log and all164.log. The isolation harness clears Cloudinary credentials. No external storage account was used.

## 19 December 2026 • Renewal management v2.0.165

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Company production build passed in 14.14 s and school in 60 s. Isolated regression passed 104/104 in 190.31 s with no skips. Backup restored 112 collections and 824 documents with a successful API check in 19.14 s.

| Check | Expected | Observed |
|---|---|---|
| companyRenewals.test.js | One request per eligible term, exact notice and grace boundaries, access control and cancellation | Passed including concurrent manual requests, restoration and repeated scans |
| sessionBrowser.test.js | Scan a trial, view the school notice, apply the coupon and settle at the net amount | Initial failure on the original price was corrected. The focused rerun and full Chrome suite showed ₹1,080, no browser errors |
| companySandboxCheck.test.js and check:company-sandbox | Reject absent or shared settings and unsafe staging inputs, keep values private | Passed. The actual environment lacks four dedicated merchant values and a public staging origin. No network call was made |

Local logs include renew165.log, renewUI165b.log, renewUI165build.log, school165.log and all165.log.

## 19 December 2026 • Company refund controls v2.0.166

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. School production build passed in 59.09 s. Console production build passed in 15.28 s. The isolated regression passed 106/106 tests in 169.72 s with no skips. Recovery restored 114 collections and 857 documents through the restored API in 18.94 s.

| Check | Expected | Observed |
|---|---|---|
| companyPortalHttp.test.js | Reject school access, excess, conflicting, parallel and stale operations. Preserve the invoice | Passed. The race returned 201 and 409. The original key replayed. Unconfigured submission returned 503. Withdrawal restored 120075 paise |
| Failure delivery and companyRefunds.test.js | Reject mismatches and tampering. Preserve a failed outcome on duplicate or late delivery. Reuse the original receipt | Passed using local failure-only refund inputs. No payment processor was called |
| sessionBrowser.test.js | Check 12053 paise, history after reload, filter, blocked submission and withdrawal | Passed through Chrome, HTTP and MongoDB. Browser error lists were empty |
| check:company-sandbox | No access attempt with missing configuration | BLOCKED as expected. Four merchant settings and the staging API origin are absent |

An initial duplicate variable in the extended test was corrected before the focused rerun and full regression. Local logs include refund166b.log, refundUI166build.log, school166.log, refundUI166.log and all166.log. External payment and refund outcomes remain unverified.

## 19 December 2026 • Company expenses and cash book v2.0.167

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. The school build took 54.59 s and the company build took 13.69 s. The isolated suite passed 109/109 tests in 175.57 s without skips. A fresh restore verified 115 collections, 968 documents and a working API in 18.84 s.

| Check | Expected | Observed |
|---|---|---|
| companyFinance.test.js | Prevent role violations, concurrent double posting, impossible dates and stale edits | Passed. One post succeeded, one conflicted. School and read-only writes were blocked. Posted records rejected edits |
| Cash book | Preserve the original date and later reversal. Export every matching row and escape formula prefixes | Passed. Separate days showed −5001 and +5001 paise. Net after a manual posting was 23321 paise. The 21-row case exported all rows from page two |
| sessionBrowser.test.js | Create, edit, post, reload, search, filter, download CSV, reverse and discard another draft | Passed. The saved 5249 paise appeared in the export. A full reversal returned the isolated total to zero. MongoDB retained the four recorded actions. Browser error lists were empty |

Local logs include expenses167.log, school167.log, cashUI167build.log, cashUI167.log and all167.log. No bank or provider was contacted.

## 19 December 2026 • Invoice tax and credit register v2.0.168

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. The school production build took 59.21 s and the company build took 12.83 s. Isolated regression passed 113/113 in 175.94 s without skips. Recovery verified 117 collections and 995 documents through the restored API in 20.66 s.

| Check | Expected | Observed |
|---|---|---|
| companyTax.test.js | Validate standard inclusive tax inputs and cumulative component rounding | All three component options balanced across six payment sizes and partial credits. Invalid settings were rejected |
| companyFinance.test.js | Isolate profiles by role, keep snapshots and prevent duplicate or excessive credits | One concurrent entry succeeded and one conflicted. Voiding restored the balance. The untaxed original and taxed second invoice remained unchanged |
| sessionBrowser.test.js | Configure a school, view discounted tax, record a credit, reload, export, void and inspect MongoDB | Passed. The ₹1,080 payment included ₹164.75 at the selected test rate. A ₹118 credit left ₹962 and the void restored ₹1,080. The register kept both actions and Chrome reported no errors |

Local logs include school168.log, tax168.log, taxUI168build.log, taxUI168.log and all168.log. Only isolated test inputs were used. No live profile was activated.

## 19 December 2026 • Team roles and invitations v2.0.169

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Production builds passed in 71 s for school and 18.44 s for company. Isolated regression passed 125/125 in 192.91 s without skips. Recovery verified 119 collections, 1,132 documents and the restored API in 16.02 s.

| Check | Expected | Observed |
|---|---|---|
| companyRoles.test.js | Exercise each of ten role templates independently | Passed allow and deny checks across seven read areas and protected team and finance writes |
| Assignment, expiry and activation | Block stale roles, reject expired and superseded links, propagate changes and revoke sessions | Passed. Individual exceptions persisted. Removal while assigned returned 409 and the former session returned 401 |
| sessionBrowser.test.js | Create a custom role, combine it with support, activate, edit, verify history, deselect and remove | Passed with empty error lists. A first test selector matched both a dropdown and checkbox. The focused rerun selected the exact checkbox and the full run passed |
| Invitation transport | Keep mail disabled during isolated runs. Validate absent configuration and origin | Passed. No SMTP connection or message was attempted |

Local logs include school169.log, roles169.log, rolesUI169build.log, rolesUI169b.log and all169.log. Delivery requires an approved staging portal origin and test mailbox.

## 19 December 2026 • Sales performance and documents v2.0.170

Windows, Node 22.19.0, MongoDB 7.0.24 and Chrome. Production builds passed for school in 60 s and company in 20.18 s. The full test suite passed 129/129 in 200.39 s without skips. Backup recovery restored 122 collections and 1,187 documents, then verified the API in 20.73 s.

| Check | Expected | Observed |
|---|---|---|
| companySalesPerformance.test.js | Reject foreign document access, stale updates, excessive rates, double commissions and review conflicts | Passed. A trial, retry and renewal earned no extra commission. A credit blocked approval. Two final decisions produced one success and one conflict |
| Attachment cleanup | Delete only the removed lead’s PDFs | Passed. The removed lead retained zero documents and another lead kept its own PDF |
| sessionBrowser.test.js | Set targets, assign the salesperson, compare PDF bytes, convert the lead and approve the correct amount | Passed. Individual 5% overrode team 2%. The discounted ₹1,080 posting produced one ₹54 commission. No browser errors |

The first Chrome run exposed a JSON content type on the PDF request and a billing reload error while the console was rebuilding. Explicit multipart upload and a clean rerun passed all six focused checks. The full run also passed. Local logs include sales170.log, school170.log, salesUI170bbuild.log, salesUI170b.log and all170.log.

## 19 December 2026 • Support escalation and file scanning v2.0.171

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Both production builds passed (company 13.94 s, school 63 s). Local evidence in backend/logs.

| Check | Expected | Observed |
| --- | --- | --- |
| companyEscalation.test.js and sessionBrowser.test.js | One escalation, revoked assignee excluded, no private details at school | Pass including owner edits, disabled email, reload and internal history. The initial browser run found a missing icon. Restored the existing brand icon and reran supportUI171b.log successfully. |
| isolated-check.js --require-scan scripts/check-company-file-policy.js | Scanner offline, upload and download blocked | files171.log passed 1/1 including no stored records. No running ClamAV or mail provider exercised. |
| ARION_BROWSER_TEST=1 node scripts/isolated-check.js --recovery | All tests and restored HTTP workflow | all171.log initially matched another inactive employee. Scoped the wait to the actual account, retained the DB assertion. all171b.log passed 132/132 in 212.04 s with no skips. Restored 124 collections, 1,230 documents and checked API login, campus, class, student and fee balance in 20.00 s including restore. |

## 19 December 2026 • Signed WhatsApp intake and school communication controls v2.0.172

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. School build passed in 85 s and company in 11.57 s. No external delivery attempted.

| Check | Expected | Observed |
| --- | --- | --- |
| companyWhatsApp.test.js and sessionBrowser.test.js | Authenticated callbacks, accurate audience and unavailable controls | wa172.log passed 6/6. Verified signature tampering, wrong account and phone, cross-campus denial, concurrent duplicates, opt-out ties, stale contacts, fee and attendance data, all four unavailable actions and one winner for concurrent appointment requests. Chrome reported no errors. |
| Full regression and recovery | Production browsers, backup and restored API | all172.log passed 137 tests but backup rejected the callback TTL index. Added explicit TTL handling after digest checks and a retention assertion in databaseRecovery.test.js. all172b.log passed 137/137 with no skips in 182.54 s. Restored 127 collections and 1,266 documents. Restored login, campus, class, student and fee balance passed through the API in 14.66 s including restore. |

## 19 December 2026 • Scoped in-app publication, scheduling and acknowledgement v2.0.173

Windows, Node 22.19.0, Chrome and MongoDB 7.0.24. Company build passed in 12.63 s. School build passed in 39.51 s after fixing the controlled preference input.

| Check | Expected | Observed |
| --- | --- | --- |
| companyNotices.test.js | Isolation across read, publish, update and archive, version conflicts, deduplicated receipts, revoked scheduler and exam privacy | API and real database assertions passed. |
| companyNoticeBrowser.test.js | Template CRUD, cancellation, company publication, school opt-out across reload, acknowledgement, archive and local draft to inbox | A checkbox did not change immediately in noticeUI173.log. Fixed feedback on click and rollback on save failure. noticeUI173b.log passed 5/5 combined browser and API checks. Added waits for network idle at navigation to avoid a preview socket disconnect. |
| Full isolated regression and recovery | Both production apps and restored login, campus, class, student and fee balance | all173.log passed 142/142 in 215.15 s. Zero skipped and no reported browser errors. Restored 127 collections and 1,328 documents. The restored API checks passed in 18.90 s including restore. |

## 19 December 2026 • Company integration checks and provider history v2.0.174

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Company build passed in 12.56 s and school in 46.93 s.

| Check | Expected | Observed |
| --- | --- | --- |
| companyIntegrationChecks.test.js | Owner-only checks, denied arbitrary input, redacted history and recovery of interrupted attempts | MongoDB ping and writable replica passed, five external services blocked in isolated configuration, stale attempt recovered. |
| companyNoticeBrowser.test.js | Access via sidebar, database retry, history after refresh and filter blocked services | Passed. A Vite socket disconnect appeared during full page navigation. Changed the test to use View all on the dashboard and retained the preference reload. checks174b.log passed 2/2 with clean browser and proxy output. |
| Full isolated suite and recovery | Both production portals and restored HTTP data | all174.log passed 144/144 with zero skipped in 220.54 s. One Vite proxy disconnect during the earlier navigation, browser errors empty. Restored 128 collections and 1,357 documents. Login, school, class, student and fee balance passed through the restored API in 15.93 s including restore. |
| Separate configured provider checks | Reachability with no message or file sent | Cloudinary Admin API ping passed. SMTP verify returned 525. No mail delivered. Merchant, WhatsApp and ClamAV tests blocked. |

## 19 December 2026 • Worker monitoring and incident resolution v2.0.175

Windows, Node 22.19.0, Chrome, MongoDB 7.0.24. Company build passed in 11.73 s and school build in 50.06 s.

| Check | Expected | Observed |
| --- | --- | --- |
| companyIntegrationChecks.test.js | Current worker samples, no leak of owner notes, guarded transitions and retained timeline | opsHttp175.log passed 2/2 including duplicate transition rejection, inactive WhatsApp and active worker checks. |
| companyNoticeBrowser.test.js | Read current report worker state, create, acknowledge, resolve, reload and filter | opsUI175.log passed 3/3 with no browser errors. |
| Full isolated regression and recovery | All tests and restored API | all175.log passed 146/146 in 224.39 s with no skips and no reported browser errors. Restored 130 collections and 1,383 documents. Restored login, campus, class, student and fee balance passed through HTTP in 22.59 s including restore. |

## 19 December 2026 • Company settings and registration enforcement v2.0.176

Windows, Node 22.19.0, Chrome and MongoDB 7.0.24. Production builds completed for platform-admin (14.89 s), frontend (70 s), landing (6.71 s) and website (7.62 s and service worker generation). The Vite chunk-size and Browserslist notices and Node util._extend deprecation remain advisory.

| Check | Expected | Observed |
| --- | --- | --- |
| companyNoticeBrowser.test.js | Save, reload, revision conflict, invalid fields, server gateway guard, public response, trial inheritance, advisory, disable and re-enable public signup | Initial settings176.log caught the password signup returning 201 after closure. Added the missing registration check. The full suite confirmed 403 with no created user, registration at 201 after reopening and retention of the 17-day plan trial after reverting defaults. Google OAuth remains an external check. |
| npm run check:company-sandbox | Stop on missing credentials | preflight176.log exited 2, four merchant inputs and public staging origin missing. No merchant request was made. |
| ARION_BROWSER_TEST=1 node scripts/isolated-check.js --recovery | Passing regression, production Chrome and restored API | all176.log passed 147/147, skipped 0 in 253.39 s. The local restore rebuilt 131 collections and 1,398 documents. Login, school, class, student and fee balance were verified in 20.40 s including restore. |

## Admission to promotion v2.0.178

Build the school and platform clients. From backend run `node scripts/isolated-check.js --recovery` with ARION_BROWSER_TEST=1 and the local MongoDB binary configured. The focused workflow uses `tests/schoolLifecycleBrowser.test.js`, `tests/schoolLifecycleHttp.test.js`, `tests/enrollmentHttp.test.js` and `tests/studentPromotion.test.js`. Browser checks cover real school login, enquiry follow-up, application review, enrollment, CSV preview and commit, transfer, exam creation, hall ticket preview, split marks, publication, report rendering, promotion, calendar close and historical reload. The API suite covers cross-school access, timetable scope, duplicate and stale submissions, role checks, roll and capacity conflicts, all batch outcomes, fee history, disabled accounts and rollback. See [the school workflow guide](SCHOOL_PROGRESSION.md).

## Responsive web checks v2.0.179

Build the school portal from `frontend` with `npm run build`. With Chrome installed and `MONGOD_BIN` pointing to a local MongoDB executable, run this from `backend` in PowerShell.

```powershell
$env:ARION_BROWSER_TEST = '1'
node scripts/isolated-check.js tests/schoolLifecycleBrowser.test.js
```

The two school journeys run against separate schools on a disposable database. The phone journey starts at the public site, measures widths from 320 to 1440 CSS pixels, activates the five product previews and checks the demo submit button in portrait and landscape. It signs in at 360 pixels with touch enabled, uses the section controls and sidebar, and performs the same persisted lifecycle as desktop. Both runs check the page, dialog bodies and stacked records for horizontal overflow. The phone run also checks the calendar, discipline, leave and shift forms at 320 pixels and requests the school course list.

A wide report is allowed to scroll inside its own panel. The page should retain its width. Check physical devices separately for the virtual keyboard, browser chrome, font scaling and safe areas. The isolated checks use Chromium and block third-party requests.
