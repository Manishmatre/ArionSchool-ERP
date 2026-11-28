const express = require('express');
const router = express.Router();
const maintenanceController = require('../controllers/maintenanceController');
const { protect } = require('../middlewares/auth');
const roleCheck = require('../middlewares/roleCheck');

router.use(protect);

router.get('/tickets', maintenanceController.getTickets);
router.post(
  '/tickets',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'facility_manager', 'teacher', 'staff']),
  maintenanceController.createTicket
);
router.put(
  '/tickets/:id',
  roleCheck(['super_admin', 'school_owner', 'school_admin', 'principal', 'facility_manager', 'staff']),
  maintenanceController.updateTicket
);
router.get('/stats', maintenanceController.getFacilityStats);

module.exports = router;
