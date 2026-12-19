const { assess } = require('../scripts/check-company-sandbox');
const { reject } = require('./companyAccess');

// The API and signing secrets stay in the server environment. Only the
// dedicated, non-production company merchant is eligible for submission.
function enabled(order) {
  return order.account === process.env.COMPANY_RAZORPAY_ACCOUNT_ID && assess(process.env).problems.length === 0;
}
const receipt = refund => 'arion_' + refund._id;
function instructions(refund) {
  const key = receipt(refund);
  return { key, body: JSON.stringify({ amount: refund.amountPaise, speed: 'normal', receipt: key }) };
}
async function call(order, path, post) {
  if (!enabled(order)) reject(409, 'Dedicated test merchant unavailable.');
  const auth = process.env.COMPANY_RAZORPAY_KEY_ID + ':' + process.env.COMPANY_RAZORPAY_KEY_SECRET;
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: post ? 'POST' : 'GET', signal: AbortSignal.timeout(15000), redirect: 'error',
    headers: { Authorization: 'Basic ' + Buffer.from(auth).toString('base64'),
      ...(post && { 'Content-Type': 'application/json', 'X-Refund-Idempotency': post.key }) },
    ...(post && { body: post.body })
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error('Provider did not confirm the operation.');
  }
  return response.json();
}

async function lookup(order, refund) {
  if (refund.providerId) return call(order, 'refunds/' + refund.providerId);
  // A timeout can precede the response containing the refund ID. Search by
  // the original receipt. Never infer failure from a missing page or receipt.
  for (let skip = 0; skip < 500; skip += 100) {
    const page = await call(order, 'payments/' + order.payment + '/refunds?count=100&skip=' + skip);
    if (!Array.isArray(page?.items)) throw new Error('Invalid refund list.');
    const matches = page.items.filter(item => item.receipt === receipt(refund));
    if (matches.length > 1) reject(409, 'Multiple refunds match this receipt. Check the merchant dashboard.');
    if (matches.length) return matches[0];
    if (page.items.length < 100) return null;
  }
  reject(409, 'Review the payment history in the merchant dashboard.');
}

async function checkPayment(order, processed) {
  const payment = await call(order, 'payments/' + order.payment);
  if (payment?.id !== order.payment || payment.order_id !== order.providerId ||
      payment.currency !== 'INR' || payment.amount !== order.amountPaise || !payment.captured ||
      payment.status !== 'captured' || payment.amount_refunded !== processed) {
    reject(409, 'Merchant payment and local totals differ. Reconcile before submission.');
  }
}
const submit = (order, refund) => call(order, 'payments/' + order.payment + '/refund', instructions(refund));

module.exports = { enabled, receipt, instructions, lookup, checkPayment, submit };
