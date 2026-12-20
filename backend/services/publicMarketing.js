const Plan = require('../models/SubscriptionPlan');
const Lead = require('../models/PlatformLead');
const { wrap, reject } = require('./companyAccess');
const { moduleKeys } = require('./schoolAccess');

const published = { isActive: true, isPublic: true };
const fields = 'name description price currency billingCycle maxStudents maxStaff maxCampuses storageLimitGb features allowedModules trialDays -_id';

exports.catalog = wrap(async (_req, res) => {
  const plans = await Plan.find(published).select(fields).sort({ price: 1, name: 1 }).lean();
  const data = plans.map(plan => ({ ...plan, allowedModules: plan.allowedModules ?? moduleKeys }));
  res.json({ success: true, count: data.length, data });
});

function field(value, max, label, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim()) ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) || (label !== 'message' && /[\r\n]/.test(value))) {
    reject(400, 'Check the ' + label + '.');
  }
  return value.trim();
}

exports.enquire = wrap(async (req, res) => {
  const form = req.body;
  if (!req.is('application/json') || !form || typeof form !== 'object' || Array.isArray(form) ||
      form.website || Number(req.get('content-length')) > 16000) {
    reject(400, 'Check the request and try again.');
  }
  const contactName = field(form.contactName ?? form.name, 100, 'contact name', true);
  const schoolName = field(form.schoolName, 160, 'school name', true);
  const email = field(form.email, 254, 'email address', true).toLowerCase();
  const phone = field(form.phone, 32, 'phone number', true);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)) reject(400, 'Enter a valid email address.');
  if (!/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, ''))) {
    reject(400, 'Enter a phone number with 7 to 15 digits.');
  }
  const intent = form.intent ?? 'demo';
  if (!['demo', 'quote', 'contact'].includes(intent)) reject(400, 'Choose an enquiry type.');
  const page = field(form.sourcePage, 120, 'source page') || '/';
  if (!/^\/[a-z0-9/-]*$/.test(page) || page.includes('//')) reject(400, 'Invalid source page.');
  const requestId = field(form.requestId, 64, 'submission reference');
  if (requestId && !/^[a-f0-9-]{32,64}$/i.test(requestId)) reject(400, 'Invalid submission reference.');
  const offer = field(form.offer, 24, 'offer');
  const studentCount = field(form.studentCount, 32, 'student count');
  if (offer && (offer !== 'launch' || intent !== 'quote' || form.plan)) {
    reject(400, 'Request a separate quote for the launch offer.');
  }
  if ((offer || studentCount) && !/^(?:[1-9]\d{0,6}|10000000)$/.test(studentCount)) {
    reject(400, 'Enter a whole number of students between 1 and 10,000,000.');
  }
  const planName = field(form.plan, 120, 'plan');
  if (planName && !await Plan.exists({ ...published, name: planName })) {
    reject(409, 'That plan is no longer listed. Choose a custom quote instead.');
  }
  const requestedSubdomain = field(form.requestedSubdomain, 63, 'portal name').toLowerCase();
  if (requestedSubdomain && !/^[a-z0-9][a-z0-9-]+[a-z0-9]$/.test(requestedSubdomain)) reject(400, 'Invalid portal name.');
  const lead = {
    schoolName, contactName, email, phone, requestedSubdomain,
    city: field(form.city, 100, 'city'), state: field(form.state, 100, 'state'),
    designation: field(form.designation, 100, 'designation'),
    board: field(form.board, 64, 'board'),
    studentCount,
    notes: field(form.notes, 2000, 'message', intent === 'contact'),
    offerCode: offer ? 'SCHOOL_FIRST_YEAR' : { demo: 'SCHOOL_DEMO', quote: 'SCHOOL_QUOTE', contact: 'SCHOOL_CONTACT' }[intent],
    source: 'landing_page', status: 'new',
    enquiry: { intent, page, plan: planName, channel: field(form.utmSource, 80, 'channel'),
      medium: field(form.utmMedium, 80, 'medium'), campaign: field(form.utmCampaign, 120, 'campaign') },
    ...(requestId && { requestId })
  };
  try {
    await Lead.create(lead);
  } catch (error) {
    // Retries can race after an interrupted response. Never return a stored lead.
    if (!requestId || error.code !== 11000 || !error.keyPattern?.requestId) throw error;
    if (!await Lead.exists({ requestId, email, schoolName, 'enquiry.intent': intent })) {
      reject(409, 'Submission reference already used. Reload the form before resubmitting.');
    }
  }
  res.status(201).json({ success: true, message: 'Your enquiry has been received.' });
});
