const mongoose = require('mongoose');
const User = require('../models/User');
const Lead = require('../models/PlatformLead');
const { Refund } = require('../models/CompanyRefund');
const { Register } = require('../models/CompanyTax');
const { allowed, reject, wrap, text } = require('./companyAccess');
const { ObjectId } = mongoose.Schema.Types;
const agent = { role: 'company_employee', franchise: null, isActive: true, 'company.permissions': 'sales' };
const terms = { target: Number, rateBps: Number, reason: String, actor: { type: ObjectId, ref: 'User' }, at: Date };
const goalSchema = new mongoose.Schema({
  _id: String, month: String, employee: { type: ObjectId, ref: 'User' }, ...terms,
  history: [new mongoose.Schema(terms, { _id: false })]
}, { optimisticConcurrency: true });
goalSchema.index({ month: 1, employee: 1 }, { unique: true });
const Goal = mongoose.model('CompanySalesGoal', goalSchema);
const commissionSchema = new mongoose.Schema({
  _id: ObjectId, lead: { type: ObjectId, unique: true, required: true },
  employee: { type: ObjectId, ref: 'User', required: true }, schoolName: String, month: String,
  invoice: { type: ObjectId, unique: true, required: true }, number: String, paidAt: Date, gross: Number,
  policy: String, revision: Number, rateBps: Number, amountPaise: Number,
  status: { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  decision: String, decidedAt: Date, actor: { type: ObjectId, ref: 'User' }
});
commissionSchema.index({ month: 1, employee: 1, paidAt: -1 });
const Commission = mongoose.model('CompanyCommission', commissionSchema);
const period = at => new Date(+at + 19800000).toISOString().slice(0, 7);
function bounds(month) {
  if (typeof month !== 'string' || !/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)) reject(400, 'Select a valid month.');
  const start = new Date(month + '-01T00:00:00+05:30');
  const [year, m] = month.split('-').map(Number);
  return { $gte: start, $lt: new Date(Date.UTC(year, m, 1) - 19800000) };
}
const key = (month, employee) => month + ':' + (employee || 'team');
const incentive = (gross, rate) => Number((BigInt(gross) * BigInt(rate) + 5000n) / 10000n);

// Called in the original receipt transaction. A renewal, manual adjustment
// or replay must never create another acquisition commission.
async function accrue(tx, subscription, invoice, gross) {
  if (subscription.invoices.some(row => row.status === 'paid' && row.amount > 0 && row.paymentMethod !== 'waived')) return;
  const lead = await Lead.findOne({ convertedSchool: subscription.school, status: 'converted',
    assignedTo: { $ne: null }, convertedAt: { $lte: invoice.paidAt } }).session(tx).lean();
  if (!lead || !await User.exists({ _id: lead.assignedTo, ...agent }).session(tx)) return;
  const month = period(invoice.paidAt);
  const policy = await Goal.findById(key(month, lead.assignedTo)).session(tx) ||
    await Goal.findById(key(month)).session(tx);
  if (!policy?.rateBps || policy.at > invoice.paidAt) return;
  const amountPaise = incentive(gross, policy.rateBps);
  if (!amountPaise) return;
  await new Commission({ _id: subscription.school, employee: lead.assignedTo, schoolName: lead.schoolName, lead: lead._id,
    month, invoice: invoice._id, number: invoice.invoiceNumber, gross, rateBps: policy.rateBps, amountPaise,
    policy: policy.id, revision: policy.__v, paidAt: invoice.paidAt }).save({ session: tx });
}

