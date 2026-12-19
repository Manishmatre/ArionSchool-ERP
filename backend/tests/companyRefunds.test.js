const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Types } = require('mongoose');
const { instructions } = require('../services/companyRefundProvider');

test('refund retries retain one receipt and identical paise body without private information', () => {
  const draft = { _id: new Types.ObjectId(), amountPaise: 98765, reason: 'Confidential request' };
  const original = instructions(draft);
  assert.match(original.key, /^arion_[a-f0-9]{24}$/);
  assert.deepEqual(JSON.parse(original.body), { amount: draft.amountPaise, speed: 'normal', receipt: original.key });
  assert.deepEqual(instructions({ ...draft, _id: String(draft._id), status: 'unknown' }), original);
  assert.notEqual(instructions({ ...draft, _id: new Types.ObjectId() }).key, original.key);
});
