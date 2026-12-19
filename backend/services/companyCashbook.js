const Subscription = require('../models/SchoolSubscription');
const School = require('../models/SchoolCampus');
const { Refund } = require('../models/CompanyRefund');
const { range, csvCell } = require('./companyReports');
const { reject } = require('./companyAccess');
const { Readable } = require('node:stream');
const types = ['collection', 'refund', 'expense', 'reversal'];

function filters(query) {
  const page = Number(query.page || 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 100000) reject(400, 'Invalid page.');
  const term = query.search ?? '';
  if (typeof term !== 'string' || term.length > 100) reject(400, 'Check search text.');
  const search = term.trim() && new RegExp(term.trim().replace(/[.*+?^$()|[\]\\{}]/g, '\\$&'), 'i');
  return { page, search };
}

function entries(Expense, span) {
  const date = { $gte: new Date(span.start), $lt: new Date(Math.min(span.end, Date.now() + 1)) };
  const costs = (reverse) => [
    { $match: reverse ? { status: 'reversed', reversedAt: date } :
      { status: { $in: ['posted', 'reversed'] }, paidOn: date } },
    { $project: { at: reverse ? '$reversedAt' : '$paidOn', type: { $literal: reverse ? 'reversal' : 'expense' },
      vendor: 1, reference: 1, detail: reverse ? '$reversalReason' : '$purpose', method: 1, category: 1, amountPaise: 1 } }
  ];
  // Keep the original expense on its payment date. A reversal is a separate
  // correction on its actual posting date, even in a different reporting period.
  return [
    { $match: { 'invoices.0': { $exists: true } } }, { $unwind: '$invoices' },
    { $match: { 'invoices.status': 'paid', 'invoices.amount': { $gt: 0 }, 'invoices.currency': 'INR',
      'invoices.paymentMethod': { $ne: 'waived' } } },
    { $project: { _id: '$invoices._id', school: 1, at: { $ifNull: ['$invoices.paidAt', '$invoices.createdAt'] },
      type: { $literal: 'collection' }, reference: '$invoices.paymentReference', detail: '$invoices.invoiceNumber',
      method: '$invoices.paymentMethod',
      amountPaise: { $toLong: { $round: [{ $multiply: [{ $toDecimal: '$invoices.amount' }, 100] }, 0] } } } },
    { $match: { at: date } },
    { $unionWith: { coll: Refund.collection.name, pipeline: [
      { $match: { status: 'processed', updatedAt: date } },
      { $project: { at: '$updatedAt', type: { $literal: 'refund' }, school: 1, reference: '$providerId',
        amountPaise: 1, detail: '$invoice', method: { $literal: 'razorpay' } } }
    ] } },
    { $unionWith: { coll: Expense.collection.name, pipeline: costs(false) } },
    { $unionWith: { coll: Expense.collection.name, pipeline: costs(true) } },
    { $lookup: { from: School.collection.name, localField: 'school', foreignField: '_id', as: 'campus',
      pipeline: [{ $project: { name: 1 } }] } },
    { $set: { party: { $ifNull: ['$vendor', { $arrayElemAt: ['$campus.name', 0] }, 'Former school'] } } },
    { $unset: ['campus', 'vendor', 'school'] }
  ];
}
const dateKey = at => new Date(+at + 19800000).toISOString().slice(0, 10);
async function* lines(cursor) {
  yield '\uFEFFdateIST,type,party,reference,description,category,method,inflowINR,outflowINR\r\n';
  try {
    for await (const row of cursor) {
      const amount = (row.amountPaise / 100).toFixed(2);
      const incoming = ['collection', 'reversal'].includes(row.type);
      yield [dateKey(row.at), row.type, row.party, row.reference, row.detail, row.category, row.method,
        incoming ? amount : '', incoming ? '' : amount].map(csvCell).join(',') + '\r\n';
    }
  } finally { await cursor.close(); }
}

async function report(req, res, Expense) {
  const { search, page } = filters(req.query);
  const span = range(req.query, new Date());
  const { type, format } = req.query;
  if ((type && !types.includes(type)) || (format && format !== 'csv')) reject(400, 'Invalid cash book filters.');
  const pipeline = entries(Expense, span);
  if (type) pipeline.push({ $match: { type } });
  if (search) pipeline.push({ $match: { $or: ['party', 'reference', 'detail', 'category'].map(key => ({ [key]: search })) } });
  pipeline.push({ $sort: { at: -1, _id: -1, type: 1 } });
  if (format === 'csv') {
    const rows = Subscription.aggregate(pipeline).allowDiskUse(true).cursor({ batchSize: 250 });
    res.attachment('company-cashbook-' + span.from + '-' + span.to + '.csv').type('text/csv');
    const stream = Readable.from(lines(rows));
    res.once('close', () => stream.destroy());
    stream.on('error', () => res.destroy()).pipe(res);
    return;
  }
  pipeline.push({ $facet: { data: [{ $skip: (page - 1) * 20 }, { $limit: 20 }],
    groups: [{ $group: { _id: '$type', count: { $sum: 1 }, sum: { $sum: '$amountPaise' } } }] } });
  const [{ data, groups }] = await Subscription.aggregate(pipeline).allowDiskUse(true);
  const totals = Object.fromEntries(types.map(key => [key, 0]));
  let total = 0;
  for (const group of groups) {
    total += group.count;
    totals[group._id] = group.sum;
  }
  totals.net = totals.collection - totals.refund - totals.expense + totals.reversal;
  if (!Object.values(totals).every(Number.isSafeInteger)) reject(400, 'Choose a shorter period to display exact totals.');
  res.json({ success: true, data, total, totals, pages: Math.ceil(total / 20) });
}
module.exports = { report, filters };
