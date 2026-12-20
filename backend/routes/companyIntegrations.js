const mongoose = require('mongoose');
const express = require('express');
const { wrap, reject } = require('../services/companyAccess');
const { assess } = require('../scripts/check-company-sandbox');
const { scan } = require('../services/companyFileScan');
const { Event } = require('../models/CompanyOrder');
const { Incoming } = require('../services/whatsappService');
const Campus = require('../models/SchoolCampus');

const checkSchema = new mongoose.Schema({
  provider: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, required: true },
  at: { type: Date, default: Date.now },
  state: { type: String, enum: ['checking','blocked','passed','failed','interrupted'], default: 'checking' },
  ms: Number, detail: String, running: { type: String, unique: true, sparse: true }
});
checkSchema.index({ at: 1 }, { expireAfterSeconds: 90 * 86400 });
checkSchema.index({ provider: 1, at: -1 });
const Check = mongoose.model('CompanyIntegrationCheck', checkSchema);
const router = express.Router();
const required = keys => keys.filter(k => !process.env[k]?.trim()).map(k => 'Missing ' + k);
const port = value => Number.isInteger(+value) && +value >= 1 && +value <= 65535;
const env = process.env;

// Only predefined read-only operations. A request cannot supply credentials,
// a callback, a network destination or a payload for these checks.
const services = {
  database: {
    label: 'MongoDB', purpose: 'Ping the application database and check for a writable replica set.',
    problems: () => [],
    check: async () => {
      const db = mongoose.connection.db;
      const ping = await db.command({ ping: 1 });
      const info = await db.command({ hello: 1 });
      return ping.ok === 1 && !!info.setName && info.isWritablePrimary === true;
    }
  },
  scanner: {
    label: 'File scanner', purpose: 'Send a short plain text sample to the local ClamAV service.',
    problems: () => port(env.COMPANY_CLAMD_PORT) ? [] : ['Set COMPANY_CLAMD_PORT to the local scanner port'],
    check: async () => await scan(Buffer.from('ArionSchool ERP scanner availability check')) === 'clean'
  },
  email: {
    label: 'Company email', purpose: 'Verify the SMTP TLS connection and login without sending mail.',
    problems: () => {
      const errors = required(['SMTP_HOST','SMTP_USER','SMTP_PASS','SMTP_FROM','PLATFORM_ADMIN_URL']);
      if (!port(env.SMTP_PORT || 587)) errors.push('Invalid SMTP_PORT');
      if (env.PLATFORM_ADMIN_URL) {
        try {
          const url = new URL(env.PLATFORM_ADMIN_URL);
          if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error();
        } catch { errors.push('Set PLATFORM_ADMIN_URL to the HTTPS origin of the company console'); }
      }
      return errors;
    },
    note: () => 'Invites ' + (env.COMPANY_INVITE_EMAIL_ENABLED === 'true' ? 'on' : 'off') +
      ' · Support alerts ' + (env.COMPANY_SUPPORT_EMAIL_ENABLED === 'true' ? 'on' : 'off'),
    check: async () => {
      const smtpPort = Number(env.SMTP_PORT || 587);
      const client = require('nodemailer').createTransport({
        host: env.SMTP_HOST, port: smtpPort, secure: smtpPort === 465, requireTLS: true,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }, connectionTimeout: 7000, greetingTimeout: 7000, socketTimeout: 10000
      });
      try { return await client.verify() === true; } finally { client.close(); }
    }
  },
  payments: {
    label: 'Razorpay company sandbox', purpose: 'Read access to test orders only. No order or payment is created.',
    problems: () => assess(env).problems,
    endpoint: '/api/platform-admin/public/company-payments',
    recent: () => Event.findOne({ source: 'webhook' }).sort('-createdAt').select('createdAt -_id').lean().then(row => row?.createdAt),
    check: async () => {
      const Razorpay = require('razorpay');
      const client = new Razorpay({ key_id: env.COMPANY_RAZORPAY_KEY_ID, key_secret: env.COMPANY_RAZORPAY_KEY_SECRET });
      return Array.isArray((await client.orders.all({ count: 1 }))?.items);
    }
  },
  media: {
    label: 'Cloudinary storage', purpose: 'Test Cloudinary API reachability. No file is uploaded.',
    problems: () => {
      const errors = required(['CLOUDINARY_CLOUD_NAME','CLOUDINARY_API_KEY','CLOUDINARY_API_SECRET']);
      if (env.CLOUDINARY_CLOUD_NAME && !/^[a-z0-9_-]+$/i.test(env.CLOUDINARY_CLOUD_NAME)) errors.push('Invalid cloud name');
      return errors;
    },
    check: async () => {
      const result = await require('cloudinary').v2.api.ping({ cloud_name: env.CLOUDINARY_CLOUD_NAME,
        api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, upload_prefix: 'https://api.cloudinary.com', timeout: 10000 });
      return result?.status === 'ok';
    }
  },
  whatsapp: {
    label: 'School WhatsApp', purpose: 'Check the registered phone ID against the configured business account without sending a message.',
    endpoint: '/api/communications/whatsapp-webhook',
    recent: () => mongoose.isObjectIdOrHexString(env.WHATSAPP_CAMPUS_ID)
      ? Incoming.findOne({ school: env.WHATSAPP_CAMPUS_ID }).sort('-at').select('at -_id').lean().then(row => row?.at) : null,
    problems: async () => {
      const errors = required(['WHATSAPP_CAMPUS_ID','WHATSAPP_PHONE_ID','WHATSAPP_BUSINESS_ACCOUNT_ID','WHATSAPP_GRAPH_VERSION',
        'WHATSAPP_APP_SECRET','WHATSAPP_API_TOKEN','WHATSAPP_VERIFY_TOKEN']);
      if (!errors.length && !require('../services/whatsappService').enabled(env.WHATSAPP_CAMPUS_ID)) errors.push('Check phone ID, account, campus, version and dedicated tokens');
      if (!errors.length && !await Campus.exists({ _id: env.WHATSAPP_CAMPUS_ID, status: 'active' })) errors.push('The configured campus must be active');
      return errors;
    },
    check: async () => {
      const response = await fetch('https://graph.facebook.com/' + env.WHATSAPP_GRAPH_VERSION + '/' +
        env.WHATSAPP_BUSINESS_ACCOUNT_ID + '/phone_numbers?fields=id&limit=100', {
        redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Authorization: 'Bearer ' + env.WHATSAPP_API_TOKEN }
      });
      if (!response.ok) return false;
      const rows = (await response.json())?.data;
      return Array.isArray(rows) && rows.some(row => row.id === env.WHATSAPP_PHONE_ID);
    }
  }
};
const fields = 'at state ms detail provider';
async function recover() {
  await Check.updateMany({ state: 'checking', at: { $lt: new Date(Date.now() - 60000) } },
    { $unset: { running: 1 }, $set: { state: 'interrupted', detail: 'No final result recorded. Retry the connection check.' } });
}
router.get('/', wrap(async (req, res) => {
  await recover();
  const data = await Promise.all(Object.entries(services).map(async ([id, spec]) => {
    const [issues, lastEvent, checks] = await Promise.all([
      spec.problems(), spec.recent?.(), Check.find({ provider: id }).sort('-at').limit(10).select(fields).lean()
    ]);
    return { id, label: spec.label, purpose: spec.purpose, issues, checks,
      endpoint: spec.endpoint, lastEvent: lastEvent || null, note: spec.note?.() };
  }));
  res.json({ success: true, data });
}));

