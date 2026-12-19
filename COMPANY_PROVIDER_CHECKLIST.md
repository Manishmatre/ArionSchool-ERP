# ArionexTech staging and provider acceptance

Local browser, API and restore evidence does not establish live provider delivery. Use separate staging accounts. Store values in the deployment secret manager. Record provider request IDs, redacted outcomes and date of testing in the release log. Keep customer information, tokens and keys out of Git, screenshots and tickets.

## Inputs for existing code paths

| Service | Required input | Acceptance evidence still needed |
|---|---|---|
| Hosting and tenancy | Company, school, landing and API HTTPS origins, permitted WebSocket origins, staging DNS zone, test subdomain and custom domain | Browser login, tenant resolution, trusted reverse proxy, TLS renewal, origin rejection and domain ownership |
| Database | Separate MongoDB replica set URI with transaction support, application JWT secret and expiry, optional bootstrap operator in a secret store | Build indexes, smoke test one authorized staging school, check request logs for leakage |
| Recovery | Read-only backup URI, external backup directory, scheduler time zone and schedule, independently escrowed 32-byte secret encoded as 64 hex digits, empty restore target | Run the [recovery procedure](DATABASE_RECOVERY.md) with approved staging data, record recovery time and verify uploaded files independently |
| Email | SMTP host, port, TLS mode, username, password, verified From address, frontend origin and controlled test inbox | Confirm inbox delivery, bounce handling and no plaintext password in the staff welcome message. Company invitation links currently require manual delivery |
| File storage | Cloudinary staging cloud name, API key and API secret, approved media policy and export location | Upload, authorized retrieval, blocked cross-school retrieval, deletion, byte accounting and restore |
| School payments | Razorpay test merchant key ID, key secret and webhook signing secret, sandbox webhook endpoint and account reconciliation access | Verify order, capture, replay, incorrect amount and settlement against the correct school. Existing school fee processing is separate from company licensing |
| WhatsApp | Test phone number ID, API token, webhook verification token, approved templates, consented recipient and callback origin | Outbound message, sender verification, callbacks, opt-out, rejection and retry |
| OAuth | Web and Android Google client IDs, approved web origins and Android signing fingerprints | Verify intended audience, account linkage and revoked access |
| AI | Newly issued server-side Groq key and approved non-sensitive test request | Revoke the previously disclosed key, verify a request and test unavailable-provider behavior without affecting school authentication |

Use [backend/.env.example](backend/.env.example) for variable names. An empty value is unconfigured. Configure only the services being tested.

## Company billing in staging

Use a separate Razorpay test merchant. Set COMPANY_RAZORPAY_MODE to test. Supply COMPANY_RAZORPAY_ACCOUNT_ID, COMPANY_RAZORPAY_KEY_ID, COMPANY_RAZORPAY_KEY_SECRET and COMPANY_RAZORPAY_WEBHOOK_SECRET through the server secret store. Register the public HTTPS API origin followed by /api/platform-admin/public/company-payments for payment.failed and payment.captured. Enable the merchant's intended capture policy. Keep test and production environments, databases and callback secrets separate. Do not send credentials through chat.

Run one failed attempt, retry the same order from the school help desk, verify capture and compare the invoice, amount and new term against the merchant dashboard. Redeliver the callback and verify only one paid invoice. Exercise Reconcile after withholding a callback. Retain redacted evidence. Live readiness requires separate sign-off after sandbox acceptance. The test suite uses isolated signed fixture deliveries and never makes provider requests.

Use the provider's [checkout integration guide](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) for the payment return and [webhook validation guide](https://razorpay.com/docs/webhooks/validate-test/) to configure callback testing. Verify reconciliation with the [order payments API](https://razorpay.com/docs/api/orders/fetch-payments/).

## Inputs for unfinished integrations

- Finance must specify tax identity, invoice numbering, discount, credit-note, refund and retry rules. No processor is charged by a cancellation or restoration.
- Provide an approved SMS vendor, transit credentials, sender registration, message templates and consenting test numbers. Specify outbound campaign consent, suppression and retention rules.
- Select monitoring, analytics and managed DNS providers. Provide a staging project, scoped service account, incident recipients and permitted test domains.
- Mobile acceptance later requires the Expo project, Android app ID and signing access, Apple developer team and bundle ID, push credentials, store testing access and representative test devices. Do not upload signing material into this repository.

These inputs are prerequisites for live acceptance. Several provider adapters and workflows still need implementation before these checks can pass.

## v2.0.165 • Sandbox preflight

