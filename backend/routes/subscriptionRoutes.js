const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middlewares/auth');
const { resolveTenant } = require('../middlewares/tenantMiddleware');
const {
  getPlans,
  createPlan,
  updatePlan,
  deletePlan,
  getMySchoolSubscription,
  assignPlanToSchool
} = require('../controllers/subscriptionController');

// Preserve the legacy admin editor while keeping private prices off anonymous reads.
router.get('/plans', (req, res, next) => {
  if (!req.headers.authorization) return require('../services/publicMarketing').catalog(req, res, next);
  protect(req, res, next);
}, (req, res, next) => req.user.role === 'super_admin'
  ? getPlans(req, res, next) : require('../services/publicMarketing').catalog(req, res, next));

// Protected routes
router.use(protect);
router.use(resolveTenant());

router.get('/my-subscription', authorize('school_admin', 'accountant'), getMySchoolSubscription);

// Super Admin plan management
router.post('/plans', authorize('super_admin'), createPlan);
router.put('/plans/:id', authorize('super_admin'), updatePlan);
router.delete('/plans/:id', authorize('super_admin'), deletePlan);
router.post('/assign', authorize('super_admin'), assignPlanToSchool);

module.exports = router;