router.post('/:id/check', wrap(async (req, res) => {
  const id = req.params.id;
  if (!Object.hasOwn(services, id)) reject(404, 'Unknown integration.');
  if (Object.keys(req.body || {}).length || Object.keys(req.query).length) reject(400, 'This operation accepts no input.');
  const spec = services[id];
  await recover();
  const attempt = await Check.create({ provider: id, running: id, actor: req.user._id });
  const started = Date.now();
  let state = 'blocked';
  let detail = 'Server configuration incomplete. No connection attempted.';
  let timer;
  try {
    if (!(await spec.problems()).length) {
      const connected = await Promise.race([spec.check(), new Promise(resolve => { timer = setTimeout(() => resolve(false), 13000); })]);
      if (!connected) throw new Error();
      state = 'passed';
      detail = 'Connection check passed.';
    }
  } catch {
    state = 'failed';
    detail = 'Check the service, network and credentials. No provider response was stored.';
  } finally { clearTimeout(timer); }
  const result = await Check.findOneAndUpdate({ _id: attempt._id, state: 'checking' },
    { $unset: { running: 1 }, $set: { state, detail, ms: Date.now() - started } }, { new: true }).select(fields).lean();
  if (!result) reject(409, 'Check interrupted. Refresh history.');
  res.json({ success: true, data: result });
}));
module.exports = router;
