# Database review

Mongoose uses one MongoDB application database. SchoolCampus maps to franchises and registers the Franchise alias. Most records reference franchise, SchoolSubscription uses school. User.franchise is the primary campus. TenantMembership has a unique user/school pair and assignment metadata but is not a universal authorization mechanism. Do not assume membership across an owner's schools.

The initial scan saw 146 explicit index declarations and 56 unique field declarations. These counts include overlapping definitions. Inspect deployed indexes before any migration. No production indexes were dropped. AcademicSession has a compound name constraint and a nonunique current flag. Multiple current years, cross-school references, and missing tuition allocations need reconciliation before adding stricter constraints.

For releases capture an encrypted backup, restore into an isolated database, compare collection counts, per-school financial totals, representative references and indexes, record durations and obtain approval of actual RPO/RTO. No restore objectives have been measured. Use a transaction-capable replica set, preflight duplicate and orphan reports, apply additive migrations before switching readers and retain rollback snapshots. Never use staging fixture cleanup against a shared deployment.
