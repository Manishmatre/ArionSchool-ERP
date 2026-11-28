const express = require('express');
const router = express.Router();
const clinicController = require('../controllers/clinicController');
const { protect } = require('../middlewares/auth');
const roleCheck = require('../middlewares/roleCheck');

router.use(protect);

router.get('/visits', clinicController.getVisits);
router.post(
  '/visits',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'nurse', 'staff']),
  clinicController.createVisit
);
router.put(
  '/visits/:id',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'nurse', 'staff']),
  clinicController.updateVisit
);
router.get('/health-alerts', clinicController.getHealthAlerts);

module.exports = router;
