// Configuration is read from the backend only. Never serialize credentials,
// provider error objects, order metadata or actual customer information.
const { isIP } = require('node:net');
const path = require('node:path');

function assess(env) {
  const problems = [];
  if ((env.COMPANY_RAZORPAY_MODE || 'test') !== 'test' || env.NODE_ENV === 'production') {
    problems.push('Use a non-production process with the company gateway set to test mode.');
  }
  for (const key of ['ACCOUNT_ID','KEY_ID','KEY_SECRET','WEBHOOK_SECRET']) {
    const name = 'COMPANY_RAZORPAY_' + key;
    const value = env[name];
    if (!value || !value.trim()) problems.push('Missing ' + name);
    else if (value.trim() !== value || value === env['RAZORPAY_' + key]) problems.push('Check dedicated ' + name);
  }
  if (env.COMPANY_RAZORPAY_KEY_ID && !/^rzp_test_[A-Za-z0-9]+$/.test(env.COMPANY_RAZORPAY_KEY_ID)) {
    problems.push('Only a test-mode company key is accepted.');
  }
  if (env.COMPANY_RAZORPAY_KEY_SECRET && env.COMPANY_RAZORPAY_KEY_SECRET === env.COMPANY_RAZORPAY_WEBHOOK_SECRET) {
    problems.push('Use separate API and webhook secrets.');
  }
  let callback;
  try {
    const origin = new URL(env.COMPANY_STAGING_API_ORIGIN);
    if (origin.protocol !== 'https:' || origin.username || origin.password || origin.search || origin.hash ||
        origin.pathname !== '/' || isIP(origin.hostname) || !origin.hostname.includes('.') ||
        /\.(local|localhost|internal|invalid|test|example)$/.test(origin.hostname)) throw new Error();
    callback = origin.origin + '/api/platform-admin/public/company-payments';
  } catch {
    problems.push('Set COMPANY_STAGING_API_ORIGIN to the public HTTPS staging origin without a path.');
  }
  return { configuration: problems.length ? 'BLOCKED' : 'ready for operator checks', problems,
    ...(callback && { callback }), events: ['payment.captured','payment.failed','refund.created','refund.processed','refund.failed'],
    credentialCheck: 'not run', merchantWorkflow: 'not verified' };
}

async function main() {
  require('dotenv').config({ path: path.resolve(__dirname, '../.env'), quiet: true });
  const state = assess(process.env);
  if (state.problems.length) process.exitCode = 2;
  else if (process.argv.includes('--check-access')) {
    let timer;
    try {
      const Razorpay = require('razorpay');
      const client = new Razorpay({ key_id: process.env.COMPANY_RAZORPAY_KEY_ID, key_secret: process.env.COMPANY_RAZORPAY_KEY_SECRET });
      const result = await Promise.race([client.orders.all({ count: 1 }),
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error()), 15000); })]);
      if (!Array.isArray(result?.items)) throw new Error();
      state.credentialCheck = 'read-only test order access confirmed';
    } catch {
      state.credentialCheck = 'BLOCKED. Check merchant access and network connectivity.';
      process.exitCode = 2;
    } finally { clearTimeout(timer); }
  }
  console.log(JSON.stringify(state, null, 2));
}

if (require.main === module) main().catch(() => {
  process.exitCode = 2;
  console.error('Sandbox preparation failed. Review the server environment.');
});
module.exports = { assess };
