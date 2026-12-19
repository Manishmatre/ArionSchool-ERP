const mongoose = require('mongoose');
const Config = require('../models/PlatformConfig');
const { wrap, reject, text } = require('./companyAccess');
const { version } = require('../package.json');
const key = { singletonKey: 'GLOBAL_PLATFORM_CONFIG' };
const fields = ['companyName','productName','primaryDomain','appDomain','adminConsoleDomain',
  'supportEmail','supportPhone','defaultTrialDays','allowSelfRegistration','maintenanceMode','maintenanceMessage'];
const revision = new mongoose.Schema({
  revision: { type: Number, unique: true }, actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  at: { type: Date, default: Date.now }, fields: [String], before: Object, after: Object
});
const History = mongoose.model('CompanySettingsRevision', revision);

async function current() {
  return await Config.findOne(key) || new Config(key);
}
function values(row) {
  return Object.fromEntries(fields.map(field => [field, row[field]]));
}
function validate(body) {
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0 ||
    Object.keys(body).some(name => name !== 'revision' && !fields.includes(name))) {
    reject(400, 'Submit only editable settings with the current revision.');
  }
  const data = values(body);
  for (const name of ['companyName','productName','supportEmail','supportPhone','maintenanceMessage',
    'primaryDomain','appDomain','adminConsoleDomain']) {
    data[name] = text(data[name], name === 'maintenanceMessage' ? 350 : 150, name);
  }
  if (!/^[^@\s<>]+@[^@\s<>]+\.[a-zA-Z]{2,}$/.test(data.supportEmail)) reject(400, 'Enter a valid support email.');
  if (!/^\+?[\d ()-]+$/.test(data.supportPhone) || !/^\d{7,15}$/.test(data.supportPhone.replace(/\D/g, ''))) reject(400, 'Enter a valid support phone.');
  if (!Number.isInteger(data.defaultTrialDays) || data.defaultTrialDays < 0 || data.defaultTrialDays > 3650) reject(400, 'Enter 0 to 3650 whole trial days.');
  if (typeof data.maintenanceMode !== 'boolean' || typeof data.allowSelfRegistration !== 'boolean') reject(400, 'Invalid switch value.');
  const domains = new Set();
  for (const name of ['primaryDomain','appDomain','adminConsoleDomain']) {
    const value = data[name].toLowerCase();
    const labels = value.split('.');
    if (labels.length < 2 || !/^[a-z]{2,63}$/.test(labels.at(-1)) ||
        labels.some(label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
      reject(400, 'Enter hostnames without paths, wildcards or protocols.');
    }
    if (domains.has(value)) reject(400, 'Use distinct primary, school and company domains.');
    domains.add(value);
    data[name] = value;
  }
  return data;
}

const read = wrap(async (req, res) => {
  const config = await current();
  const history = await History.find().select('revision actor fields at').populate('actor', 'name').sort('-revision').limit(10).lean();
  const mode = require('./companyGateway').displayMode;
  res.json({ success: true, data: { ...values(config), revision: config.revision }, history, mode });
});

const save = wrap(async (req, res) => {
  const data = validate(req.body);
  const expected = req.body.revision;
  let result;
  await mongoose.connection.transaction(async session => {
    const row = await Config.findOne(key).session(session) || new Config(key);
    if (row.revision !== expected) reject(409, 'Settings were changed. Reload current settings before saving.');
    const before = values(row);
    const changed = fields.filter(field => data[field] !== before[field]);
    if (!changed.length) reject(400, 'Change a setting before saving.');
    row.set({ ...data, revision: expected + 1, updatedBy: req.user._id });
    await row.save({ session });
    await new History({ revision: row.revision, actor: req.user._id, fields: changed, before, after: data }).save({ session });
    result = { ...values(row), revision: row.revision };
  });
  res.json({ success: true, data: result });
});

const publicView = wrap(async (req, res) => {
  const config = await current();
  const { productName, companyName, primaryDomain, appDomain, supportEmail, supportPhone,
    maintenanceMode, maintenanceMessage, allowSelfRegistration } = config;
  res.json({ success: true, data: { productName, companyName, primaryDomain, appDomain, supportEmail, supportPhone,
    maintenanceMode, maintenanceMessage: maintenanceMode ? maintenanceMessage : '', allowSelfRegistration, version } });
});

async function registrationAllowed() {
  return !await Config.exists({ ...key, allowSelfRegistration: false });
}
async function trialDays() {
  const config = await Config.findOne(key).select('defaultTrialDays').lean();
  return config?.defaultTrialDays ?? Config.schema.path('defaultTrialDays').defaultValue;
}
module.exports = { read, save, publicView, registrationAllowed, trialDays };
