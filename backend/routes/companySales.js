const router = require('express').Router();
const mongoose = require('mongoose');
const Lead = require('../models/PlatformLead');
const User = require('../models/User');
const { allowed, wrap, permit, reject, text } = require('../services/companyAccess');
const agents = { role: 'company_employee', franchise: null, isActive: true, 'company.permissions': 'sales' };
const scope = req => allowed(req.user, 'sales.all') ? {} : { assignedTo: req.user._id };

router.get('/', wrap(async (req, res) => {
  const filter = scope(req);
  const { search, stage, page = '1' } = req.query;
  if (!/^[1-9]\d{0,5}$/.test(page)) reject(400, 'Invalid page.');
  if (stage === 'due') Object.assign(filter, { status: { $nin: ['converted','lost'] }, nextFollowUp: { $lte: new Date() } });
  else if (stage === 'negotiation') Object.assign(filter, { pipeline: stage, status: 'proposal_sent' });
  else if (stage && stage !== 'all') {
    if (!Lead.schema.path('status').enumValues.includes(stage)) reject(400, 'Invalid stage.');
    filter.status = stage;
    if (stage === 'proposal_sent') filter.pipeline = { $ne: 'negotiation' };
  }
  if (search) filter.schoolName = new RegExp(text(search, 100, 'search').replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'), 'i');
  const [data, total, people] = await Promise.all([
    Lead.find(filter).populate('assignedTo', 'name').populate('convertedSchool', 'name code')
      .sort({ updatedAt: -1, _id: -1 }).skip((Number(page) - 1) * 15).limit(15).lean(),
    Lead.countDocuments(filter), allowed(req.user, 'sales.all') && allowed(req.user, 'sales.edit') ? User.find(agents).select('name').lean() : []
  ]);
  res.json({ success: true, data, total, people });
}));
router.patch('/:id', permit('sales.edit'), wrap(async (req, res) => {
  const { type, stage, assignedTo, note, nextFollowUp, quote, version } = req.body;
  if (!Number.isSafeInteger(version) || !['assignment','call','meeting','demo','proposal','note','quotation','negotiation'].includes(type)) {
    reject(400, 'Choose an activity and reload the lead.');
  }
  const changes = {};
  const record = { actor: req.user._id, name: req.user.name, type };
  if (type === 'assignment') {
    if (!allowed(req.user, 'sales.all')) reject(403, 'Only sales managers can assign leads.');
    if (!mongoose.isObjectIdOrHexString(assignedTo)) reject(400, 'Choose a salesperson.');
    const agent = await User.findOne({ ...agents, _id: assignedTo });
    if (!agent) reject(400, 'Choose an active salesperson.');
    changes.assignedTo = agent._id;
    record.note = 'Assigned to ' + agent.name;
  } else {
    if (!Lead.schema.path('pipeline').enumValues.includes(stage)) reject(400, 'Use school onboarding to convert a lead.');
    changes.status = stage === 'negotiation' ? 'proposal_sent' : stage;
    changes.pipeline = stage;
    record.stage = stage;
    record.note = text(note, 2000, 'activity notes');
    if (type === 'quotation' || type === 'proposal') {
      if (!Number.isFinite(quote) || quote < 0 || quote > 1e9) reject(400, 'Enter an INR amount.');
      record.quote = quote;
    }
    if (nextFollowUp && !Number.isFinite(Date.parse(nextFollowUp))) reject(400, 'Check follow-up date.');
    changes.nextFollowUp = nextFollowUp && stage !== 'lost' ? new Date(nextFollowUp) : null;
  }
  const result = await Lead.updateOne({ _id: req.params.id, ...scope(req), convertedSchool: null, status: { $ne: 'converted' }, __v: version },
    { $set: changes, $push: { interactions: record }, $inc: { __v: 1 } }, { runValidators: true });
  if (!result.matchedCount) reject(409, 'Lead changed or unavailable. Refresh the list.');
  res.json({ success: true });
}));
module.exports = router;