From backend, run `npm run check:company-sandbox` with the dedicated COMPANY_RAZORPAY_ACCOUNT_ID, COMPANY_RAZORPAY_KEY_ID, COMPANY_RAZORPAY_KEY_SECRET and COMPANY_RAZORPAY_WEBHOOK_SECRET supplied through the server environment. Set COMPANY_STAGING_API_ORIGIN to the staging HTTPS origin. Verify its public accessibility and register the printed callback and event list against the same test merchant. Use `npm run check:company-sandbox -- --check-access` for a read-only order access check. A configuration pass alone proves neither reachability nor webhook delivery. Live verification is BLOCKED here.

## v2.0.166 • Test merchant refund evidence

Register refund.created, refund.processed and refund.failed alongside payment events. After completing a real test checkout, save the payment ID and invoice in the restricted test record. Request a partial refund, confirm the remaining balance, review the owner submission and compare the provider receipt, amount and status with the portal. Reconcile a missed callback, redeliver a signed event, check a failure and verify the remaining balance before the final refund. Check the original invoice and access dates again. Leave live evidence BLOCKED until these checks run against the dedicated merchant.

Use Razorpay’s [normal refund contract](https://razorpay.com/docs/api/refunds/create-normal/), [operation-specific idempotency headers](https://razorpay.com/blog/payment-gateway-webhooks-india/), [refund lookup](https://razorpay.com/docs/api/refunds/fetch-with-id/) and [refund events](https://razorpay.com/docs/webhooks/refunds/) to compare actual test records.

## v2.0.168 • Tax review

Compare the inclusive calculation with [CBIC Rule 35](https://cbic-gst.gov.in/pdf/23042019-CGST-Rules-2017-Part-A-Rules.pdf#page=28) and have finance check the applicable [invoice and credit note rules](https://cbic-gst.gov.in/gst-invoice-rules.html). Confirm the actual tax registrations, locations, rates, document series, filing route and rounding before release. The implementation rounds total tax to the nearest paise, half up, then assigns an odd split paise to the state or union territory component. It records approved credit notes separately. No statutory submission is made.

## v2.0.169 • Employee email verification

Set PLATFORM_ADMIN_URL to the approved console HTTPS origin. Configure SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM in the backend secret store. Set COMPANY_INVITE_EMAIL_ENABLED to true only for the intended environment. Use a consenting test mailbox. Confirm the server acceptance status, actual receipt, one-time activation and replacement of an older link. No inbox evidence exists in this workspace.

## v2.0.171 • Support delivery and scanning

Set COMPANY_SUPPORT_EMAIL_ENABLED only with the approved SMTP settings and HTTPS PLATFORM_ADMIN_URL. Configure the escalation rule with a consenting test agent and verify first response, a late case, a repeated check and actual inbox receipt.

Use [ClamAV INSTREAM](https://docs.clamav.net/manual/Usage/ClamdProtocol.html) on the API host with current definitions. Bind the service to loopback and set COMPANY_CLAMD_PORT. Set COMPANY_SCAN_REQUIRED=true in staging. Production always requires the scanner. Verify approved clean and rejection cases on uploads and downloads using staging data. No positive result is claimed in this workspace. The backend command `node scripts/isolated-check.js --require-scan scripts/check-company-file-policy.js` checks missing-scanner behavior in an isolated database.

## WhatsApp Cloud API v2.0.172

Keep WHATSAPP_CAMPUS_ID, WHATSAPP_BUSINESS_ACCOUNT_ID, WHATSAPP_PHONE_ID, WHATSAPP_APP_SECRET, a separate random WHATSAPP_VERIFY_TOKEN, WHATSAPP_GRAPH_VERSION and WHATSAPP_API_TOKEN in server environment only. Use one dedicated active campus per number. Public HTTPS callback path is /api/communications/whatsapp-webhook. Restrict proxy query logging. Restart workers after configuration. Subscribe to messages using [Meta webhook verification](https://developers.facebook.com/docs/graph-api/webhooks/getting-started) and confirm a controlled parent's explicit opt-in before checking the [text message contract](https://www.postman.com/meta/whatsapp-business-platform/request/8gvd47s/send-text-message). Verify a provider message ID, actual delivery, signed status updates, expired conversations, opt-out, invalid token and callback retry. Do not reuse production contacts for staging. Live acceptance BLOCKED.

## Integration check references v2.0.174

The operator page uses [Nodemailer verification](https://nodemailer.com/smtp#verifying-the-configuration) for TLS and SMTP authentication, [Cloudinary ping](https://cloudinary.com/documentation/admin_api#ping) for reachability and [Meta phone number lookup](https://www.postman.com/meta/whatsapp-business-platform/request/e9ady51/get-phone-numbers) for the configured business account. The current WhatsApp check inspects the first 100 returned IDs. These checks do not establish inbox receipt or upload acceptance. Last recorded callbacks indicate past activity only. Keep provider secrets in backend configuration and rotate them outside the app.
