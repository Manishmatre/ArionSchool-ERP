# Launch blockers

See PROJECT_AUDIT.md for severity, evidence, dependencies and test expectations. This register is intentionally open.

- P0 • partial coverage of owner isolation, password change and live notifications. Audit remaining aggregate reports, file access, legacy role checks, background jobs, remaining suspension paths and account recovery via SMTP. Test socket delivery across multiple backend processes before scaling horizontally.
- P0 • school setup now uses transactions. Academic rollover, legacy tenant migration, multi-school family billing restrictions, plan entitlements and financial reconciliation remain open. Review invoice retries, payment webhooks, custom-domain verification and permanent erasure separately.
- P0 • attendance management confirmation, QR, filtering, date boundaries and teacher scope require regression checks. Student and parent access must use verified links.
- P0 • encrypted MongoDB restore passed in isolation. Production scheduling and off-site replication are not enabled. Key escrow, storage ACLs, retention, uploaded-file recovery, server roles, rollback, alert delivery and tested recovery at school scale remain open. See [database recovery](DATABASE_RECOVERY.md).
- P1 • duplicate route definitions, unsupported role fallbacks, large bundles, browser data warnings, lack of complete browser, accessibility and performance evidence.
- External • SMTP and Google sign-in, payment merchant sandbox, notifications, storage, domains, GPS and device acceptance remain unverified. Review consent, retention, children's data, processor terms, billing and incident handling with qualified reviewers before launch.

- Mobile • Android export and focused checks succeeded. Expo lint initially reported 85 errors and 47 warnings across the app. The two modified JavaScript files now pass targeted lint. A separate root-wide scan including Node build scripts returned 91 errors and 47 warnings. Triage the full backlog and dependency audit before shipping. Native iOS, Android and offline logout still require device verification.

- P0 • direct school enrollment and admission confirmation now share a transaction. Student updates, transfers, imports, enquiry conversions and promotion still need the same placement and history guarantees. Legacy course enrollment and payments run after the school transaction and can fail separately. Review existing duplicate school codes and roll numbers and reconcile historical missing charges before rollout.
- P0 • direct creation returns a generated login to the creator once. Admission confirmation can create a new parent login with a distinct email and mobile. Existing family linkage, guardian verification, enforced initial password rotation and SMTP delivery still need acceptance. The admissions list currently loads a limited result set.
- P0 • calendar and class tests cover school owners and direct cross-school API requests. The platform academic picker, existing legacy records, teacher allocation and multi-year student promotion need separate browser verification.
