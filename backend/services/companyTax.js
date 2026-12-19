const { Profile, Register } = require('../models/CompanyTax');
const mongoose = require('mongoose');
const { wrap, reject, text } = require('./companyAccess');
const { range, csvCell } = require('./companyReports');
const School = require('../models/SchoolCampus');
const Subscription = require('../models/SchoolSubscription');
const dayKey = value => new Date(+value + 19800000).toISOString().slice(0, 10);

function parseTerms(input) {
  const gstin = text(input.gstin, 15, 'issuer GSTIN').toUpperCase();
  const recipientGstin = input.recipientGstin ? text(input.recipientGstin, 15, 'recipient GSTIN').toUpperCase() : '';
  const registration = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  if (!registration.test(gstin) || (recipientGstin && !registration.test(recipientGstin))) reject(400, 'Check the GSTIN format.');
  const place = text(input.place, 2, 'place of supply');
  const code = text(input.code, 6, 'service code');
  const { regime, rateBps } = input;
  if (!/^\d{2}$/.test(place) || place === '00' || !/^\d{6}$/.test(code) ||
      !['IGST','CGST+SGST','CGST+UTGST'].includes(regime) ||
      (regime === 'IGST') === (gstin.slice(0, 2) === place)) reject(400, 'Check the service code, place of supply and tax components.');
  if (!Number.isSafeInteger(rateBps) || rateBps <= 0 || rateBps > 10000) reject(400, 'Check the approved total rate.');
  return { issuer: text(input.issuer, 150, 'issuer name'), issuerAddress: text(input.issuerAddress, 320, 'issuer address'),
    recipient: text(input.recipient, 150, 'recipient name'), recipientAddress: text(input.recipientAddress, 320, 'recipient address'),
    gstin, recipientGstin, place, code, regime, rateBps };
}

// All inputs and outputs are in paise. Half-up, with any odd split paise
// allocated to the second component. No floating point multiplication.
function portion(amount, numerator, denominator) {
  const base = BigInt(denominator);
  return Number((BigInt(amount) * BigInt(numerator) + base / 2n) / base);
}
function breakdown(gross, tax, regime) {
  const cgst = regime === 'IGST' ? 0 : Math.floor(tax / 2);
  return { taxable: gross - tax, tax, cgst, sgst: regime === 'CGST+SGST' ? tax - cgst : 0,
    utgst: regime === 'CGST+UTGST' ? tax - cgst : 0, igst: regime === 'IGST' ? tax : 0 };
}
function inclusive(gross, terms) {
  return breakdown(gross, portion(gross, terms.rateBps, 10000 + terms.rateBps), terms.regime);
}
function adjustment(total, tax, credited, amount) {
  if (!tax) return;
  // Allocate cumulatively. When the last credit exhausts the invoice,
  // every component must equal the original amount, including odd paise.
  const upto = value => breakdown(value, portion(value, tax.amounts.tax, total), tax.terms.regime);
  const before = upto(credited), after = upto(credited + amount);
  return Object.fromEntries(Object.keys(after).map(key => [key, after[key] - before[key]]));
}
const latest = school => Profile.findOne({ school }).sort({ revision: -1 });
async function snapshot(tx, school, amount) {
  const profile = await latest(school).session(tx).lean();
  if (profile?.active) return { profile: profile._id, terms: profile.terms, amounts: inclusive(amount, profile.terms) };
}

const settings = wrap(async (req, res) => {
  const school = req.params.school;
  if (!mongoose.isObjectIdOrHexString(school)) reject(400, 'Choose a school.');
  const campus = await School.findById(school).select('name address').lean();
  if (!campus) reject(404, 'School not found.');
  const data = await latest(school).lean();
  if (req.method === 'GET') {
    const history = await Profile.find({ school }).sort({ revision: -1 }).limit(20).populate('actor','name').lean();
    return res.json({ success: true, campus, data, history });
  }
  const { active, revision } = req.body;
  if (typeof active !== 'boolean' || (!active && !data?.active)) reject(400, 'Choose a valid tax setting.');
  if (revision !== (data?.revision || 0)) reject(409, 'Profile changed. Reopen tax settings.');
  const approval = text(req.body.approval, 240, 'approval reference');
  const terms = active ? parseTerms(req.body) : data.terms;
  const profile = await Profile.create({ school, revision: revision + 1, actor: req.user._id, active, approval, terms });
  res.json({ success: true, data: profile });
});

