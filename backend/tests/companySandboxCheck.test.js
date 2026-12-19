const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { assess } = require('../scripts/check-company-sandbox');

test('merchant preflight blocks absent inputs, production, shared secrets and non-HTTPS staging without revealing values', () => {
  const value = () => randomBytes(18).toString('hex');
  const config = { COMPANY_RAZORPAY_MODE: 'test', COMPANY_RAZORPAY_KEY_ID: 'rzp_test_' + value(),
    COMPANY_RAZORPAY_ACCOUNT_ID: 'acc_' + value(), COMPANY_RAZORPAY_KEY_SECRET: value(),
    COMPANY_RAZORPAY_WEBHOOK_SECRET: value(), COMPANY_STAGING_API_ORIGIN: 'https://sandbox.example.org' };
  assert.equal(assess({}).configuration, 'BLOCKED');
  const ready = assess(config);
  assert.equal(ready.problems.length, 0);
  assert.deepEqual(ready.events.slice(2), ['refund.created','refund.processed','refund.failed']);
  assert.equal(ready.credentialCheck, 'not run');
  assert.equal(ready.merchantWorkflow, 'not verified');
  assert.equal(ready.callback, config.COMPANY_STAGING_API_ORIGIN + '/api/platform-admin/public/company-payments');
  for (const patch of [{ NODE_ENV: 'production' }, { COMPANY_RAZORPAY_MODE: 'live' },
    { COMPANY_RAZORPAY_KEY_ID: 'rzp_live_' + value() }, { RAZORPAY_KEY_SECRET: config.COMPANY_RAZORPAY_KEY_SECRET },
    { COMPANY_RAZORPAY_KEY_SECRET: config.COMPANY_RAZORPAY_WEBHOOK_SECRET },
    { COMPANY_STAGING_API_ORIGIN: 'http://sandbox.example.org' }, { COMPANY_STAGING_API_ORIGIN: 'https://127.0.0.1' },
    { COMPANY_STAGING_API_ORIGIN: 'https://sandbox.example.org/?key=' + config.COMPANY_RAZORPAY_KEY_SECRET }]) {
    const result = assess({ ...config, ...patch });
    assert.equal(result.configuration, 'BLOCKED');
    for (const key of ['ACCOUNT_ID','KEY_ID','KEY_SECRET','WEBHOOK_SECRET']) {
      assert.equal(JSON.stringify(result).includes(config['COMPANY_RAZORPAY_' + key]), false);
    }
  }
});
