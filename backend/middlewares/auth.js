const checkCampusStatus = require('./checkCampusStatus');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const LoginActivity = require('../models/LoginActivity');

const trackPlatformAction = (req, res, user) => {
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return;

  const routePath = `${req.baseUrl || ''}${req.route?.path || req.path || ''}`
    .replace(/\/{2,}/g, '/')
    .split('?')[0]
    .slice(0, 300);
  if (/(?:^|\/)(?:preview|render-preview|generate-sample|calculate|estimate|validate)(?:\/|$)/i.test(routePath)) return;

  const action = req.method === 'POST' ? 'created' : req.method === 'DELETE' ? 'deleted' : 'updated';
  const segments = routePath.split('/').filter((segment) => segment && segment !== 'api' && !segment.startsWith(':'));
  const resource = (segments[0] || 'platform').replace(/-/g, ' ');

  if (typeof res.once !== 'function') return;
  res.once('finish', () => {
    LoginActivity.create({
      user: user._id,
      eventType: 'action',
      occurredAt: new Date(),
      ipAddress: String(req.ip || '').slice(0, 100),
      userAgent: String(req.get('user-agent') || '').slice(0, 300),
      method: 'api_action',
      action,
      resource,
      path: routePath,
      httpMethod: req.method,
      statusCode: res.statusCode,
      role: user.role || '',
      franchise: user.franchise?._id || user.franchise || null,
    }).catch((error) => {
      console.error('Could not record platform activity:', error.message);
    });
  });
};

// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  } else if (req.query && req.query.token) {
    token = req.query.token;
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);
    
    if (!req.user || !req.user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or inactive'
      });
    }

    if ((decoded.ver || 0) !== (req.user.tokenVersion || 0)) {
      return res.status(401).json({
        success: false,
        message: 'Session has expired. Please sign in again.'
      });
    }

    if (req.user.role === 'company_employee' && (req.user.franchise ||
        !(req.baseUrl === '/api/platform-admin' ||
          (req.baseUrl === '/api/auth' && ['/me', '/logout'].includes(req.path)) ||
          (req.baseUrl === '/api/users' && req.path === '/change-password')))) {
      return res.status(403).json({ success: false, message: 'Company accounts cannot access school workspaces.' });
    }
    trackPlatformAction(req, res, req.user);
    if (require('../utils/tenantAccess').isSchoolTenantUser(req.user) && !req.user.franchise &&
        !['/api/auth', '/api/users'].includes(req.baseUrl)) {
      return res.status(403).json({ success: false, message: 'A school assignment is required.' });
    }
    
    return require('../services/companyStorage').scoped(req.user, () => checkCampusStatus(req, res, next));
  } catch (error) {
    if (!['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError', 'CastError'].includes(error.name)) {
      return res.status(503).json({ success: false, message: 'Account verification temporarily unavailable.' });
    }
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route'
    });
  }
};

exports.authorize = require('./roleCheck');

// Check fine-grained action permission or administrative role
exports.hasPermission = (permission) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    const adminRoles = ['super_admin', 'school_owner', 'school_admin', 'franchise_admin', 'principal'];
    if (adminRoles.includes(req.user.role)) {
      return next();
    }
    if (Array.isArray(req.user.permissions) && req.user.permissions.includes(permission)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: `Permission denied: Required capability '${permission}' is not granted to this account`
    });
  };
};
