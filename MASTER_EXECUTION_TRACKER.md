# ArionSchool ERP execution tracker

## 20 December 2026 • Public website and CRM acceptance v2.0.184

COMPLETED AND VERIFIED locally. Both public builds now share 23 requested destinations and four guides with static HTML, social metadata, sitemap and error documents. School, company, website and landing builds passed. The isolated Chrome website check passed 5/5 including company publication, live quote, demo, contact, pricing filters, saved attribution and rate limiting. The full suite passed 153/153 with zero skips. The first backup drill rejected the new partial index. The unique sparse replacement preserves retry protection. A fresh backup and restore verified login, school, class, student and fee balance with 131 collections and 1,620 documents in 21.901 s from restore start through API checks. See SEO_AUDIT.md and PUBLIC_WEBSITE_AUDIT.md.

Hold live release. Confirm canonical host, routing, public plan selections, privacy and terms approval, CDN and real-device acceptance. No deployment. Next address mobile session persistence and family document access.

Baseline on 20 December 2026 was clean main at aa65bdd, v2.0.182. The directive starts at v2.0.178. The admissions and annual results checkpoints are already present. Keep SCHOOL_PROGRESSION.md and the production browser regression in scope.

| Milestone | Evidence and remaining gate |
| --- | --- |
| Repository inventory | Reviewed the development and company trackers, readiness and known issues, API, database, school progression, security, recovery, and mobile guides. There are four React builds, one Expo project, one Express API and shared MongoDB. |
| v2.0.183 public catalogue and CRM | 4/4 focused checks passed with disposable MongoDB. Existing prices stay private until an owner opts in. Website-to-console verified at v2.0.184. |
| Public site and discovery | Local verification passed. See PUBLIC_WEBSITE_AUDIT.md and SEO_AUDIT.md. |
| Android and iOS | See MOBILE_APP_AUDIT.md. Validate sessions and account changes before expanding role workflows. |
| Academic operations | Preserve progression and results. Next verify allocation, timetable conflicts, staff availability, attendance, homework and review. |
| Company operations | Continue the open gates in COMPANY_PORTAL_TRACKER.md including live provider acceptance. |
| Capacity and security | See SCALABILITY_AUDIT.md, KNOWN_ISSUES.md and SECURITY_AUDIT.md. No production load claim. |
| Commercial launch | Hold. Require operator approval for deployment and evidence for each open release gate. |
