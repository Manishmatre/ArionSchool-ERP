const mongoose = require('mongoose');
const router = require('express').Router();
const { permit, reject, text, wrap } = require('../services/companyAccess');
const { range } = require('../services/companyReports');
const { ObjectId } = mongoose.Schema.Types;

const categories = ['Hosting', 'Software', 'Staff', 'Marketing', 'Office', 'Travel', 'Services', 'Other'];
const methods = ['Bank transfer', 'Card', 'UPI', 'Cash', 'Cheque'];
const states = ['draft', 'posted', 'discarded', 'reversed'];
const fields = {
  reference: { type: String, required: true }, vendor: { type: String, required: true },
  category: { type: String, required: true, enum: categories },
  method: { type: String, required: true, enum: methods },
  amountPaise: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
  paidOn: { type: Date, required: true }, purpose: { type: String, required: true }
};
const schema = new mongoose.Schema({
  ...fields, status: { type: String, enum: states, required: true, default: 'draft' },
  postedAt: Date, reversedAt: Date, reversalReason: String,
  history: [{ _id: false, actor: { type: ObjectId, required: true, ref: 'User' },
    action: String, at: { type: Date, default: Date.now }, previous: new mongoose.Schema(fields, { _id: false }) }]
}, { timestamps: true, optimisticConcurrency: true });
schema.index({ reference: 1 }, { unique: true });
schema.index({ status: 1, paidOn: -1 });
schema.index({ reversedAt: -1 });
const Expense = mongoose.model('CompanyExpense', schema);
const cashbook = require('../services/companyCashbook');

function validate(body) {
  const reference = text(body.reference, 64, 'payment reference').toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9_./-]{2,63}$/.test(reference)) reject(400, 'Use a unique payment reference of 3 to 64 characters.');
  const { category, method, amountPaise, paidOn } = body;
  if (!categories.includes(category) || !methods.includes(method)) reject(400, 'Check the expense category and payment method.');
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 1 || amountPaise > 999999999999) reject(400, 'Use a positive amount with at most two decimals.');
  if (typeof paidOn !== 'string') reject(400, 'Choose a payment date.');
  const day = range({ from: paidOn, to: paidOn }, new Date());
  if (day.start > Date.now()) reject(400, 'The expense date must not be in the future.');
  return { vendor: text(body.vendor, 120, 'vendor'), purpose: text(body.purpose, 360, 'purpose'),
    paidOn: new Date(day.start), amountPaise, category, reference, method };
}

router.use(permit('finance'));
const tax = require('../services/companyTax');
const owner = require('../middlewares/auth').authorize('super_admin');
router.get('/tax/:school', tax.settings);
router.put('/tax/:school', owner, tax.settings);
router.get('/credits/:invoice', tax.credits);
router.post('/credits/:invoice', owner, tax.credits);
router.post('/credits/:invoice/:note/void', owner, tax.credits);
router.get('/cashbook', wrap((req, res) => cashbook.report(req, res, Expense)));
router.get('/expenses', wrap(async (req, res) => {
  const { page, search } = cashbook.filters(req.query);
  const { status, category } = req.query;
  if ((status && !states.includes(status)) || (category && !categories.includes(category))) reject(400, 'Invalid expense filters.');
  const query = { ...(status && { status }), ...(category && { category }),
    ...(search && { $or: ['vendor', 'purpose', 'reference'].map(key => ({ [key]: search })) }) };
  const [data, total] = await Promise.all([
    Expense.find(query).sort({ updatedAt: -1, _id: -1 }).skip((page - 1) * 20).limit(20)
      .populate('history.actor', 'name').lean(), Expense.countDocuments(query)
  ]);
  res.json({ success: true, data, total, pages: Math.ceil(total / 20), categories, methods });
}));

router.use(permit('finance.write'));
router.post('/expenses', wrap(async (req, res) => {
  const expense = await Expense.create({ ...validate(req.body), history: [{ actor: req.user._id, action: 'created' }] });
  res.status(201).json({ success: true, data: expense });
}));

function decide(action) {
  return wrap(async (req, res) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) reject(400, 'Invalid expense.');
    const item = await Expense.findById(req.params.id);
    if (!item) reject(404, 'Expense not found.');
    const reversal = action === 'reversed';
    if (item.__v !== req.body.version || item.status !== (reversal ? 'posted' : 'draft')) {
      reject(409, 'Expense changed or closed. Refresh before continuing.');
    }
    const event = { actor: req.user._id, action };
    if (action === 'edited') {
      const values = validate(req.body);
      event.previous = Object.fromEntries(Object.keys(fields).map(key => [key, item[key]]));
      item.set(values);
    } else {
      item.status = action;
      if (action === 'posted') item.postedAt = new Date();
      if (reversal) {
        item.reversalReason = text(req.body.reason, 360, 'reversal reason');
        item.reversedAt = new Date();
      }
    }
    item.history.push(event);
    await item.save();
    res.json({ success: true, data: item });
  });
}
router.patch('/expenses/:id', decide('edited'));
router.delete('/expenses/:id', decide('discarded'));
router.post('/expenses/:id/post', decide('posted'));
router.post('/expenses/:id/reverse', owner, decide('reversed'));
module.exports = router;
