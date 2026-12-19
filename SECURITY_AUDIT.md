# Security verification record

Highest severity findings, affected components and initial tests are in PROJECT_AUDIT.md. Prioritize server privileges, data scope and session validity over UI visibility. Check ownership before reading sensitive student or family data. Separate company operators from school owners. Use explicit membership rather than browser-selected school IDs. Restrict sensitive exports and backups to audited operators.

Use isolated disposable accounts for school A, school B, parent, student, staff, owner and platform administrator. Verify missing, inactive, revoked and incorrect credentials. Prove denied writes leave documents unchanged. Cover sockets, attachments, background jobs, aggregate reports, finance and AI separately. Never include bearer tokens, credential bodies or full database URIs in logs or reports.

Remaining assurance requires file access review, webhook replay and signing checks, rate-limit and dependency remediation, OAuth audience validation, processor review, and independent staging acceptance. See KNOWN_ISSUES.md for unresolved items.
