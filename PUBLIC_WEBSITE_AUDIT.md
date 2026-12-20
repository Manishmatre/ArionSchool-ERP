# Public website audit

## 20 December 2026 • School product website v2.0.186

Replaced the sample portal on both public builds and the signed-out ERP homepage with one school purchasing journey. The two locally served original illustrations, reduced-motion support, department selector, feature links and demo form are shared. Customer access is separate. Updated page metadata and removed the preview components.

Website, landing, ERP and company console builds passed. Chrome and the isolated API passed 5/5 public tests and 2/2 desktop and phone lifecycle tests. Verified layouts from 320 to 1440 pixels, links, enquiries and transfers through year close. No deployment or live providers. Mobile workflow repairs are next.

## Baseline at aa65bdd

The website (Vite 7) and landing (Vite 5) entries had duplicate single-page React implementations. Both used the shared sample portal, the public subdomain check and a demo POST. They lacked route-specific HTML, metadata, sitemap, resources and policy pages. The default API target was a developer machine. The website README described an obsolete business. The separate Vite 4 school app has public entry, login, recovery and verification routes. The platform-admin build is the company console.

The lead handler previously returned the whole CRM row and assumed a principal, CBSE and a size range. The legacy plan GET seeded an empty database and exposed every active price. These are unsuitable inputs for a public comparison.

## Commercial controls in v2.0.183

Only active plans with explicit publication are visible. Both anonymous plan reads project commercial fields. No public read creates a plan. Publishing is a company administrator action. The legacy plan manager keeps authenticated access. Existing documents require no bulk rewrite.

Public enquiries accept bounded text, require contact details, screen a honeypot, and limit each address to eight requests in 15 minutes. The CRM stores intent, source, channel, medium, campaign and optional public plan. A sparse unique index on the optional submission reference prevents duplicate concurrent retries. Confirm the index is built at rollout. Removing publication hides the plan and does not delete contracts. Rolling back to the old anonymous catalogue would expose private prices, so retain the publication guard.

## Website v2.0.184

The two distributions now render the shared catalogue. The local user journey from pricing through the CRM, three enquiry types, throttling and metadata passed in the isolated acceptance command. The website and ERP have different origins. See website/README.md for setup and SEO_AUDIT.md for counts and open checks. Keep the existing portal accessible during any DNS cutover. The sparse index supersedes the unreleased partial index from v2.0.183. No database migration or published price is required for existing records.
