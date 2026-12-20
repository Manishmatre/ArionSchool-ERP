# ArionSchool ERP by ArionexTech

The public site serves prospective schools. The school ERP and company console have separate builds. The website and landing distributions share ../shared/marketing. Publish one canonical site. The public builds use two original ArionSchool illustrations in frontend/public.

## Run locally

Install the lockfile dependencies with npm ci in website and landing. With the API on port 5000 run npm run dev -- --port 3001 in website. The development server proxies /api. Start the school application separately on port 3000.

Run npm run build in both public directories. Each build renders 29 HTML documents plus robots.txt, sitemap.xml and redirects. Use npm run preview after building to check routes. Configure a public API origin or a reverse proxy for static hosting.

## Configuration

| Build variable | Purpose |
| --- | --- |
| VITE_SITE_URL | Canonical origin, default https://arionschool.com |
| VITE_API_BASE_URL | Public API base including /api, default /api on this origin |
| VITE_LMS_BASE_URL | School login destination. An origin alone uses /login. Default https://app.arionschool.com in production |
| VITE_SUPPORT_EMAIL and VITE_SUPPORT_PHONE | Optional published contact channels |

Keep private configuration server-side. Serve directory indexes and static assets, forward /api before applying redirects and preserve 404 and 500 status codes with the matching HTML error files. Do not rewrite every path to the home page. Set short revalidation for HTML and immutable caching only for hashed assets.

## Acceptance

Build platform-admin, landing and website first. In backend, set MONGOD_BIN to a local mongod executable and optionally CHROME_PATH. Run node scripts/isolated-check.js scripts/check-public-website.cjs separately from the normal tests. It starts a disposable local database and API with external services disabled. Both distributions, sign-in to the company console, publication, enquiry types, attribution, accessibility and throttling are exercised. See ../SEO_AUDIT.md for results.
