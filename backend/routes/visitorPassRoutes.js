const express = require('express');
const router = express.Router();
const visitorPassController = require('../controllers/visitorPassController');
const { protect } = require('../middlewares/auth');
const roleCheck = require('../middlewares/roleCheck');

router.use(protect, roleCheck('school_admin', 'security_staff'));

router.get('/', visitorPassController.getPasses);
router.post(
  '/',
  visitorPassController.createPass
);
router.put(
  '/:id/checkout',
  visitorPassController.checkoutPass
);

module.exports = router;
