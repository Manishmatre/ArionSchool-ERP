# Capacity audit

The Express application shares one MongoDB database. The configured pool in backend/config/db.js has a maximum of ten connections per process. server.js defines a graceful shutdown path and IP limits and trusts one proxy hop. Validate that topology at deployment. Socket admission windows, local files and limiter state cannot be assumed to span replicas. A concurrent development regression previously reached a socket limit. Serial browser acceptance is not evidence of capacity.

The lead inbox previously returned all matching rows with histories. It now returns 25 by default, caps pages at 100 records, excludes interaction arrays and treats searches literally. Check query plans on representative CRM cardinalities before adding text or compound indexes. The catalogue is opt-in, field-limited and uncached to honor withdrawals. Keep authenticated and tenant-specific responses out of public caches.

Next measure the critical reads, transactions and worker lag separately with isolated tenants. Track application CPU, RSS, pool waits, database resource use and failure recovery at each ramp. Assess shared limits, object storage, socket fan-out and atomic worker leases before adding replicas. Retain tenant predicates, transaction boundaries, validation and encrypted recovery. No million-user or multi-node capacity is verified.
