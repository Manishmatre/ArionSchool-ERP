// Operational database snapshots only. Never mount this service on an HTTP route.
const { open, mkdir, realpath, rename, unlink } = require('node:fs/promises');
const path = require('node:path');
const { randomBytes, createCipheriv, createDecipheriv, createHash } = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const { createGzip, createGunzip } = require('node:zlib');
const { isDeepStrictEqual } = require('node:util');
const { StringDecoder } = require('node:string_decoder');
const { BSON, MongoClient } = require('mongoose').mongo;

const MAGIC = Buffer.from('ARIONDB1');
const HEADER = MAGIC.length + 12;
const TAG = 16;
const BLOCK = 1024 * 1024;
const MAX_BYTES = 60 * 1024 ** 3;
const hash = () => createHash('sha256');
const line = value => JSON.stringify(value) + '\n';

function keyBytes(key) {
  if (typeof key !== 'string' || !/^[0-9a-f]{64}$/i.test(key)) throw new Error('A 32-byte backup key in hexadecimal is required');
  return Buffer.from(key, 'hex');
}

function database(uri, restoring) {
  if (!uri || !/^mongodb(?:\+srv)?:\/\/[^/]+\/[A-Za-z0-9_-]+(?:\?|$)/.test(uri)) {
    throw new Error('An explicit MongoDB database name is required');
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, readPreference: 'primary' });
  const db = client.db();
  if (restoring ? !/^arion_restore_[a-z0-9_]{6,40}$/.test(db.databaseName) :
    /^(admin|local|config|arion_restore_.*)$/i.test(db.databaseName)) {
    throw new Error('Invalid backup source or restore destination');
  }
  return { client, db };
}

// Fail closed on features the app's logical backup cannot reproduce.
async function catalog(db) {
  const entries = await db.listCollections().toArray();
  const result = [];
  for (const { type, name, options, info } of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (type !== 'collection' || name.startsWith('system.') || Object.keys(options || {}).length) {
      throw new Error('Unsupported collection, view or collection options');
    }
    const indexes = [];
    for (const spec of await db.collection(name).indexes()) {
      if (spec.name === '_id_') continue;
      if (Object.keys(spec).some(k => !['key', 'v', 'background', 'ns', 'name', 'unique', 'sparse', 'expireAfterSeconds'].includes(k)) ||
          !Object.values(spec.key).every(direction => [1, -1].includes(direction))) {
        throw new Error('Unsupported index type or options');
      }
      const index = { key: spec.key, name: spec.name };
      if (spec.unique) index.unique = true;
      if (spec.sparse) index.sparse = true;
      if (Object.hasOwn(spec, 'expireAfterSeconds')) {
        const seconds = spec.expireAfterSeconds;
        if (Object.keys(spec.key).length !== 1 || !Number.isSafeInteger(seconds) || seconds < 0 || seconds > 2147483647) {
          throw new Error('Unsupported expiration index');
        }
        index.expireAfterSeconds = seconds;
      }
      indexes.push(index);
    }
    indexes.sort((a, b) => a.name.localeCompare(b.name));
    result.push({ name, uuid: info.uuid.toString('hex'), indexes });
  }
  return result;
}

function documents(db, name, session) {
  return db.collection(name).find({}, { raw: true, session, batchSize: 200, sort: { _id: 1 } });
}

async function* snapshot(client, db, totals) {
  const before = await catalog(db);
  if (!before.length) throw new Error('Source has no collections');
  const session = client.startSession({ snapshot: true });
  try {
    yield line({ database: db.databaseName, createdAt: new Date().toISOString(), collections: before.length });
    for (const { name, indexes } of before) {
      yield line({ name, indexes });
      const digest = hash();
      let count = 0;
      for await (const raw of documents(db, name, session)) {
        digest.update(raw);
        yield raw.toString('base64') + '\n';
        count++;
      }
      yield line({ count, digest: digest.digest('hex') });
      totals.documents += count;
      totals.collections++;
    }
    // A snapshot session covers records. Detect schema changes separately.
    if (!isDeepStrictEqual(before, await catalog(db))) throw new Error('Catalog changed during backup');
    yield line({ complete: true });
  } finally {
    await session.endSession();
  }
}

async function* bounded(source) {
  let size = 0;
  for await (const chunk of source) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('Snapshot exceeds the archive size limit');
    yield chunk;
  }
}

async function backup({ uri, key, directory }) {
  const secret = keyBytes(key);
  if (!directory || !path.isAbsolute(directory)) throw new Error('Use an absolute backup directory');
  await mkdir(directory, { mode: 0o700, recursive: true });
  const folder = await realpath(directory);
  const repo = await realpath(path.resolve(__dirname, '../..'));
  const relative = path.relative(repo, folder);
  if (!(relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative))) {
    throw new Error('Select a backup directory outside the repository');
  }
  const { client, db } = database(uri, false);
  const iv = randomBytes(12);
  const header = Buffer.concat([MAGIC, iv]);
  const cipher = createCipheriv('aes-256-gcm', secret, iv);
  cipher.setAAD(header);
  const file = path.join(folder, 'school-' + Date.now() + '-' + randomBytes(8).toString('hex') + '.ariondb');
  const temp = file + '.partial';
  const totals = { collections: 0, documents: 0 };
  const output = await open(temp, 'wx', 0o600);
  try {
    await client.connect();
    await output.writeFile(header);
    await pipeline(snapshot(client, db, totals), createGzip(), bounded, cipher,
      async source => { for await (const chunk of source) await output.writeFile(chunk); });
    await output.writeFile(cipher.getAuthTag());
    await output.sync();
    await output.close();
    await rename(temp, file);
    return { file, ...totals };
  } catch (err) {
    await output.close().catch(() => {});
    await unlink(temp).catch(() => {});
    throw err;
  } finally {
    await client.close();
  }
}

