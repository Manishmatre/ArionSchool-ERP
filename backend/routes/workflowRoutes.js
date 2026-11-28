const express = require('express');
const router = express.Router();
const workflowController = require('../controllers/workflowController');
const { protect } = require('../middlewares/auth');
const roleCheck = require('../middlewares/roleCheck');

router.use(protect);

router.get(
  '/pending',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'vice_principal']),
  workflowController.getPendingApprovals
);

router.post(
  '/action',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'vice_principal']),
  workflowController.actionApproval
);

module.exports = router;