const configure = wrap(async (req, res) => {
  const { month, employee, target, rateBps, revision } = req.body;
  bounds(month);
  if (month < period(Date.now()) || !Number.isInteger(target) || target < 1 || target > 1000000 ||
    !Number.isInteger(rateBps) || rateBps < 0 || rateBps > 10000) reject(400, 'Choose a current or future month, target and rate.');
  if (employee != null && (!mongoose.isObjectIdOrHexString(employee) || !await User.exists({ _id: employee, ...agent }))) {
    reject(400, 'Choose an active salesperson.');
  }
  const _id = key(month, employee);
  const goal = await Goal.findById(_id) || new Goal({ _id, month, employee: employee || null });
  if (revision !== (goal.__v ?? -1)) reject(409, 'Sales terms changed. Reload before editing.');
  const entry = { target, rateBps, reason: text(req.body.reason, 300, 'approval reference'), actor: req.user._id, at: new Date() };
  goal.set(entry);
  goal.history.push(entry);
  await goal.save();
  res.json({ success: true });
});

async function holds(rows, tx) {
  const invoices = rows.map(row => row.invoice);
  const creditIds = await Register.distinct('_id', { _id: { $in: invoices }, notes: { $elemMatch: { voidedAt: null } } }).session(tx);
  const schools = await Refund.distinct('school', { invoice: { $in: rows.map(row => row.number) },
    status: { $nin: ['withdrawn', 'failed'] } }).session(tx);
  const blocked = new Set([...creditIds, ...schools].map(String));
  return row => blocked.has(String(row.invoice)) || blocked.has(String(row._id));
}

const review = wrap(async (req, res) => {
  const { status } = req.body;
  if (!['approved','rejected'].includes(status)) reject(400, 'Select a commission decision.');
  const decision = text(req.body.reason, 300, 'decision reason');
  await mongoose.connection.transaction(async tx => {
    const record = await Commission.findById(req.params.school).session(tx);
    if (!record || record.status !== 'pending' || record.amountPaise !== req.body.amountPaise) reject(409, 'Check the pending commission.');
    if (status === 'approved' && (await holds([record], tx))(record)) reject(409, 'Review the credit or refund before approval.');
    record.set({ status, decision, actor: req.user._id, decidedAt: new Date() });
    await record.save({ session: tx });
  });
  res.json({ success: true });
});

const metrics = wrap(async (req, res) => {
  const { month, status } = req.query;
  const date = bounds(month);
  const page = Number(req.query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000 || (status && !['pending','approved','rejected'].includes(status))) reject(400, 'Check the report filters.');
  const manager = allowed(req.user, 'sales.all');
  const employee = manager ? req.query.employee || null : req.user._id;
  if ((!manager && !employee) || (employee && !mongoose.isObjectIdOrHexString(employee))) reject(400, 'Invalid salesperson.');
  const filter = employee ? { assignedTo: employee } : {};
  const source = { month, ...(employee && { employee }), ...(status && { status }) };
  const [people, goal, team, opened, converted, cohort, due, items, total] = await Promise.all([
    manager ? User.find(agent).select('name').sort({ name: 1 }).lean() : [],
    Goal.findById(key(month, employee)).populate('history.actor','name').lean(),
    employee ? Goal.findById(key(month)).select('rateBps').lean() : null,
    Lead.countDocuments({ ...filter, createdAt: date }), Lead.countDocuments({ ...filter, status: 'converted', convertedAt: date }),
    Lead.countDocuments({ ...filter, status: 'converted', createdAt: date, convertedAt: date }),
    Lead.countDocuments({ ...filter, status: { $nin: ['converted','lost'] }, nextFollowUp: { $lte: new Date() } }),
    Commission.find(source).populate('employee actor','name').sort({ paidAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20).lean(),
    Commission.countDocuments(source)
  ]);
  const blocked = await holds(items);
  if (goal && req.user.role !== 'super_admin') {
    delete goal.history; delete goal.actor; delete goal.reason;
  }
  res.json({ success: true, people, goal, teamRate: team?.rateBps, opened, converted, cohort, due,
    total, pages: Math.ceil(total / 20), data: items.map(item => ({ ...item, hold: blocked(item) })) });
});
module.exports = { metrics, configure, accrue, review, bounds, incentive };
