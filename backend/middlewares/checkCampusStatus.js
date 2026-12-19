const { schoolAccess, moduleFor, accountDenial } = require('../services/schoolAccess');

module.exports = async function checkCampusStatus(req, res, next) {
  try {
    if (req.user.role === 'super_admin') return next();
    // Keep account recovery and billing information available during suspension.
    if (['/api/auth', '/api/users', '/api/company-help'].includes(req.baseUrl) ||
        (req.baseUrl === '/api/subscriptions' && req.path === '/my-subscription')) return next();

    let id = req.user.franchise;
    if (!id && req.user.role === 'student') {
      const student = await require('../models/Student').findOne({ user: req.user._id }).select('franchise').lean();
      id = student?.franchise;
    }
    if (!id) return next();
    const access = await schoolAccess(id);
    const denial = accountDenial(access, req.user.role);
    if (denial) return res.status(denial.status).json({ success: false, code: denial.code, message: denial.message });
    const feature = moduleFor(req.baseUrl);
    if (feature && access.flags[feature] === false) {
      return res.status(403).json({ success: false, code: 'MODULE_DISABLED', message: 'This module is disabled for your school.' });
    }
    return next();
  } catch {
    return res.status(503).json({ success: false, message: 'Unable to verify school access. Please try again.' });
  }
};
