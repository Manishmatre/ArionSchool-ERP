# API review

Express routes use /api and bearer tokens. The legacy guard also accepts tokens in query strings. Migrate download clients before removing that transport. Avoid logging tokenized URLs. The baseline throttles production API requests at 200 per 15 minutes per IP, with an additional 20 per minute on login and registration. No public versioning or universal API-key scope contract was verified.

- auth and users own sign-in, profile and session revocation. Test invalid identity, disabled accounts, stale tokens and tenant filtering.
- platform-admin contains public lead, configuration and availability endpoints plus protected school management. subscriptions also has plan and assignment writes. Protect both surfaces independently.
- students, attendance and academics (also academic) consume shared school identifiers. Validate every referenced record server-side. Include legacy route aliases in tests.
- reports and ai aggregate records. Authentication alone does not authorize access to a school's revenue or student summaries.
- payments/razorpay receives external payment events. Require signature validation against original bytes, event deduplication, amount and beneficiary matching, durable posting and replay tests before activation.
- uploads, template assets, Socket.IO and background tasks also need access checks. No assumption of private storage based on a URL prefix.

There were 432 direct router method declarations at baseline, excluding chained route methods. Full request/response contract and per-endpoint verification are pending.

## v2.0.149 contract changes

- PUT /api/users/change-password needs currentPassword and newPassword. A successful request revokes the current session. POST /api/auth/logout revokes other tokens at the same version. Login responses carry id and _id.
- /api/reports is restricted to administrators and accounting. Subscription plan mutations are platform operations. Student, fee, AI and visitor routes check additional ownership and assignment rules. AI student summaries reject unavailable data.
- Socket.IO requires auth.token and ignores caller-selected identity and room IDs. Configure the reverse proxy for /socket.io or set VITE_SOCKET_URL. The old temporary receipt-generation endpoint is removed.
