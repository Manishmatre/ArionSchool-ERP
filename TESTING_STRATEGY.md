# Verification strategy

Baseline commands are npm test in backend and npm run build separately in frontend, platform-admin, landing and website. Record test counts including skipped cases. Use disposable staging only for writes. Review console and API errors, reload after saves, compare independent database reads, and assert denial and rollback. Repeat at narrow and desktop widths. Never send real credentials or school data to test providers.

## Required end-to-end journeys

1. Super Admin creates a school.
2. School completes onboarding.
3. School selects a subscription plan.
4. School administrator configures academic sessions.
5. Administrator creates classes, sections and subjects.
6. Counsellor receives an admission enquiry.
7. Enquiry becomes an admitted student.
8. Student receives a fee structure.
9. Accountant records a payment.
10. Receipt is generated.
11. Teacher marks attendance.
12. Parent sees attendance.
13. Teacher creates homework.
14. Student submits homework.
15. Teacher creates an examination.
16. Marks are entered and approved.
17. Report card is generated.
18. Parent views results.
19. Administrator promotes students.
20. School renews its SaaS subscription.

Each item requires a browser run, server responses and persisted state. The baseline does not establish these journeys. Exercise boundary dates, duplicate submissions, interrupted requests, invalid files, missing permissions, suspended accounts and cross-school references on each affected path.

## Scale and resilience

Measure cold and warm API latency and error rates at 100, 1,000 and 5,000 students per school. Include concurrent attendance writes, rollovers, imports, financial callbacks, worker retries and backup recovery. Record hardware, concurrency, dataset size and p50/p95 before setting supported limits. No production capacity is inferred from build time.
