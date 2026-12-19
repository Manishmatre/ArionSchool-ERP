# Launch blockers

See PROJECT_AUDIT.md for severity, evidence, dependencies and test expectations. This register is intentionally open.

- P0 • partial coverage of owner isolation, password change and live notifications. Audit remaining aggregate reports, file access, legacy role checks, background jobs, campus suspension and account recovery via SMTP. Test socket delivery across multiple backend processes before scaling horizontally.
- P0 • provisioning and academic rollover need atomic persistence. Subscription enforcement and financial history need reconciliation.
- P0 • attendance management confirmation, QR, filtering, date boundaries and teacher scope require regression checks. Student and parent access must use verified links.
- P0 • no verified backup restore or recovery measurements.
- P1 • duplicate route definitions, unsupported role fallbacks, large bundles, browser data warnings, lack of complete browser, accessibility and performance evidence.
- External • SMTP and Google sign-in, payment merchant sandbox, notifications, storage, domains, GPS and device acceptance remain unverified. Review consent, retention, children's data, processor terms, billing and incident handling with qualified reviewers before launch.

- Mobile • Android export and focused checks succeeded. Expo lint initially reported 85 errors and 47 warnings across the app. The two modified JavaScript files now pass targeted lint. Triage the full backlog and dependency audit before shipping. Native iOS, Android and offline logout still require device verification.
