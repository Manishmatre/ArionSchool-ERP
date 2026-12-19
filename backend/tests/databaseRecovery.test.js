const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { MongoClient, ObjectId, Long, Decimal128 } = require('mongoose').mongo;
const { run } = require('../scripts/recovery');

test('encrypted recovery restores data and indexes to a clean database and refuses unsafe inputs',
  { skip: process.env.ARION_ISOLATED_TEST !== '1', timeout: 90000 }, async t => {
    const base = new URL(process.env.MONGODB_URI);
    assert.equal(base.hostname, '127.0.0.1');
    assert.match(base.pathname, /^\/arion_staging_[0-9a-f]{16}$/);
    const slug = randomBytes(8).toString('hex');
    const client = new MongoClient(base.href);
    await client.connect();
    const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'arion-recovery-'));
    t.after(async () => {
      await client.close();
      await fs.rm(folder, { recursive: true, force: true });
    });
    const source = client.db('arion_drill_' + slug);
    const destination = client.db('arion_restore_' + slug);
    const uri = db => base.href.replace(base.pathname, '/' + db.databaseName);
    const key = randomBytes(32).toString('hex');
    const config = {
      ARION_BACKUP_MONGODB_URI: uri(source), ARION_BACKUP_DIR: folder,
      ARION_BACKUP_KEY: key, ARION_RESTORE_MONGODB_URI: uri(destination)
    };
    const students = source.collection('students');
    const school = new ObjectId();
    const child = new ObjectId();
    const email = 'private-' + slug + '@example.org';
    const born = new Date('2014-06-30T00:00:00.000Z');
    await source.createCollection('empty');
    await source.collection('schools').insertOne({ _id: school, name: 'विद्यालय', students: [child] });
    await students.createIndex({ franchise: 1, admissionNumber: 1 }, { unique: true, sparse: true });
    await students.insertOne({ _id: child, franchise: school, admissionNumber: 'A-1', email, born, active: true });
    await source.collection('fees').insertOne({
      student: child, amount: Decimal128.fromString('101.50'), externalId: Long.fromString('987654321098765432')
    });
    const documents = source.collection('documents');
    await documents.createIndex({ receivedAt: 1 }, { expireAfterSeconds: 2592000 });
    await documents.insertMany(Array.from({ length: 212 }, (_, i) => ({
      student: child, receivedAt: new Date(), seq: i, scan: randomBytes(6000)
    })));
    await assert.rejects(run('schedule', { ...config, ARION_BACKUP_CRON: 'invalid' }), /schedule/);
    await assert.rejects(run('backup', { ...config, ARION_BACKUP_KEY: '' }), /key/);
    const started = Date.now();
    const saved = await run('backup', config);
    const backedUp = Date.now();
    assert.deepEqual(await fs.readdir(folder), [path.basename(saved.file)]);
    const bytes = await fs.readFile(saved.file);
    assert.equal(bytes.includes(Buffer.from(email)), false);
    const opts = { ...config, ARION_RESTORE_FILE: saved.file };
    await assert.rejects(run('restore', { ...opts, ARION_RESTORE_MONGODB_URI: uri(source) }), /destination/);
    await assert.rejects(run('restore', { ...opts, ARION_BACKUP_KEY: randomBytes(32).toString('hex') }));
    const damaged = path.join(folder, 'damaged.ariondb');
    bytes[100] ^= 1;
    await fs.writeFile(damaged, bytes);
    await assert.rejects(run('restore', { ...opts, ARION_RESTORE_FILE: damaged }));
    await fs.truncate(damaged, 40);
    await assert.rejects(run('restore', { ...opts, ARION_RESTORE_FILE: damaged }));
    assert.equal(await destination.listCollections().hasNext(), false);
    await students.updateOne({ _id: child }, { $set: { active: false } });
    const beginRestore = Date.now();
    const restored = await run('restore', opts);
    const elapsed = Date.now() - beginRestore;
    assert.equal(saved.documents, 215);
    assert.equal(restored.documents, saved.documents);
    assert.equal(restored.collections, 5);
    assert.equal(await destination.collection('empty').countDocuments(), 0);
    const ttl = (await destination.collection('documents').indexes()).find(index => index.key.receivedAt === 1);
    assert.equal(ttl.expireAfterSeconds, 2592000);
    const recovered = await destination.collection('students').findOne({ email });
    assert.equal(recovered.active, true);
    assert.equal(recovered.born.toISOString(), born.toISOString());
    const campus = await destination.collection('schools').findOne({ _id: recovered.franchise });
    assert.equal(campus.name, 'विद्यालय');
    assert.ok(campus.students[0].equals(recovered._id));
    const fee = await destination.collection('fees').findOne({ student: recovered._id });
    assert.equal(fee.amount.toString(), '101.50');
    assert.equal(fee.externalId.toString(), '987654321098765432');
    await assert.rejects(destination.collection('students').insertOne({
      franchise: school, admissionNumber: 'A-1'
    }), { code: 11000 });
    await assert.rejects(run('restore', opts), /not empty/);
    assert.equal((await students.findOne({ _id: child })).active, false);

    // Exercise the operator executable and the real UTC timer in a short-lived process.
    const scheduled = path.join(folder, 'scheduled');
    await fs.mkdir(scheduled);
    const worker = spawn(process.execPath, [require.resolve('../scripts/recovery'), 'schedule'], {
      windowsHide: true,
      env: { ...process.env, ...config, ARION_BACKUP_DIR: scheduled, ARION_BACKUP_CRON: '*/2 * * * * *' },
      stdio: 'ignore'
    });
    const stopped = once(worker, 'exit');
    try {
      for (let i = 0; i < 80; i++) {
        if ((await fs.readdir(scheduled)).filter(file => file.endsWith('.ariondb')).length >= 2) break;
        assert.equal(worker.exitCode, null);
        await delay(200);
      }
      const jobs = (await fs.readdir(scheduled)).filter(file => file.endsWith('.ariondb'));
      assert.ok(jobs.length >= 2, 'Expected both startup and scheduled snapshots');
      const copy = await run('restore', { ...opts, ARION_RESTORE_FILE: path.join(scheduled, jobs.sort().at(-1)),
        ARION_RESTORE_MONGODB_URI: uri(client.db('arion_restore_tick_' + slug)) });
      assert.equal(copy.documents, 215);
      assert.equal((await client.db(copy.database).collection('students').findOne({ _id: child })).active, false);
    } finally {
      if (worker.exitCode === null) worker.kill();
      await stopped;
    }
    await source.createCollection('unsupported', { capped: true, size: 4096 });
    await assert.rejects(run('backup', config), /Unsupported/);
    assert.ok((await fs.readdir(folder)).every(name => !name.endsWith('.partial')));
    t.diagnostic(JSON.stringify({ ...restored, database: undefined, bytes: bytes.length, backupMs: backedUp - started, restoreMs: elapsed }));
  });
