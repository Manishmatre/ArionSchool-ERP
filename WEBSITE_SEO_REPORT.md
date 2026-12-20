# Website SEO and performance • v2.0.189

## v2.0.190 • COMPLETED AND VERIFIED

Repeated the five public tests after the company empty-state fix. Both static builds, all 960 link checks across 29 destinations, the 320 px layout, keyboard actions, calculator, live plan table and five persisted enquiries passed. Chrome measured local load 319 ms, LCP 1,804 ms and CLS 0 on that run.

**COMPLETED AND VERIFIED** • Both Vite distributions render 31 static documents. Each has a unique title, description and H1. The 28 indexable pages are in the sitemap. Login and both error documents remain excluded. Canonicals, redirects, error statuses, robots, image alternatives, Open Graph and Twitter metadata were checked against the builds. Added image dimensions and Twitter image text, Article markup for the pilot guide and ItemList markup for the nine module walkthroughs.

The public site test followed the rendered link graph (960 links and 29 destinations), checked 1440, 820, 390 and 320 px widths, keyboard navigation, six invalid calculator entries, filter state, workflow steps and axe checks. The original scroll reveal faded offscreen text below the target contrast. The corrected animation moves content at full opacity. No reported axe violations, horizontal overflow or unexpected browser errors remained.

The isolated local Chrome runs measured homepage LCP 1,792 and 2,404 ms, CLS 0 in both, and load event 254 and 427 ms. These are two local measurements under varying CPU load. They do not establish field Core Web Vitals or INP. The original hero WebP is 293,384 bytes. Secondary art and mobile screenshots are lazy loaded. No third-party illustration host is used.

Five website checks passed with `node scripts/isolated-check.js scripts/check-public-website.cjs` from backend. They exercised the company publishing control, live comparison, launch and catalog quote forms, dedicated walkthrough request, contact question, idempotency, invalid offer combinations, quota enforcement, MongoDB persistence and the company lead inbox.

**IN PROGRESS** • Production registration, indexing and field metrics require a deployed environment. No deployment was performed.
