// Run the real API and integration tests against a new loopback-only replica set.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { randomBytes } = require('node:crypto');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const { MongoClient } = require('mongoose').mongo;
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const host = '127.0.0.1';

async function freePort() {
  const listener = net.createServer().listen(0, host);
  await once(listener, 'listening');
  const { port } = listener.address();
  await new Promise(resolve => listener.close(resolve));
  return port;
}

async function until(check, processHandle) {
  for (let i = 0; i < 100; i++) {
    if (processHandle.exitCode !== null) throw new Error('Staging service exited early');
    try { if (await check()) return; } catch { /* Starting up */ }
    await delay(150);
  }
  throw new Error('Local staging service did not become ready');
}

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arion-check-'));
  const children = [];
  function launch(command, args, env, stdio = 'inherit') {
    const child = spawn(command, args, { cwd: root, env, stdio, windowsHide: true });
    children.push(child);
    child.on('error', err => console.error(err.message));
    return child;
  }
  const stop = () => children.reverse().forEach(child => { if (child.exitCode === null) child.kill(); });
  process.once('exit', stop);
  try {
    const dbPort = await freePort();
    const address = host + ':' + dbPort;
    const db = launch(process.env.MONGOD_BIN || 'mongod', [
      '--bind_ip', host, '--port', String(dbPort), '--dbpath', dir,
      '--replSet', 'rsArion', '--logpath', path.join(dir, 'mongo.log'), '--oplogSize', '64'
    ], process.env);
    const uri = 'mongodb://' + address + '/arion_staging_' + randomBytes(8).toString('hex');
    const client = new MongoClient(uri + '?directConnection=true', { serverSelectionTimeoutMS: 500 });
    try {
      await until(() => client.connect(), db);
      const admin = client.db('admin');
      await admin.command({ replSetInitiate: { _id: 'rsArion', members: [{ _id: 0, host: address }] } });
      await until(async () => (await admin.command({ hello: 1 })).isWritablePrimary, db);
    } finally { await client.close(); }

    const env = { ...process.env, NODE_ENV: 'development', HOST: host,
      PORT: String(await freePort()), MONGODB_URI: uri + '?replicaSet=rsArion',
      JWT_SECRET: randomBytes(48).toString('hex'), JWT_EXPIRE: '1h',
      ENABLE_FRANCHISE_SCHEDULER: 'false', DISABLE_SERVER_PDF: 'true', DISABLE_SOCKET: 'false',
      RUN_AUTH_HTTP_INTEGRATION: '1', RUN_ATTENDANCE_HTTP_INTEGRATION: '1',
      RUN_TENANT_HTTP_INTEGRATION: '1', ARION_ISOLATED_TEST: '1' };
    // dotenv never overrides an existing variable. Keep all provider credentials out.
    for (const key of Object.keys({ ...env, ...require('dotenv').parse(fs.existsSync(path.join(root, '.env')) ? fs.readFileSync(path.join(root, '.env')) : '') })) {
      if (/^(ARION_BACKUP_|ARION_RESTORE_|GROQ_|GOOGLE_|OPENAI_|SMTP_|EMAIL_|COMPANY_RAZORPAY_|RAZORPAY_|CLOUDINARY_|SMS_|WHATSAPP_|SUPER_ADMIN_)/.test(key)) env[key] = '';
    }
    // Exercise signed company webhook handling with a fresh local secret and no provider keys.
    // Local inbound authentication tests only. A provider access token is never loaded.
    env.WHATSAPP_APP_SECRET = randomBytes(32).toString('hex');
    env.WHATSAPP_VERIFY_TOKEN = randomBytes(20).toString('hex');
    env.WHATSAPP_CAMPUS_ID = randomBytes(12).toString('hex');
    env.WHATSAPP_BUSINESS_ACCOUNT_ID = '100000000000002';
    env.WHATSAPP_PHONE_ID = '100000000000003';
    env.WHATSAPP_API_TOKEN = '';
    env.WHATSAPP_GRAPH_VERSION = '';
    env.COMPANY_INVITE_EMAIL_ENABLED = 'false';
    env.COMPANY_SUPPORT_EMAIL_ENABLED = 'false';
    env.COMPANY_CLAMD_PORT = '';
    env.COMPANY_SCAN_REQUIRED = process.argv[2] === '--require-scan' ? 'true' : 'false';
    env.COMPANY_RAZORPAY_WEBHOOK_SECRET = randomBytes(48).toString('hex');
    env.COMPANY_RAZORPAY_ACCOUNT_ID = 'acc_' + randomBytes(10).toString('hex');
    const api = launch(process.execPath, ['server.js'], env, ['ignore', 'pipe', 'inherit']);
    api.stdout.resume();
    await until(async () => (await fetch('http://' + host + ':' + env.PORT + '/api/health')).ok, api);
    console.log('Local API and disposable replica set ready.');
    const files = process.argv.slice(2);
    if (files[0] === '--require-scan') files.shift();
    const drill = files[0] === '--recovery';
    if (drill) files.shift();
    const drillPassword = randomBytes(24).toString('hex');
    const suite = launch(process.execPath, ['--test', '--test-concurrency=2', ...files], {
      ...env, ARION_DRILL_PASSWORD: drillPassword
    });
    const [code] = await once(suite, 'exit');
    process.exitCode = code ?? 1;
    if (code === 0 && drill) {
      // The enrollment integration suite leaves a school with linked students and class fees.
      // Use only the freshly generated local URIs. Never read operator backup settings here.
      const { backup, restore } = require('../services/databaseRecovery');
      const key = randomBytes(32).toString('hex');
      const target = env.MONGODB_URI.replace(/arion_staging_/, 'arion_restore_');
      const start = Date.now();
      const archive = await backup({ uri: env.MONGODB_URI, key, directory: path.join(dir, 'archives') });
      const saved = Date.now();
      const restored = await restore({ uri: target, key, file: archive.file });
      const ready = Date.now();
      assert.equal(restored.documents, archive.documents);
      assert.equal(restored.collections, archive.collections);
      const port = await freePort();
      const base = 'http://' + host + ':' + port + '/api';
      const recovered = launch(process.execPath, ['server.js'], {
        ...env, MONGODB_URI: target, PORT: String(port), JWT_SECRET: randomBytes(48).toString('hex')
      }, ['ignore', 'pipe', 'inherit']);
      recovered.stdout.resume();
      await until(async () => (await fetch(base + '/health')).ok, recovered);
      const login = await fetch(base + '/auth/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'enqa@example.org', password: drillPassword })
      });
      assert.equal(login.status, 200, 'Restored login failed. Include tests/enrollmentHttp.test.js in this drill');
      const headers = { Authorization: 'Bearer ' + (await login.json()).token };
      const check = new MongoClient(target);
      try {
        await check.connect();
        const child = await check.db().collection('students').findOne({ 'contactInfo.email': 'en-four@example.org' });
        assert.ok(child);
        const profile = await fetch(base + '/students/' + child._id, { headers });
        assert.equal(profile.status, 200);
        const pupil = (await profile.json()).data;
        assert.equal(pupil.schoolClass.name, 'Class QA');
        assert.equal(pupil.franchise.code, 'ENQA');
        const ledger = await fetch(base + '/school-fees/student/' + child._id, { headers });
        assert.equal(ledger.status, 200);
        const { obligations } = (await ledger.json()).data;
        assert.equal(obligations.reduce((sum, charge) => sum + charge.amountPending, 0), 1340);
      } finally { await check.close(); }
      console.log('PASS restored API login, school, class, student and fee balance', {
        collections: restored.collections, documents: restored.documents, bytes: fs.statSync(archive.file).size,
        backupMs: saved - start, restoreMs: ready - saved, restoreThroughApiMs: Date.now() - saved
      });
    }
  } finally {
    stop();
    await Promise.all(children.map(child => child.exitCode === null && !child.signalCode && child.pid ? once(child, 'exit') : null));
    process.removeListener('exit', stop);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
