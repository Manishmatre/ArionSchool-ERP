// Run separately via isolated-check.js scripts/report-performance.js.
// This dataset belongs only in a disposable, empty loopback database.
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { performance } = require('node:perf_hooks');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const Plan = require('../models/SubscriptionPlan');
const { build } = require('../services/companyReports');
const { ObjectId } = mongoose.Types;

test('company dashboard and detail reports preserve amounts across 2,000 schools and 40,000 invoices', { timeout: 120000 }, async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const uri = new URL(process.env.MONGODB_URI);
  assert.equal(uri.hostname, '127.0.0.1');
  assert.match(uri.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(uri.href);
  t.after(() => mongoose.disconnect());
  assert.equal(await School.countDocuments(), 0);
  assert.equal(await Subscription.countDocuments(), 0);
  const at = new Date('2026-11-30T16:00Z');
  const count = 2000;
  const plan = await Plan.create({ name: 'Benchmark', code: 'QA-PERF', billingCycle: 'quarterly', price: 123.45 });
  for (let i = 0; i < count; i += 200) {
    const schools = Array.from({ length: 200 }, (_, j) => ({ _id: new ObjectId(), code: 'PERF' + (i+j),
      name: 'Benchmark ' + (i+j), createdAt: at, status: 'active' }));
    await School.collection.insertMany(schools);
    await Subscription.collection.insertMany(schools.map(school => ({
      school: school._id, plan: plan._id, status: 'active', currentPeriodEnd: new Date('2026-12-15'),
      invoices: Array.from({ length: 20 }, (_, j) => ({ amount: 123.45, currency: 'INR',
        paidAt: new Date(+at - j * 86400000), invoiceNumber: school.code + '-' + j,
        status: 'paid', paymentMethod: 'manual' }))
    })));
  }
  const filter = { from: '2026-11-29', to: '2026-11-30' };
  const timing = {};
  for (const kind of [undefined, 'schools','renewals','revenue','leads']) {
    const samples = [];
    for (let n = 0; n < 3; n++) {
      const start = performance.now();
      const result = await build(filter, at, kind);
      samples.push(Math.round(performance.now() - start));
      if (!kind) {
        assert.equal(result.metrics.totalSchools, count);
        assert.equal(result.metrics.periodRevenue, 493800);
        assert.equal(result.metrics.totalRevenue, 4938000);
        assert.equal(result.metrics.renewals, 4000);
        assert.equal(result.metrics.estimatedMrr, 82300);
        assert.equal(result.metrics.estimatedArr, 987600);
        assert.equal(result.monthlySeries.length, 2);
        assert.equal(result.monthlySeries[0].revenue, 246900);
      } else {
        assert.equal(result.total, kind === 'leads' ? 0 : kind === 'schools' ? count : 4000);
        assert.equal(result.rows.length, kind === 'leads' ? 0 : 20);
      }
    }
    timing[kind || 'overview'] = samples;
  }
  console.log('Report service milliseconds', JSON.stringify(timing));
});
