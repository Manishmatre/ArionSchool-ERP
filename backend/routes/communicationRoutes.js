const express = require('express');
const router = express.Router();
const communicationController = require('../controllers/communicationController');
const { protect } = require('../middlewares/auth');
const roleCheck = require('../middlewares/roleCheck');

// Webhook endpoints (no JWT required for incoming webhook)
router.get('/whatsapp-webhook', communicationController.whatsappWebhookVerify);
router.post('/whatsapp-webhook', communicationController.handleWhatsAppIncoming);

// Protected routes
router.use(protect);
router.get('/whatsapp-status', roleCheck(['school_admin']), communicationController.whatsappStatus);
router.get('/ptm-teachers', roleCheck(['school_admin','teacher']), communicationController.getPTMTeachers);

router.post(
  '/broadcast',
  roleCheck(['super_admin', 'school_admin', 'franchise_admin', 'principal']),
  communicationController.broadcastNotification
);

router.get('/ptm-slots', roleCheck(['school_admin','teacher','parent','student']), communicationController.getPTMSlots);
router.post(
  '/ptm-slots',
  roleCheck(['super_admin', 'school_admin', 'franchise_admin', 'principal', 'teacher']),
  communicationController.createPTMSlot
);
router.put('/ptm-slots/:id/book', roleCheck(['school_admin','parent','student']), communicationController.bookPTMSlot);

module.exports = router;
