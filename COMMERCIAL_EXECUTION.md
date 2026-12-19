# ArionSchool commercial execution record

## Verified baseline on 19 December 2026

The company portal remains first. Work started from clean main at 88dad70. GitHub main matched that SHA. The application version, both web manifests and the backend manifest reported 2.0.159. The release checklist still records 2 of 18 gates. This count measures release evidence only.

The baseline checks ran before implementation on Windows with Node 22.19.0, MongoDB 7.0.24 and headless Chrome. Both npm run build commands exited 0 in platform-admin (11.68 s) and frontend (36.23 s). In backend the isolated-check.js --recovery run with ARION_BROWSER_TEST enabled passed 89/89 tests with zero skips in 81.51 s, including school and company browser workflows with empty error lists. Recovery rebuilt 103 collections and 451 documents, then checked sign-in, school, class, student and fee balance through the restored API. No customer database or live provider was used.

The first implementation target is report scheduling, history, failures and query cost. Track results per milestone. The school, mobile, infrastructure and release phases remain subject to the company-first order in the directive.

[Company tracker](COMPANY_PORTAL_TRACKER.md) · [Known issues](KNOWN_ISSUES.md) · [Release checklist](RELEASE_READINESS.md) · [Test strategy](TESTING_STRATEGY.md)
