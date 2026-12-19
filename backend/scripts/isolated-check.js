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
      if (/^(GROQ_|GOOGLE_|OPENAI_|SMTP_|EMAIL_|RAZORPAY_|CLOUDINARY_|SMS_|WHATSAPP_|SUPER_ADMIN_)/.test(key)) env[key] = '';
    }
    const api = launch(process.execPath, ['server.js'], env, ['ignore', 'pipe', 'inherit']);
    api.stdout.resume();
    await until(async () => (await fetch('http://' + host + ':' + env.PORT + '/api/health')).ok, api);
    console.log('Local API and disposable replica set ready.');
    const suite = launch(process.execPath, ['--test', '--test-concurrency=2', ...process.argv.slice(2)], env);
    const [code] = await once(suite, 'exit');
    process.exitCode = code ?? 1;
  } finally {
    stop();
    await Promise.all(children.map(child => child.exitCode === null && !child.signalCode && child.pid ? once(child, 'exit') : null));
    process.removeListener('exit', stop);
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
