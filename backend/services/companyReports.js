const mongoose = require('mongoose');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const Ticket = require('../models/CompanyTicket');
const Activity = require('../models/LoginActivity');
const Student = require('../models/Student');
const Staff = require('../models/Staff');
const Lead = require('../models/PlatformLead');
const User = require('../models/User');
const Plan = require('../models/SubscriptionPlan');
const { subscriptionState } = require('./schoolAccess');
const { version } = require('../package.json');

const DAY = 86400000;
const zone = 330 * 60000;
const dateKey = value => new Date(+value + zone).toISOString().slice(0, 10);
const minor = amount => Math.round(Number(amount || 0) * 100);
function fail(message) { throw Object.assign(new Error(message), { statusCode: 400 }); }
function range(query, now) {
  const from = query.from ?? dateKey(+now - 29 * DAY);
  const to = query.to ?? dateKey(now);
  const parse = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail('Choose a valid date');
    const t = Date.parse(value + 'T00:00:00+05:30');
    if (!Number.isFinite(t) || dateKey(t) !== value) fail('Choose a valid date');
    return t;
  };
  const start = parse(from);
  const end = parse(to) + DAY;
  if (end <= start || end - start > 366 * DAY) fail('Choose between 1 and 366 calendar days.');
  return { from, to, start, end };
}

async function countBySchool(Model) {
  const rows = await Model.aggregate([
    { $match: { franchise: { $ne: null } } },
    { $group: { _id: '$franchise', total: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } }
  ]);
  return new Map(rows.map(row => [String(row._id), row]));
}

const reportKeys = ['schools', 'active', 'trial', 'suspended', 'expired', 'registrations', 'subscriptions',
  'upcoming', 'renewals', 'revenue', 'pending', 'failed', 'usage', 'leads', 'support', 'recurring', 'conversions'];
const periodKeys = ['registrations','renewals','conversions','pending','failed','revenue','leads','support'];
const columns = {
  schools: ['school', 'code', 'status', 'plan', 'subscription', 'expires', 'registered'],
  usage: ['school', 'code', 'students', 'activeStudents', 'staff', 'activeStaff'],
  invoices: ['school', 'code', 'invoice', 'date', 'status', 'amountINR', 'method', 'type'],
  leads: ['school', 'source', 'status', 'registered'],
  support: ['school', 'code', 'category', 'priority', 'status', 'opened', 'due'],
  recurring: ['school', 'code', 'plan', 'cycle', 'priceINR', 'monthlyINR']
};
const columnSet = kind => columns[kind] || (['renewals','revenue','pending','failed','conversions'].includes(kind) ? columns.invoices : columns.schools);
const money = cents => Math.round(cents) / 100;