async function readAt(file, offset, length) {
  const bytes = Buffer.alloc(length);
  let n = 0;
  while (n < length) {
    const { bytesRead } = await file.read(bytes, n, length - n, offset + n);
    if (!bytesRead) throw new Error('Unexpected end of archive');
    n += bytesRead;
  }
  return bytes;
}

// Authenticate the entire file before making any database writes. Pin each block
// to the first pass so a changed file cannot supply unverified bytes to restore.
async function authenticate(file, secret) {
  const { size } = await file.stat();
  const end = size - TAG;
  if (end <= HEADER || end - HEADER > MAX_BYTES) throw new Error('Invalid archive length');
  const header = await readAt(file, 0, HEADER);
  if (!header.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error('Unsupported archive');
  const tag = await readAt(file, end, TAG);
  const checks = [];
  async function* decrypt(verify) {
    const decipher = createDecipheriv('aes-256-gcm', secret, header.subarray(MAGIC.length));
    decipher.setAAD(header);
    decipher.setAuthTag(tag);
    for (let pos = HEADER, i = 0; pos < end; pos += BLOCK, i++) {
      const bytes = await readAt(file, pos, Math.min(BLOCK, end - pos));
      const fingerprint = hash().update(bytes).digest();
      if (verify) checks.push(fingerprint);
      else if (!checks[i].equals(fingerprint)) throw new Error('Archive changed during restore');
      const clear = decipher.update(bytes);
      if (!verify) yield clear;
    }
    decipher.final();
  }
  for await (const _ of decrypt(true)) { /* verify only */ }
  return decrypt(false);
}

// JSON lines hold collection headers/trailers. Other lines are base64 BSON,
// preserving the database types of ObjectIds, dates, binary values and numbers.
async function* lines(source) {
  let partial = '';
  const decoder = new StringDecoder('utf8');
  for await (const chunk of source) {
    const parts = (partial + decoder.write(chunk)).split('\n');
    partial = parts.pop();
    if (partial.length > 24 * BLOCK) throw new Error('Invalid archive record');
    yield* parts;
  }
  if (partial.length) throw new Error('Incomplete archive');
}

async function restoreRecords(source, db, totals) {
  const expected = [];
  let count, batch, batchBytes, target, header, complete;
  const flush = async () => {
    if (batch.length) await target.insertMany(batch, { ordered: true });
    batch = [];
    batchBytes = 0;
  };
  for await (const row of source) {
    if (complete) throw new Error('Unexpected records after archive end');
    if (!row.startsWith('{')) {
      if (!target) throw new Error('Missing collection header');
      const raw = Buffer.from(row, 'base64');
      batch.push(BSON.deserialize(raw, { promoteValues: false, bsonRegExp: true }));
      count++;
      batchBytes += raw.length;
      if (batch.length >= 200 || batchBytes >= 8 * BLOCK) await flush();
      continue;
    }
    const item = JSON.parse(row);
    if (!header) {
      if (!item.database || !item.collections || item.database === db.databaseName) throw new Error('Invalid restore source');
      header = item;
    } else if (target) {
      await flush();
      if (count !== item.count) throw new Error('Archive count mismatch');
      const { name, indexes } = expected.at(-1);
      const digest = hash();
      let actual = 0;
      for await (const raw of documents(db, name)) {
        digest.update(raw);
        actual++;
      }
      if (actual !== count || digest.digest('hex') !== item.digest) throw new Error('Restored documents do not match');
      totals.collections++;
      totals.documents += count;
      target = null;
    } else if (item.complete) {
      complete = true;
    } else {
      target = await db.createCollection(item.name);
      expected.push(item);
      batch = [];
      batchBytes = count = 0;
    }
  }
  if (!complete || header.collections !== totals.collections) throw new Error('Incomplete archive');
  // Verify all restored rows before enabling expiration on an older snapshot.
  for (const { name, indexes } of expected) {
    if (indexes.length) await db.collection(name).createIndexes(indexes);
  }
  const actual = (await catalog(db)).map(({ name, indexes }) => ({ name, indexes }));
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error('Restored catalog does not match');
}

async function restore({ uri, key, file }) {
  const secret = keyBytes(key);
  const { client, db } = database(uri, true);
  const archive = await open(file, 'r');
  try {
    const clear = await authenticate(archive, secret);
    await client.connect();
    if (await db.listCollections().hasNext()) throw new Error('Restore destination is not empty');
    const totals = { collections: 0, documents: 0 };
    await pipeline(clear, createGunzip(), lines, source => restoreRecords(source, db, totals));
    return { database: db.databaseName, ...totals };
  } finally {
    await archive.close();
    await client.close();
  }
}

module.exports = { backup, restore };
