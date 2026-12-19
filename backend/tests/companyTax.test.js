const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inclusive, adjustment, parseTerms } = require('../services/companyTax');

test('inclusive splits stay in integer paise and cumulative credits preserve every invoice component', () => {
  const terms = { rateBps: 1800, regime: 'CGST+SGST' };
  assert.deepEqual(inclusive(11800, terms), { tax: 1800, taxable: 10000, cgst: 900, sgst: 900, igst: 0, utgst: 0 });
  for (const regime of ['CGST+SGST', 'CGST+UTGST', 'IGST']) {
    for (const total of [1, 5, 103, 10005, 125999, 999999999997]) {
      const config = { ...terms, regime };
      const amounts = inclusive(total, config);
      assert.equal(amounts.tax + amounts.taxable, total);
      assert.equal(amounts.igst + amounts.sgst + amounts.cgst + amounts.utgst, amounts.tax);
      const first = Math.floor(total / 3);
      const second = Math.floor((total - first) / 2);
      let partial = 0;
      const parts = [first, second, total - first - second].map(value => {
        const part = adjustment(total, { terms: config, amounts }, partial, value);
        partial += value;
        assert.equal(part.tax + part.taxable, value);
        assert.ok(Object.values(part).every(n => Number.isSafeInteger(n) && n >= 0));
        return part;
      });
      for (const key of Object.keys(amounts)) {
        assert.equal(parts.reduce((sum, part) => sum + part[key], 0), amounts[key]);
      }
    }
  }
  assert.equal(adjustment(100, undefined, 0, 10), undefined);
});

test('tax profiles reject missing identifiers, invalid rates and conflicting supply settings', () => {
  const approved = { issuer: 'QA', issuerAddress: 'Test issuer', recipient: 'School', recipientAddress: 'Test recipient',
    gstin: '27ABCDE1234F1Z5', place: '27', code: '998313', regime: 'CGST+SGST', rateBps: 1800 };
  assert.equal(parseTerms(approved).rateBps, 1800);
  for (const patch of [{ gstin: '0' }, { recipientGstin: 'unknown' }, { rateBps: '1800' }, { rateBps: 0 },
        { rateBps: 10001 }, { regime: 'IGST' }, { place: '31' }, { code: '31' }, { issuerAddress: ' ' }]) {
    assert.throws(() => parseTerms({ ...approved, ...patch }), { statusCode: 400 });
  }
});