async function context(req) {
  const id = req.params.invoice;
  if (!mongoose.isObjectIdOrHexString(id)) reject(400, 'Invalid invoice.');
  const sub = await Subscription.findOne({ 'invoices._id': id }, { school: 1, 'invoices.$': 1 }).lean();
  const invoice = sub?.invoices[0];
  if (!invoice) reject(404, 'Invoice not found.');
  const gross = Math.round(invoice.amount * 100);
  if (invoice.currency !== 'INR' || invoice.status !== 'paid' || invoice.paymentMethod === 'waived' ||
      !Number.isSafeInteger(gross) || gross <= 0 || !invoice.paidAt) reject(409, 'Choose a paid INR invoice.');
  const ledger = await Register.findById(id) || new Register({ _id: id, invoice: invoice.invoiceNumber, school: sub.school });
  if (String(ledger.school) !== String(sub.school) || ledger.invoice !== invoice.invoiceNumber) reject(409, 'Check invoice ownership.');
  const live = ledger.notes.filter(note => !note.voidedAt);
  const credited = live.reduce((sum, note) => sum + note.amountPaise, 0);
  return { invoice, ledger, live, gross, credited };
}
const credits = wrap(async (req, res) => {
  const { invoice, ledger, live, gross, credited } = await context(req);
  if (req.method === 'GET') {
    await ledger.populate('notes.actor notes.voidedBy', 'name');
    if (req.query.format === 'csv') {
      const rows = [['invoice','document','dateIST','grossPaise','taxablePaise','cgstPaise','sgstPaise','utgstPaise','igstPaise','status','reason','correction','recordedBy','voidedBy']];
      for (const n of ledger.notes) rows.push([ledger.invoice, n.number, n.day, n.amountPaise, n.amounts?.taxable,
        n.amounts?.cgst, n.amounts?.sgst, n.amounts?.utgst, n.amounts?.igst, n.voidedAt ? 'void' : 'recorded', n.reason, n.voidReason, n.actor?.name, n.voidedBy?.name]);
      return res.attachment('credits-' + ledger.id + '.csv').type('text/csv')
        .send('\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n');
    }
    return res.json({ success: true, data: { notes: ledger.notes, revision: ledger.revision, gross, credited,
      remaining: gross - credited, tax: invoice.tax, invoiceNumber: ledger.invoice, paidOn: dayKey(invoice.paidAt) } });
  }
  if (req.body.revision !== ledger.revision || req.body.invoiceNumber !== ledger.invoice) reject(409, 'Reload the credit register.');
  const reason = text(req.body.reason, 360, 'reason');
  if (req.params.note) {
    const note = live.at(-1);
    if (!note || note.id !== req.params.note) reject(409, 'Only the last active credit can be voided.');
    note.set({ voidReason: reason, voidedBy: req.user._id, voidedAt: new Date() });
  } else {
    const { day, amountPaise } = req.body;
    const number = text(req.body.number, 16, 'approved document number').toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9/-]{0,15}$/.test(number)) reject(400, 'Check the credit note number.');
    if (ledger.notes.some(n => n.number === number)) reject(409, 'Document number already recorded.');
    if (typeof day !== 'string') reject(400, 'Choose the credit date.');
    range({ from: day, to: day }, new Date());
    if (day < (live.at(-1)?.day || dayKey(invoice.paidAt)) || day > dayKey(Date.now())) reject(400, 'Check the credit date against the invoice and earlier notes.');
    if (!Number.isSafeInteger(amountPaise) || amountPaise < 1 || amountPaise > gross - credited) reject(400, 'Check the remaining invoice balance.');
    ledger.notes.push({ number, amountPaise, day, reason, actor: req.user._id, amounts: adjustment(gross, invoice.tax, credited, amountPaise) });
  }
  ledger.revision++;
  await ledger.save();
  res.status(req.params.note ? 200 : 201).json({ success: true, revision: ledger.revision });
});
module.exports = { settings, credits, snapshot, parseTerms, inclusive, adjustment };
