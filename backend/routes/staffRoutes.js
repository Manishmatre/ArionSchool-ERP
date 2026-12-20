const express = require('express');
const router = express.Router();
const {
  getAllStaff,
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
  updateStaffStatus,
  markAttendance,
  applyLeave,
  getStaffStats
} = require('../controllers/staffController');
const { protect } = require('../middlewares/auth');
const authorize = require('../middlewares/roleCheck');

// Protect all routes
router.use(protect);

// Choice lists must not expose salary, address or contact records to teachers.
router.get('/choices', authorize('school_admin', 'teacher', 'class_teacher', 'staff', 'hr_manager'), async (req, res, next) => {
  try {
    const self = ['teacher', 'class_teacher', 'staff'].includes(req.user.role);
    const query = req.user.role === 'super_admin' ? {} : { franchise: req.user.franchise };
    if (self) query.user = req.user._id;
    const data = await require('../models/Staff').find(query)
      .select('personalInfo.firstName personalInfo.lastName staffId').sort({ 'personalInfo.firstName': 1, _id: 1 }).lean();
    res.json({ success:true, data });
  } catch (error) { next(error); }
});

router.get('/stats', authorize('super_admin', 'franchise_admin'), getStaffStats);

router.route('/')
  .get(authorize('super_admin', 'franchise_admin'), getAllStaff)
  .post(authorize('super_admin', 'franchise_admin'), createStaff);

router.route('/:id')
  .get(authorize('super_admin', 'franchise_admin'), getStaff)
  .put(authorize('super_admin', 'franchise_admin'), updateStaff)
  .delete(authorize('super_admin'), deleteStaff);

router.put('/:id/status', authorize('super_admin', 'franchise_admin'), updateStaffStatus);
router.post('/:id/attendance', authorize('super_admin', 'franchise_admin'), markAttendance);
router.post('/:id/leave', authorize('super_admin', 'franchise_admin'), applyLeave);

module.exports = router;
