# Release decision

**Hold commercial launch.** Score = passed acceptance gates divided by the 17 criteria in section 17 of the directive, equally weighted. No partial credit. This is an evidence score, not a percentage of code written. At baseline 1/17 (5.9%) passes.

- [x] Production web builds for ERP, console and both public sites
- [ ] Critical runtime errors excluded across supported clients
- [ ] Core school operations verified end to end
- [ ] Tenant boundaries verified across all sensitive resources
- [ ] Authentication and permissions verified across roles
- [ ] Server subscription restrictions verified
- [ ] Financial accuracy and transaction history reconciled
- [ ] Student, parent and teacher workflows verified
- [ ] Exams and attendance calculations verified
- [ ] Critical and high security issues closed
- [ ] Required unit, integration and end-to-end suites pass
- [ ] Performance measured against accepted targets
- [ ] Encrypted backup successfully restored
- [ ] Production configuration validated and documented
- [ ] Monitoring and error reporting verified
- [ ] New school onboarding accepted
- [ ] User guides, limitations and external dependencies reviewed

## Deployment and recovery

Separate staging and production MongoDB credentials, upload buckets, SMTP, OAuth clients, AI and payment accounts. Set MONGODB_URI, JWT_SECRET, JWT_EXPIRE, NODE_ENV, FRONTEND_URL, PLATFORM_ADMIN_URL, LANDING_URL and allowed socket origins via a secret manager. Validate HTTPS, proxy trust, body limits, private files, domain ownership, logging redaction, health and readiness probes, alert delivery, worker uniqueness and retries. Before release preserve the previous build and restore-tested backup. Run migrations and canary smoke checks. Roll back traffic on errors, reconcile intervening writes before restoring data. No production deployment is authorized by a successful local build.

## Pilot onboarding

Verify school contact and campus, plan and trial dates, profile, year and terms, classes, sections and subjects, staff assignments, fee policies and role invitations. Map spreadsheet fields, verify encoding and dates, preview rejected rows, resolve duplicate identities and reconcile per-class counts and opening balances. Confirm student and guardian links in separate sessions. Obtain school sign-off before invitations and billing.

## Foundation checkpoint v2.0.149

80/80 local tests pass, including one owner web journey and selected tenant denials. Cross-role, payment, operational and recovery acceptance remains incomplete. Gate count unchanged at 1/17 (5.9%). See [test evidence](TESTING_STRATEGY.md#foundation-20149).

## School onboarding v2.0.150

The two tested browser journeys passed. Plan limits, self-service verification, domain setup, live provider acceptance and the other core journeys remain open. No new release gate met. Score 1/17 (5.9%).

## Academic calendar v2.0.151

85/85 local tests pass. No additional launch gate met. School-wide workflow and recovery coverage is still incomplete. Score 1/17 (5.9%).

## Classes and sections v2.0.152

85/85 tests passed on a disposable replica set. Section capacity races, the wider admissions lifecycle and cross-role acceptance remain open. No additional launch gate met. Score 1/17 (5.9%).

## Enrollment v2.0.153

86/86 passed locally, including both school enrollment paths. The wider school, finance and recovery gates are still open. Score 1/17 (5.9%).
