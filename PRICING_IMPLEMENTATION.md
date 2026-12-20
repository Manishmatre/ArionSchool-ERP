# First-Year Launch Offer • v2.0.189

## COMPLETED AND VERIFIED

The public pricing page calculates ₹1 per student each month during year one. At 100, 500 and 1,000 students it displays ₹100, ₹500 and ₹1,000 per month. A custom enrolment from 1 to 10,000,000 whole students is accepted. These are quote estimates. The page directs schools to contact ArionexTech for renewal pricing and confirm charges and included modules in writing.

Standard and Premium options are shown in the published comparison only if configured by the company. The table uses the actual billing cycle, currency, limits, storage, trial and allowed modules from `GET /api/platform-admin/public/plans`. Custom and enterprise requests use the existing quote workflow.

`POST /api/platform-admin/public/leads` accepts optional `offer=launch` only with a quote, student count and no catalog plan. It stores `SCHOOL_FIRST_YEAR` in the existing lead offerCode and the company inbox labels it explicitly. Published-plan checks still apply independently. The launch request creates no plan, entitlement, payment, invoice or subscription. No database migration is required.

## BLOCKED — EXTERNAL DEPENDENCY

Promotional checkout is pending. The existing subscription plan has a fixed price per cycle, with no agreed launch-to-renewal rule. Confirm renewal, eligible enrolment and changes during the year, taxes, setup, onboarding, SMS, WhatsApp, provider costs, discounts and module availability before implementing billing. Real payment validation requires merchant credentials and a configured webhook. Existing customers are untouched.
