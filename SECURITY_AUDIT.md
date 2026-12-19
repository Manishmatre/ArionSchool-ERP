# Security verification record

Highest severity findings, affected components and initial tests are in PROJECT_AUDIT.md. Prioritize server privileges, data scope and session validity over UI visibility. Check ownership before reading sensitive student or family data. Separate company operators from school owners. Use explicit membership rather than browser-selected school IDs. Restrict sensitive exports and backups to audited operators.

Use isolated disposable accounts for school A, school B, parent, student, staff, owner and platform administrator. Verify missing, inactive, revoked and incorrect credentials. Prove denied writes leave documents unchanged. Cover sockets, attachments, background jobs, aggregate reports, finance and AI separately. Never include bearer tokens, credential bodies or full database URIs in logs or reports.

Remaining assurance requires file access review, webhook replay and signing checks, rate-limit and dependency remediation, OAuth audience validation, processor review, and independent staging acceptance. See KNOWN_ISSUES.md for unresolved items.

## Foundation changes in v2.0.149

- Authenticated school owners are scoped to their assigned campus. Super admin rights require the platform role. Twenty-two controller helpers now share the school resolver. Review resource IDs, nested references and aggregate pipelines separately.
- Reset tokens are consumed by conditional database updates. Password changes compare the active hash and version. Role, school, email, status and password edits through User.save invalidate previous sessions. Audit direct updates separately.
- Socket handshakes verify the access token. Only the server assigns rooms. Dispatch rechecks recipient versions, roles and campuses in a batched read. Check-in events carry only a pass ID. No unauthenticated receipt generator is mounted. Production CORS permits configured origins.
- Student fee detail, receipt detail, concessions and collection now check the student relationship before disclosure or writes. AI summary access checks school and class assignment. No provider was used to test refusals.
- Remaining risk includes old routes with their own authorization, offline token retention, public uploads, credentials previously shared outside the repository, and incomplete subscription and quota enforcement. Rotate exposed credentials outside source control.

## Enrollment and recovery • v2.0.153 to v2.0.154

Initial credentials are generated server-side with node:crypto and delivered on no-store creation responses to authorized staff. Student creation no longer emails a password. Admission conversion rejects cross-school, student and parent requests. Review the older enquiry and bulk registration code separately before rollout. First-login rotation is still a follow-up.

The recovery CLI is separate from the HTTP app. It uses operator-supplied configuration and AES-256-GCM. Tests prove the wrong key, changed ciphertext and truncation fail before writing data. Clean destination checks prevent restoring over an existing school. A snapshot contains data for all tenants. Limit archive and restore access, separate keys from data and verify storage access, retention and monitoring in the target deployment.

## Student profiles • v2.0.155

Ordinary profile edits can no longer change schools, delete course payments, or create charges for an existing placement. The API validates the linked login, tenant, actor role and current academic record. Enrollment deactivation invalidates active student tokens and only enrollment-disabled accounts are eligible for automatic reactivation. A previously issued token was still denied after reinstatement. Review historical account state and manual suspension changes during withdrawal before rollout.

## Company boundary v2.0.156

Company employees are unassigned to schools. The protected API middleware limits them to the company router, identity, sign out and password change. Company resource handlers then check explicit grants and record ownership. School socket rooms are denied. Invitation links carry an expiring single-use token in a URL fragment. The database keeps only the hash. Membership edits revoke earlier tokens. The private invitation must be shared manually. Production access reviews, automated mail, MFA, scanning of support attachments and retention enforcement remain open.

Customer support obtains the school ID from the authenticated account. Only school administrators can read their school's public replies. Agents need access to the assigned ticket to download attachments. Internal notes are excluded from customer replies and file access. Tickets can be accessed to resolve billing suspension while other school modules remain subject to the existing school access checks.

## Company gateway v2.0.159

Company merchant credentials are separate from school fee credentials. Only the checkout key identifier is public. Raw callback signature validation precedes merchant, order, amount and currency checks. Authenticated checkout is scoped to the caller's school. Manual payment recording cannot assert processor verification. Provider secrets are suppressed by the isolated runner. Its synthetic account ID and one-time signing secret exist only in the local API and test processes. Provider key rotation, operational alerts, live callbacks and reconciliation still require controlled staging acceptance.
