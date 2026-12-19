const express = require('express');
const router = express.Router();
const {
  getDashboardStats,
  getStudentPerformanceReport,
  getStudentAttendanceReport,
  getStudentEnrollmentReport,
  getStudentCertificateReport,
  getCourseCompletionReport,
  getCourseRevenueReport,
  getCoursePopularityReport,
  getRevenueReport,
  getPaymentReport,
  getOutstandingPaymentsReport,
  getFranchisePerformanceReport,
  getFranchiseComplianceReport,
  getStaffPerformanceReport,
  getStaffAttendanceReport,
  getPayrollReport
} = require('../controllers/reportsController');

const { protect, authorize } = require('../middlewares/auth');

router.use(protect, authorize('school_admin', 'accountant'));

// Dashboard stats
router.get('/dashboard-stats', getDashboardStats);


// Student Reports
router.get('/student-performance/:studentId?', getStudentPerformanceReport);
router.get('/student-attendance', getStudentAttendanceReport);
router.get('/student-enrollment', getStudentEnrollmentReport);
router.get('/student-certificates', getStudentCertificateReport);

// Course Reports
router.get('/course-completion', getCourseCompletionReport);
router.get('/course-revenue', getCourseRevenueReport);
router.get('/course-popularity', getCoursePopularityReport);

// Financial Reports
router.get('/revenue', getRevenueReport);
router.get('/payments', getPaymentReport);
router.get('/outstanding-payments', getOutstandingPaymentsReport);

// School Reports
router.get('/campus-performance', getFranchisePerformanceReport);
router.get('/campus-compliance', getFranchiseComplianceReport);

// Staff Reports
router.get('/staff-performance', getStaffPerformanceReport);
router.get('/staff-attendance', getStaffAttendanceReport);
router.get('/payroll', getPayrollReport);

module.exports = router;
