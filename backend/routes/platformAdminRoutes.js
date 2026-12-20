const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middlewares/auth');
const {
  // Public
  checkSubdomainAvailability,
  getPublicPlatformConfig,
  createPublicLead,
  // Analytics
  getPlatformOverview,
  // Schools CRUD & Lifecycle
  getAllSchools,
  getSchoolById,
  provisionSchool,
  updateSchool,
  updateSchoolStatus,
  updateSchoolFeatures,
  resetSchoolAdminPassword,
  impersonateSchoolAdmin,
  deleteSchool,
  // Plans CRUD
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
  // Subscriptions & Billing
  getAllSubscriptions,
  updateSchoolSubscription,
  recordSubscriptionInvoice,
  getAllInvoices,
  // Domains
  getDomainsRegistry,
  updateSchoolDomain,
  // Leads CRM
  getLeads,
  createLead,
  updateLead,
  deleteLead,
  convertLeadToSchool,
  // Global Users
  getAllUsers,
  createPlatformUser,
  updatePlatformUser,
  deletePlatformUser,
  // Broadcasts & Config
  getBroadcasts,
  broadcastAnnouncement,
  deleteBroadcast,
  getPlatformConfig,
  updatePlatformConfig,
  // Audit & AI Telemetry
  getAuditLogs,
  getAiTelemetry
} = require('../controllers/platformAdminController');

// Public routes for standalone Marketing Landing Page
router.get('/public/check-subdomain/:subdomain', checkSubdomainAvailability);
router.get('/public/config', getPublicPlatformConfig);
router.get('/public/plans', require('../services/publicMarketing').catalog);
router.post('/public/leads', require('express-rate-limit')({
  windowMs: 15 * 60 * 1000, limit: 8, standardHeaders: true, legacyHeaders: false,
  message: { success: false, message: 'Too many enquiries. Please try again in 15 minutes.' }
}), createPublicLead);

const gateway = require('../services/companyGateway');
router.post('/public/company-payments', gateway.webhook);
const team = require('../services/companyAccess');
const { permit } = team;
router.post('/public/activate', team.activate);
const campus = require('../services/companyCampus');
router.post('/public/campus-activate', campus.activate);
router.use(protect);
router.get('/session', team.session);
router.get('/overview', permit('overview'), getPlatformOverview);
router.use('/report-schedules', require('./companyReportSchedules'));
router.get('/reports/:kind', permit('reports'), getPlatformOverview);
router.use('/sales', permit('sales'), require('./companySales'));
router.use('/operations', require('./companyOperations'));
router.get('/health', permit('health'), require('../services/companyReports').health);
router.use('/support', permit('support'), require('./companySupport'));
const refunds = require('../services/companyRefunds');
router.get('/refunds', permit('finance'), refunds.list);
router.post('/orders/:order/refunds', permit('finance.write'), refunds.create);
router.post('/refunds/:id/withdraw', permit('finance.write'), refunds.withdraw);
router.post('/refunds/:id/reconcile', permit('finance.write'), refunds.reconcile);
router.post('/refunds/:id/submit', authorize('super_admin'), refunds.submit);
router.use('/finance', require('./companyFinance'));
router.get('/orders', permit('finance'), gateway.list);
router.post('/orders/:id/reconcile', permit('finance.write'), gateway.reconcile);
router.post('/subscriptions/:schoolId/orders', permit('finance.write'), gateway.create);
const promotions = require('../services/companyPromotions');
const renewals = require('../services/companyRenewals');
router.get('/renewals', permit('finance'), renewals.list);
router.post('/renewals/refresh', permit('finance.write'), renewals.refresh);
router.get('/promotions', permit('finance'), promotions.list);
router.route('/subscriptions/:schoolId/discount').put(permit('finance.write'), promotions.reserve).delete(permit('finance.write'), promotions.reserve);
router.get('/subscriptions', permit('finance'), getAllSubscriptions);
router.get('/invoices', permit('finance'), getAllInvoices);
router.post('/subscriptions/:schoolId/invoices', permit('finance.write'), recordSubscriptionInvoice);
router.get('/plans', permit('finance'), getPlans);

// Everything below is restricted to existing company administrators.
router.use(authorize('super_admin'));
router.use('/integrations', require('./companyIntegrations'));
router.post('/promotions', promotions.write);
router.route('/promotions/:id').patch(promotions.write).delete(promotions.write);
router.route('/team-roles').post(team.roles).patch(team.roles).delete(team.roles);
router.get('/team', team.list);
router.post('/team', team.invite);
router.patch('/team/:id', team.change);
router.get('/team/:id/activity', team.history);

// 2. Schools / Tenants Full CRUD & Lifecycle
router.route('/schools')
  .get(getAllSchools)
  .post(provisionSchool);

router.route('/schools/:id')
  .get(getSchoolById)
  .put(updateSchool)
  .delete(deleteSchool);

router.get('/schools/:id/campus', campus.overview);
router.get('/schools/:id/campus/find', campus.lookup);
router.route('/schools/:id/campus/branches/:child').put(campus.changeBranch).delete(campus.changeBranch);
router.post('/schools/:id/campus/primary', campus.transfer);
router.post('/schools/:id/campus/invitations', campus.invite);
router.route('/schools/:id/campus/invitations/:invitation').patch(campus.revise).delete(campus.revise);

router.patch('/schools/:id/verification', require('../services/companyProfile').verify);
router.patch('/schools/:id/status', updateSchoolStatus);
router.patch('/schools/:id/features', updateSchoolFeatures);
router.post('/schools/:id/reset-password', resetSchoolAdminPassword);
router.post('/schools/:id/impersonate', impersonateSchoolAdmin);

// 3. Subscription Plans Full CRUD
router.post('/plans', createPlan);

router.route('/plans/:id')
  .put(updatePlan)
  .delete(deletePlan);

// 4. Subscriptions & Invoices
router.put('/subscriptions/:schoolId/add-ons', require('../services/companyAddOns').change);
router.put('/subscriptions/:schoolId', updateSchoolSubscription);
router.post('/subscriptions/:schoolId/lifecycle', require('../services/companyBilling').lifecycle);


// 5. Subdomains & Custom Domains Registry
router.get('/domains', getDomainsRegistry);
router.put('/domains/:schoolId', updateSchoolDomain);

// 6. Leads CRM & Founder's Offer Claims
router.route('/leads')
  .get(getLeads)
  .post(createLead);

router.route('/leads/:id')
  .put(updateLead)
  .delete(deleteLead);

router.post('/leads/:id/convert', convertLeadToSchool);

// 7. Global Users & Platform Team RBAC
router.route('/users')
  .get(getAllUsers)
  .post(createPlatformUser);

router.route('/users/:id')
  .put(updatePlatformUser)
  .delete(deletePlatformUser);

// 8. Broadcasts & System Settings
router.get('/broadcasts', getBroadcasts);
router.post('/broadcast', broadcastAnnouncement);
router.put('/broadcasts/:id', require('../controllers/notificationController').updateBroadcast);
router.delete('/broadcasts/:id', deleteBroadcast);

router.route('/config')
  .get(getPlatformConfig)
  .put(updatePlatformConfig);

// 9. Audit Logs & AI Telemetry
router.get('/audit-logs', getAuditLogs);
router.get('/ai-usage', getAiTelemetry);

module.exports = router;
