# ArionSchool commercial execution record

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