// Keep historical invoices inside MongoDB. The dashboard receives one bucket per
// day and classification. Detail reports receive only the requested date range.
async function invoices(kind, start, end, now) {
  const date = { $gte: new Date(start), $lt: new Date(end) };
  const status = ['failed','pending'].includes(kind) ? kind : 'paid';
  const eligible = [
    { $eq: ['$$i.currency', 'INR'] }, { $ne: ['$$i.paymentMethod', 'waived'] }, { $gt: ['$$i.amount', 0] }
  ];
  const when = { $ifNull: ['$$i.paidAt', '$$i.createdAt'] };
  // Find the earliest payment in the whole contract, including dates outside
  // this report. Preserve the position of ties for older, unclassified invoices.
  const pipeline = [
    { $match: { 'invoices.0': { $exists: true } } },
    { $project: { school: 1, charges: { $filter: { input: '$invoices', as: 'i', cond: { $and: [
      ...(kind ? [{ $gte: [when, date.$gte] }, { $lt: [when, date.$lt] }] : []),
      { $lte: [when, now] }, { $eq: [{ $type: when }, 'date'] }, ...eligible,
      // Pending and failed rows need the relative positions of tied payments.
      kind && status === 'paid' ? { $eq: ['$$i.status', status] } : { $in: ['$$i.status',['paid','pending','failed']] }
    ] } } }, paidDates: { $map: { input: '$invoices', as: 'i', in: { $cond: [
      { $and: [...eligible, { $eq: ['$$i.status','paid'] }, { $eq: [{ $type: when }, 'date'] }] }, when, null
    ] } } } } },
    { $set: { firstDate: { $min: '$paidDates' } } },
    { $project: { school: 1, charges: 1, firstDate: 1,
      firstIndex: { $indexOfArray: [{ $map: { input: '$charges', as: 'i', in: {
        $cond: [{ $eq: ['$$i.status', 'paid'] }, when, null]
      } } }, '$firstDate'] }
    } }
  ];
  if (kind) {
    // Only send period matches and the historical anchor to the application.
    // Avoid unwinding and sorting the invoice ledger to display one page.
    const contracts = await Subscription.aggregate([...pipeline, { $match: { 'charges.0': { $exists: true } } },
      { $project: { school: 1, firstDate: 1, firstIndex: 1, 'charges.amount': 1, 'charges.kind': 1,
        'charges.invoiceNumber': 1, 'charges.paidAt': 1, 'charges.createdAt': 1,
        'charges.status': 1, 'charges.paymentMethod': 1 } }]);
    const rows = [];
    for (const { charges, school, firstDate, firstIndex } of contracts) {
      charges.forEach((item, index) => {
        if (item.status !== status) return;
        const when = item.paidAt || item.createdAt;
        const prior = firstDate && (when > firstDate || (+when === +firstDate && index > firstIndex));
        const type = item.kind || (prior ? 'renewal' : 'initial');
        if ((kind === 'conversions' && type !== 'conversion') || (kind === 'renewals' && type !== 'renewal')) return;
        rows.push({ school, when, type, status, invoice: item.invoiceNumber, method: item.paymentMethod, amount: minor(item.amount) });
      });
    }
    return rows.sort((a,b) => b.when - a.when);
  }
  pipeline.push(
    { $unwind: { path: '$charges', includeArrayIndex: 'position' } },
    { $set: { when: { $ifNull: ['$charges.paidAt', '$charges.createdAt'] } } },
    { $project: { school: 1, position: 1, when: 1, amount: { $round: [{ $multiply: ['$charges.amount',100] }, 0] },
      status: '$charges.status', invoice: '$charges.invoiceNumber', method: '$charges.paymentMethod',
      type: { $ifNull: ['$charges.kind', { $cond: [
        { $and: [{ $ne: ['$firstDate', null] }, { $or: [
          { $gt: ['$when', '$firstDate'] },
          { $and: [{ $eq: ['$when', '$firstDate'] }, { $gt: ['$position', '$firstIndex'] }] }
        ] }] }, 'renewal', 'initial'
      ] }] }
    } }
  );
  pipeline.push({ $group: { _id: {
      date: { $cond: [{ $and: [{ $gte: ['$when', date.$gte] }, { $lt: ['$when', date.$lt] }] },
        { $dateToString: { date: '$when', timezone: 'Asia/Kolkata', format: '%Y-%m-%d' } }, null] },
      status: '$status', type: '$type'
    }, amount: { $sum: '$amount' }, count: { $sum: 1 } } });
  return Subscription.aggregate(pipeline).allowDiskUse(true);
}

async function inboxCounts(now) {
  const [leads, tickets] = await Promise.all([
    Lead.aggregate([{ $group: { _id: null, totalLeads: { $sum: 1 }, newLeads: { $sum: { $cond: [{ $eq: ['$status','new'] }, 1, 0] } } } }]),
    Ticket.aggregate([{ $group: { _id: null, tickets: { $sum: 1 },
      openTickets: { $sum: { $cond: [{ $ne: ['$status','resolved'] }, 1, 0] } },
      overdue: { $sum: { $cond: [{ $and: [{ $ne: ['$status','resolved'] }, { $not: ['$firstReplyAt'] },
        { $lt: ['$dueAt', now] }] }, 1, 0] } }
    } }])
  ]);
  const { _id, ...counts } = { ...leads[0], ...tickets[0] };
  return counts;
}

