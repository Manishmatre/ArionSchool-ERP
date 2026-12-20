# ArionSchool ERP MongoDB recovery

## Scope and goals

This is a logical snapshot of one application database. It includes all tenants in that database and requires restricted operator access. Use a dedicated MongoDB account with permission to read every application collection and list collections and indexes. Give restoration its own account and an isolated server. Never give the ERP application the backup key or restore credentials.

The default job runs on startup and daily at 02:00 UTC. The proposed target for the pilot is at most 24 hours of data loss and four hours to recover application service. These targets require a successful daily off-site copy, monitoring and drills at the intended school size. They are unapproved until measured under those conditions. The small test in [the verification record](TESTING_STRATEGY.md#database-recovery-20154) only measures local recovery.

## Set up an operator job

Run from the backend directory with the project's Node dependencies. Provision settings via a secret manager. The operator commands do not load the web application's environment file. Never put a URI with credentials or the key in a source file, a command argument or logs.

| Setting | Required value |
|---|---|
| ARION_BACKUP_MONGODB_URI | Read-only replica set connection URI with an explicit application database name. Use encrypted network connections outside the local drill. |
| ARION_BACKUP_DIR | Absolute directory outside the checkout, on a restricted volume with enough space. On Windows restrict the directory ACL to the operator account. |
| ARION_BACKUP_KEY | A secret manager generated random 32-byte key encoded as 64 hexadecimal digits. Keep an independent escrowed copy. |
| ARION_BACKUP_CRON | Optional UTC schedule for the worker. Default is `0 2 * * *`. |
| ARION_RESTORE_FILE | Exact path to a complete .ariondb archive. |
| ARION_RESTORE_MONGODB_URI | Separate restore URI naming a fresh, empty database. Use the prefix `arion_restore_` followed by 6–40 lowercase letters, digits or underscores. |

- Run `npm run db:backup` for one snapshot. The command returns the encrypted file path and record counts on success. Partial files are never published as completed backups.
- Run one `npm run db:schedule` worker under a supervisor for automatic snapshots. The worker requires a successful initial backup and prevents overlapping jobs within that process. Do not run multiple replicas. Capture failures and alert on stale or absent files. A running worker alone provides no evidence of delivery.
- Replicate completed archives to private immutable storage in a separate failure domain. Record key version, archive name, completion time and counts in a restricted inventory. Confirm the remote copy can be read. Keep earlier keys for the archives they protect. Test a restore with a new key before retiring any old key.
- Set retention with the school's data owner for the relevant data classes, deletion obligations and holds. Apply it to local storage and remote copies. The worker does not delete historical files. Restrict access to retained data and reapply required deletions before bringing a recovered database online.

## Restore drill and recovery

1. For a local drill start `npm run test:recovery` with a local MongoDB server binary on PATH or in MONGOD_BIN. This launches an isolated replica set, creates test records and verifies encrypted recovery through a second API process. All test data and keys are temporary.
2. For an actual incident isolate the faulty deployment, pause writes and jobs, preserve the current database and logs, establish the recovery point, and record the authorized incident lead. Recover the selected archive and matching key from separate storage. Verify the inventory and storage source.
3. Provide only the restore URI, file and backup key to `npm run db:restore`. The command authenticates the entire archive before any database writes, refuses a populated destination, reconstructs indexes and compares every collection's record count and ordered BSON digest. A failed write can leave a partial target. Quarantine that database and use a new empty destination for another attempt.
4. Launch an isolated API on the restored database with a fresh JWT signing secret and all outbound providers disabled. Check administrator login, school isolation, student placements, guardian links, fee subtotals, receipts, attendance and examination records against the recovery point. Reconcile payments and changes made since the snapshot. Restore uploaded files separately and check that file access remains restricted.
5. Keep the old environment available for rollback. Obtain approval before directing production traffic to a validated replacement, reconfigure backup jobs to use an approved application database name, and resume jobs and integrations once. Record actual data loss, times, exceptions and follow-up actions. Never switch traffic to an unverified restore.

## Limits

The tool uses a MongoDB snapshot session for records and compares collection metadata before and after. Avoid DDL and migrations during capture. Keep enough snapshot history to finish reading the database. It supports standard application collections with default options and ascending or descending indexes including unique, sparse and single-field TTL indexes with a non-negative integral expiry up to 2,147,483,647 seconds. The restore verifies every collection's records before recreating indexes. MongoDB can then remove expired records from an older snapshot according to the restored policy. It refuses unsupported options, views and specialized indexes. The archive contains gzip-compressed data encrypted with AES-256-GCM and a fresh nonce, with a 60 GiB compressed payload ceiling. The service checks authenticated bytes again during restore to detect concurrent modification.

This procedure excludes MongoDB server users and topology, external object storage, payment provider state, environment secrets and point-in-time replay. Use separately tested infrastructure and file backups and provider reconciliation. Production scheduling, off-site replication, key escrow, alert routing and recovery at production scale remain unverified.
