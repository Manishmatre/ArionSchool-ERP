# Public discovery and content checks · 20 December 2026

## 20 December 2026 • School product website v2.0.186

Replaced the sample portal on both public builds and the signed-out ERP homepage with one school purchasing journey. The two locally served original illustrations, reduced-motion support, department selector, feature links and demo form are shared. Customer access is separate. Updated page metadata and removed the preview components.

Website, landing, ERP and company console builds passed. Chrome and the isolated API passed 5/5 public tests and 2/2 desktop and phone lifecycle tests. Verified layouts from 320 to 1440 pixels, links, enquiries and transfers through year close. No deployment or live providers. Mobile workflow repairs are next.

## Intent and editorial decisions

The review looked at a [school ERP comparison](https://studybase.in/blogs/best-school-erp-software-india/), [pricing presentation](https://ellifo.com/pricing.html), [school workflows](https://www.proems.in/solutions/schools/) and [student records](https://www.classcare.in/features/student-management/). This is qualitative search intent research. No rank, keyword volume or growth estimates were measured.

| Visitor question | Destination and next step |
| --- | --- |
| Which online school ERP or school administration system should we shortlist? | Home, school management software, solutions and the ERP comparison guide. Compare tasks, migration, access and support before requesting a demo. |
| How can we migrate the student register and process admissions? | Student information system, register migration checklist and admissions. Follow application, duplicate checks, enrolment and handover. |
| How does a teacher check a class list, take attendance or publish marks? | Timetable, teacher management, attendance, examinations and results. Open the applicable demonstration or year-end guide. |
| What does fee management cover and how much does it cost? | Fee workflow, daily reconciliation, pricing and custom proposals. Prices come from the live published catalogue. |
| How will parents communicate and view multiple children? | Parent and student portals, integrations and mobile applications. Explain account linking, provider and pilot limits. |

The shared page catalogue supports related articles, tutorials, comparisons and guides. Require verifiable permission and evidence before adding customer stories. No duplicate city pages.

## Measured against the local production builds

Run the independent website check described in website/README.md. It uses disposable school fixtures, headless Chrome and unmodified HTTP responses. External navigation and service worker caching are disabled in the automation.

- 29 server-readable HTML documents per build, each with distinct title, description and H1. Both builds returned 301 with the query preserved for the tested slashless route, 404 for an unknown route and 500 for the error document. Check these again at the real host.
- 26 canonical sitemap entries, including four guides. Portal access and the two errors are noindex. The API is excluded from the sitemap. Robots points at the generated sitemap. Verify the production origin before publishing a single distribution.
- The test parses JSON-LD, checks Organization and type coverage, breadcrumbs, article presence and FAQ count. The home page describes the software product without reviews or invented offers. Automated parsing is separate from search engine eligibility.
- 783 same-site links on 27 pages reached all 27 destinations. No page overflow at widths 320, 390, 820 or 1440. All inspected images loaded with alt attributes. Keyboard navigation, preview tabs, FAQ expansion, mobile menu and steps were exercised.
- The initial axe-core scan flagged colour-only breadcrumbs. After underlining them the repeat desktop scan on all 27 destinations reported zero violations for WCAG 2.0/2.1 A and AA tags. Manual screen reader, zoom and real-device checks remain open.
- Website production bundle approximately 65.1 kB JavaScript and 6.0 kB CSS gzip, hero WebP 287.44 kB. Local Chrome sampled LCP 2624 ms, load event 439 ms and layout shift sum 0 during parallel regression. The earlier run recorded 2488 ms, 642 ms and 0. The v2.0.185 repeat measured 2552 ms, 376 ms and 0 respectively. These are desktop lab observations under changing local load. Field LCP, CLS and INP need traffic on an approved host. See [Web Vitals measurement guidance](https://web.dev/articles/vitals).

## Release gates

Verify the origin, API reverse proxy, portal URLs, error mapping, cache invalidation after the previous SPA, CDN headers, provider setup, legal review, index inspection, external links, representative mobile devices and field measurements. No live search submission, release or deployment occurred.