async function build(query = {}, now = new Date(), kind) {
  if (kind && !reportKeys.includes(kind)) fail('Unknown company report');
  const window = range(query, now);
  const { start, end } = window;
  const inPeriod = date => date && +date >= start && +date < end && +date <= +now;
  const daily = (end - start) / DAY <= 62;
  const bucket = date => dateKey(date).slice(0, daily ? 10 : 7);
  const series = new Map();
  for (let t = start; t < end; t += DAY) {
    const date = bucket(t);
    series.set(date, { date, revenue: 0, schools: 0, renewals: 0 });
  }

  const dashboard = !kind;
  const billing = dashboard || columnSet(kind) === columns.invoices;
  const usage = dashboard || kind === 'usage';
  const needOrders = dashboard || ['pending','failed'].includes(kind);
  const contracts = dashboard || needOrders || kind === 'recurring' || columnSet(kind) === columns.schools;
  const createdAt = { $gte: new Date(start), $lt: new Date(end), $lte: now };
  const [schools, subscriptions, pupils, staff, leads, tickets, totalUsers, plansCount, orders, charges, inbox] = await Promise.all([
    kind === 'leads' ? [] : School.find(kind === 'registrations' ? { createdAt } : {})
      .select(dashboard ? 'name code status createdAt subdomain board address.city' : billing ? 'name code' : 'name code status createdAt')
      .sort(billing && !dashboard ? {} : { createdAt: -1, _id: 1 }).lean(),
    contracts ? Subscription.find().select('school addOns updatedAt status plan cancelledAt trialEndsAt currentPeriodEnd gracePeriodDays')
      .populate('plan', 'price name billingCycle currency').lean() : [],
    usage ? countBySchool(Student) : new Map(), usage ? countBySchool(Staff) : new Map(),
    dashboard || kind === 'leads' ? Lead.find(dashboard ? {} : { createdAt }).select('schoolName status source createdAt')
      .sort({ createdAt: -1 }).limit(dashboard ? 6 : 0).lean() : [],
    kind === 'support' ? Ticket.find({ createdAt }).select('school status category priority createdAt dueAt').sort({ createdAt: -1 }).lean() : [],
    dashboard ? User.countDocuments() : 0, dashboard ? Plan.countDocuments() : 0,
    needOrders ? require('../models/CompanyOrder').Order.find({ $or: [{ status: 'pending', createdAt }, { status: 'failed', updatedAt: createdAt }] })
      .select('school status version providerId createdAt updatedAt amountPaise').lean() : [],
    billing ? invoices(kind, start, end, now) : [], dashboard ? inboxCounts(now) : {}
  ]);
  const reports = [];
  const add = (keys, row) => { if (kind && keys.includes(kind)) reports.push(row); };
  const bySchool = new Map(subscriptions.map(sub => [String(sub.school), sub]));
  const names = new Map(schools.map(s => [String(s._id), { school: s.name, code: s.code }]));
  const plans = new Map();
  const m = {
    totalSchools: schools.length, activeSchools: 0, trialSchools: 0, suspendedSchools: 0, pendingSchools: 0,
    expiredSchools: 0, totalStudents: 0, totalStaff: 0, activeStudents: 0, activeStaff: 0, totalUsers,
    totalRevenue: 0, periodRevenue: 0, registrations: 0, renewals: 0, upcoming: 0, conversions: 0,
    pending: 0, failed: 0, pendingAmount: 0, failedAmount: 0, totalLeads: leads.length, newLeads: 0,
    openTickets: 0, tickets: tickets.length, overdue: 0, systemVersion: version
  };
  let monthly = 0;
  const summarizeSchools = dashboard || usage || kind === 'recurring' || columnSet(kind) === columns.schools;
  for (const school of summarizeSchools ? schools : []) {
    const id = String(school._id);
    const sub = bySchool.get(id);
    const plan = sub?.plan;
    const identity = names.get(id);
    const people = { ...identity, students: pupils.get(id)?.total || 0, activeStudents: pupils.get(id)?.active || 0,
      staff: staff.get(id)?.total || 0, activeStaff: staff.get(id)?.active || 0 };
    m.totalStudents += people.students;
    m.totalStaff += people.staff;
    m.activeStudents += people.activeStudents;
    m.activeStaff += people.activeStaff;
    add(['usage'], people);
    const expires = sub?.status === 'trial' ? sub.trialEndsAt : sub?.currentPeriodEnd;
    const { effectiveStatus: state } = subscriptionState(sub, now);
    const expired = state === 'expired';
    const groups = ['schools'];
    if (school.status === 'active') { m.activeSchools++; groups.push('active'); }
    if (school.status === 'suspended') { m.suspendedSchools++; groups.push('suspended'); }
    if (school.status === 'pending') m.pendingSchools++;
    if (sub) {
      groups.push('subscriptions');
      plans.set(plan?.name || 'Unassigned', (plans.get(plan?.name || 'Unassigned') || 0) + 1);
    }
    if (state === 'trial' && school.status === 'active') { m.trialSchools++; groups.push('trial'); }
    if (expired) { m.expiredSchools++; groups.push('expired'); }
    if (inPeriod(school.createdAt)) {
      m.registrations++;
      series.get(bucket(school.createdAt)).schools++;
      groups.push('registrations');
    }
    if (state === 'active' && school.status === 'active' && plan?.billingCycle !== 'lifetime') {
      if (+expires >= +now && +expires < +now + 30 * DAY) { m.upcoming++; groups.push('upcoming'); }
      const months = { monthly: 1, quarterly: 3, annual: 12 }[plan?.billingCycle];
      if (months && plan.currency === 'INR' && +expires > +now) {
        const term = minor(plan.price) + (sub.addOns || []).reduce((sum, item) => sum + item.amountPaise, 0);
        const value = term / months;
        monthly += value;
        add(['recurring'], { ...identity, plan: plan.name, cycle: plan.billingCycle, priceINR: money(term), monthlyINR: money(value) });
      }
    }
    add(groups, { ...identity, status: school.status, plan: plan?.name || '', subscription: state,
      expires: expires ? dateKey(expires) : '', registered: school.createdAt ? dateKey(school.createdAt) : '' });
  }
  m.estimatedMrr = money(monthly);
  m.estimatedArr = money(monthly * 12);

  for (const charge of charges) {
    if (kind) {
      const identity = names.get(String(charge.school)) || { school: 'Former school', code: '' };
      add([kind], { ...identity, invoice: charge.invoice, date: dateKey(charge.when), status: charge.status,
        amountINR: money(charge.amount), method: charge.method, type: charge.type });
      continue;
    }
    const { _id: { status, date, type }, amount, count } = charge;
    if (status === 'paid') m.totalRevenue += amount;
    if (!date) continue;
    if (status === 'paid') {
      m.periodRevenue += amount;
      const point = series.get(daily ? date : date.slice(0, 7));
      point.revenue += amount;
      if (type === 'renewal') { m.renewals += count; point.renewals += count; }
      if (type === 'conversion') m.conversions += count;
    } else {
      m[status] += count;
      m[status + 'Amount'] += amount;
    }
  }
  for (const order of orders) {
    const schoolId = String(order.school);
    const date = order.status === 'failed' ? order.updatedAt : order.createdAt;
    if (!inPeriod(date) || +order.version !== +bySchool.get(schoolId)?.updatedAt) continue;
    m[order.status]++;
    m[order.status + 'Amount'] += order.amountPaise;
    add([order.status], { ...names.get(schoolId), invoice: order.providerId, date: dateKey(date),
      status: order.status, amountINR: money(order.amountPaise), method: 'razorpay', type: 'order' });
  }
  for (const key of ['periodRevenue', 'totalRevenue', 'pendingAmount', 'failedAmount']) m[key] = money(m[key]);
  for (const item of tickets) {
    if (inPeriod(item.createdAt)) add(['support'], { ...names.get(String(item.school)), status: item.status,
      category: item.category, priority: item.priority, opened: dateKey(item.createdAt), due: dateKey(item.dueAt) });
  }
  for (const lead of leads) {
    if (inPeriod(lead.createdAt)) add(['leads'], { school: lead.schoolName, source: lead.source, status: lead.status, registered: dateKey(lead.createdAt) });
  }
  if (kind) {
    const search = String(query.search || '').trim().toLowerCase();
    if (search.length > 100) fail('Search must be 100 characters or shorter');
    const rows = search ? reports.filter(row => Object.values(row).some(value => String(value).toLowerCase().includes(search))) : reports;
    if (kind === 'upcoming') rows.sort((a, b) => a.expires.localeCompare(b.expires));
    if (columnSet(kind) === columns.invoices) rows.sort((a, b) => b.date.localeCompare(a.date));
    const page = Number(query.page || 1);
    const limit = Number(query.limit || 20);
    if (![page, limit].every(Number.isSafeInteger) || page < 1 || limit < 1 || limit > 100) fail('Invalid report page');
    return { columns: columnSet(kind), total: rows.length, page, limit,
      rows: query.format === 'csv' ? rows : rows.slice((page - 1) * limit, page * limit) };
  }
  const [recentActivity, stats] = await Promise.all([
    Activity.find({ role: { $in: ['super_admin', 'company_employee'] }, occurredAt: { $gte: new Date(start), $lt: new Date(end) } })
      .sort({ occurredAt: -1 }).limit(8).select('eventType resource action httpMethod statusCode occurredAt path')
      .populate('user', 'name').lean(),
    mongoose.connection.db.command({ dbStats: 1 }).catch(() => null)
  ]);
  return {
    metrics: { ...m, ...inbox }, plansCount, asOf: now, from: window.from, to: window.to,
    monthlySeries: [...series.values()].map(point => ({ ...point, month: point.date, revenue: money(point.revenue) })),
    planDistribution: [...plans].map(([name, value]) => ({ name, value })),
    recentSchools: schools.slice(0, 6), recentLeads: leads.slice(0, 6), recentActivity,
    systemHealth: { database: mongoose.connection.readyState === 1 ? 'connected' : 'unavailable',
      databaseBytes: stats ? stats.storageSize + stats.indexSize : null,
      uptimeSeconds: Math.floor(process.uptime()), memoryUsedMb: Math.round(process.memoryUsage().rss / 1048576),
      systemVersion: version }
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return '"' + (/^\s*[=+@-]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
}

function* csvLines(data) {
  yield '\uFEFF' + data.columns.join(',') + '\r\n';
  for (const row of data.rows) yield data.columns.map(key => csvCell(row[key])).join(',') + '\r\n';
}

async function report(req, res, next) {
  try {
    const data = await build(req.query, new Date(), req.params.kind);
    res.set('Cache-Control', 'private, no-store');
    if (req.params.kind && req.query.format === 'csv') {
      res.attachment('arion-' + req.params.kind + '.csv').type('text/csv');
      return require('node:stream').Readable.from(csvLines(data)).pipe(res);
    }
    res.json({ success: true, data });
  } catch (error) {
    if (error.statusCode === 400) return res.status(400).json({ success: false, message: error.message });
    next(error);
  }
}

async function health(req, res, next) {
  try {
    const start = performance.now();
    await mongoose.connection.db.command({ ping: 1 });
    const latencyMs = Math.round((performance.now() - start) * 10) / 10;
    const stats = await mongoose.connection.db.command({ dbStats: 1 }).catch(() => null);
    res.set('Cache-Control', 'no-store').json({ success: true, data: {
      database: 'connected', latencyMs, version, uptimeSeconds: Math.floor(process.uptime()),
      rss: process.memoryUsage().rss, heap: process.memoryUsage().heapUsed,
      allocatedBytes: stats ? stats.storageSize + stats.indexSize : null,
      documents: stats?.objects, collections: stats?.collections, at: new Date()
    } });
  } catch (error) { next(error); }
}

module.exports = { reportKeys, periodKeys, csvLines, range, report, build, csvCell, health };
