import { available } from './navigation/portal.mjs';
import { routeRoles } from './navigation/routes.mjs';
import { BrowserRouter as Router, Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { isRoleAllowed, getHomeRouteForRole } from './utils/roles';
import AppToast from './components/ui/AppToast';
import ReportsLayout from './components/ReportsLayout';

// Pages
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import { AuthLayout } from './components/auth/AuthLayout';
import { FiLock } from 'react-icons/fi';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import AdminDashboard from './pages/admin/AdminDashboard';
import PlatformDashboard from './pages/super_admin/PlatformDashboard';
import ManageSubscriptionPlans from './pages/super_admin/ManageSubscriptionPlans';
import TeacherDashboard from './pages/teacher/TeacherDashboard';
import ParentDashboard from './pages/parent/ParentDashboard';
import AccountantDashboard from './pages/accountant/AccountantDashboard';
import ActivityLog from './pages/admin/ActivityLog';
import StudentDashboard from './pages/student/StudentDashboard';
import ManageUsers from './pages/admin/ManageUsers';
import ManageCourses from './pages/admin/Courses';
import AddCourse from './pages/admin/AddCourse';
import CourseDetails from './pages/admin/CourseDetails';
import ManageCategories from './pages/admin/ManageCategories';
import ManageChapters from './pages/admin/ManageChapters';
import ManageTopics from './pages/admin/ManageTopics';
import ManageMCQs from './pages/admin/ManageMCQs';
import ManageExams from './pages/admin/ManageExams';
import PreviewExam from './pages/admin/PreviewExam';
import AddExam from './pages/admin/AddExam';
import CreateExam from './pages/admin/CreateExam';
import ExamDetails from './pages/admin/ExamDetails';
import EditExam from './pages/admin/EditExam';
import ExamAnalytics from './pages/admin/ExamAnalytics';
import AddEditMCQ from './pages/admin/AddEditMCQ';
import BatchAddLessons from './pages/admin/course-curriculum/BatchAddLessons';
import BatchAddMCQs from './pages/admin/course-curriculum/BatchAddMCQs';
import Reports from './pages/admin/Reports';
import StudentPerformanceReport from './pages/admin/reports/StudentPerformanceReport';
import StudentAttendanceReport from './pages/admin/reports/StudentAttendanceReport';
import StudentEnrollmentReport from './pages/admin/reports/StudentEnrollmentReport';
import StudentCertificateReport from './pages/admin/reports/StudentCertificateReport';
import RevenueReport from './pages/admin/reports/RevenueReport';
import PaymentReport from './pages/admin/reports/PaymentReport';
import OutstandingPaymentsReport from './pages/admin/reports/OutstandingPaymentsReport';
import CourseRevenueReport from './pages/admin/reports/CourseRevenueReport';
import CoursePopularityReport from './pages/admin/reports/CoursePopularityReport';
import CourseCompletionReport from './pages/admin/reports/CourseCompletionReport';
import StaffAttendanceReport from './pages/admin/reports/StaffAttendanceReport';
import StaffPerformanceReport from './pages/admin/reports/StaffPerformanceReport';
import PayrollReport from './pages/admin/reports/PayrollReport';
import CampusPerformanceReport from './pages/admin/reports/CampusPerformanceReport';
import CampusComplianceReport from './pages/admin/reports/CampusComplianceReport';
import CampusReports from './pages/school_admin/CampusReports';
import ManageCampuses from './pages/admin/ManageCampuses';
import StudentPromotion from './pages/admin/StudentPromotion';
import SchoolBrandingSettings from './pages/admin/SchoolBrandingSettings';
import AddCampus from './pages/admin/AddCampus';
import CampusDetails from './pages/admin/CampusDetails';
import EditCampus from './pages/admin/EditCampus';
import ManageStudents from './pages/admin/ManageStudents';
import AddStudent from './pages/admin/AddStudent';
import StudentDetails from './pages/admin/StudentDetails';
import EditStudent from './pages/admin/EditStudent';
import ManageStaff from './pages/admin/ManageStaff';
import AddStaff from './pages/admin/AddStaff';
import StaffDetails from './pages/admin/StaffDetails';
import EditStaff from './pages/admin/EditStaff';
import StaffAttendance from './pages/admin/StaffAttendance';
import StaffSalary from './pages/admin/StaffSalary';
import StaffSalaryDetails from './pages/admin/StaffSalaryDetails';
import GenerateSalary from './pages/admin/GenerateSalary';
import AdvancePayment from './pages/admin/AdvancePayment';
import ManagePrograms from './pages/admin/ManagePrograms';
import ManageBatches from './pages/admin/ManageBatches';
import AcademicSetup from './pages/admin/AcademicSetup';
import SchoolFees from './pages/admin/SchoolFees';
import AccountingLedger from './pages/admin/AccountingLedger';
import SchoolInventory from './pages/admin/SchoolInventory';
import HostelManagement from './pages/admin/HostelManagement';
import SchoolExaminations from './pages/admin/SchoolExaminations';
import SchoolTimetable from './pages/admin/SchoolTimetable';
import SchoolLibrary from './pages/admin/SchoolLibrary';
import SchoolHomework from './pages/admin/SchoolHomework';
import VisitorGatePass from './pages/admin/VisitorGatePass';
import TransportGPS from './pages/admin/TransportGPS';
import LeaveManagement from './pages/admin/LeaveManagement';
import CommunicationsHub from './pages/admin/CommunicationsHub';
import ExcelOnboarding from './pages/admin/ExcelOnboarding';
import SchoolAttendance from './pages/admin/SchoolAttendance';
import SchoolTransferCertificates from './pages/admin/SchoolTransferCertificates';
import StudentDiscipline from './pages/admin/StudentDiscipline';
import SchoolEventsCalendar from './pages/admin/SchoolEventsCalendar';
import SchoolSurveys from './pages/admin/SchoolSurveys';
import SchoolClinic from './pages/admin/SchoolClinic';
import CampusMaintenance from './pages/admin/CampusMaintenance';
import ApprovalWorkflows from './pages/admin/ApprovalWorkflows';
import AlumniDirectory from './pages/admin/AlumniDirectory';
import AddBatch from './pages/admin/AddBatch';
import BatchDetails from './pages/admin/BatchDetails';
import EditBatch from './pages/admin/EditBatch';
import EditCourse from './pages/admin/EditCourse';
import ManagePayments from './pages/admin/ManagePayments';
import FinancialTransactions from './pages/admin/FinancialTransactions';
import AddPayment from './pages/admin/AddPayment';
import EditPayment from './pages/admin/EditPayment.jsx';
import GenerateCertificate from './pages/admin/GenerateCertificate';
import GenerateIdCard from './pages/admin/GenerateIdCard';
import IdCardManagement from './pages/admin/IdCardManagement';
import IdCardTemplateForm from './pages/admin/IdCardTemplateForm';
import StudentCertificateManagement from './pages/admin/StudentCertificateManagement';
import GenerateStudentCertificate from './pages/admin/GenerateStudentCertificate';
import StudentCertificateTemplateForm from './pages/admin/StudentCertificateTemplateForm';
import MarksheetManagement from './pages/admin/MarksheetManagement';
import MarksheetTemplateForm from './pages/admin/MarksheetTemplateForm';
import GenerateMarksheet from './pages/admin/GenerateMarksheet';
import CompanyProfile from './pages/admin/CompanyProfile';
import WebsiteSettings from './pages/admin/WebsiteSettings';
import AppManagement from './pages/admin/AppManagement';
import VerifyCertificate from './pages/VerifyCertificate';
import CertificateVerification from './pages/CertificateVerification';
import ManageOnlineClasses from './pages/admin/ManageOnlineClasses';
import AddOnlineClass from './pages/admin/AddOnlineClass';
import OnlineClassDetails from './pages/admin/OnlineClassDetails';
import EditOnlineClass from './pages/admin/EditOnlineClass';
import ManageAttendance from './pages/admin/ManageAttendance';
import ManageEnquiries from './pages/admin/ManageEnquiries';
import ManageAdmissions from './pages/admin/ManageAdmissions';
import ManageGallery from './pages/admin/ManageGallery';
import ManageNotifications from './pages/admin/ManageNotifications';
import CampusDashboard from './pages/school_admin/CampusDashboard';
import AiInsightsPage from './pages/AiInsightsPage';
import CampusSettings from './pages/school_admin/CampusSettings';
import CampusStudents from './pages/school_admin/CampusStudents';
import CampusAddStudent from './pages/school_admin/AddStudent';
import CampusEditStudent from './pages/school_admin/EditStudent';
import CampusAttendance from './pages/school_admin/CampusAttendance';
import CampusStaffAttendance from './pages/school_admin/CampusStaffAttendance';
import CampusPayments from './pages/school_admin/CampusPayments';
import CampusAddPayment from './pages/school_admin/AddPayment';
import CampusEditPayment from './pages/school_admin/EditPayment';
import CampusManageOnlineClasses from './pages/school_admin/ManageOnlineClasses';
import CampusAddOnlineClass from './pages/school_admin/AddOnlineClass';
import MyCertificates from './pages/student/MyCertificates';
import MyIdCard from './pages/student/MyIdCard';
import MyMarksheets from './pages/student/MyMarksheets';
import OnlineClasses from './pages/student/OnlineClasses';
import MyPayments from './pages/student/MyPayments';
import MyAttendance from './pages/student/MyAttendance';
import StudentProgress from './pages/student/StudentProgress';
import StudentCourses from './pages/student/MyCourses';
import StudentCourseDetails from './pages/student/CourseDetails';
import CourseLearning from './pages/student/CourseLearning';
import ViewChapters from './pages/student/ViewChapters';
import ViewTopic from './pages/student/ViewTopic';
import SelectTest from './pages/student/SelectTest';
import TakeTest from './pages/student/TakeTest';
import StudentExams from './pages/student/StudentExams';
import TakeExam from './pages/student/TakeExam';
import TestResults from './pages/student/TestResults';
import ViewResult from './pages/student/ViewResult';
import Profile from './pages/Profile';
import Notification from './components/Notification';
import Notifications from './pages/Notifications';
import ManageTestimonials from './pages/admin/ManageTestimonials';
import CampusTestimonials from './pages/school_admin/CampusTestimonials';
import StudentReviews from './pages/student/StudentReviews';

// Protected Route Component with School Role Equivalence
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.workspaceDenied) {
    return (
      <AuthLayout icon={FiLock} title="School access unavailable"
        description={<span role="alert">{user.workspaceDenied.message}</span>}>
        <div className="auth-form">
          <button type="button" className="auth-submit" onClick={() => window.location.reload()}>Check again</button>
          <button type="button" className="auth-secondary" onClick={() => logout()}>Sign out</button>
        </div>
      </AuthLayout>
    );
  }

  if (!allowedRoles || !isRoleAllowed(user.role, allowedRoles)) {
    const home = getHomeRouteForRole(user.role);
    if (home && location.pathname !== home) return <Navigate to={home} replace />;
    return (
      <AuthLayout icon={FiLock} title="Workspace unavailable"
        description="Ask your school administrator to review your access and assign a workspace to your account.">
        <button type="button" className="auth-submit" onClick={() => logout()}>Return to sign in</button>
      </AuthLayout>
    );
  }

  if (!available(user, location.pathname)) {
    const home = getHomeRouteForRole(user.role);
    return <AuthLayout icon={FiLock} title="School module unavailable"
      description={user.role === 'super_admin' ? 'Sign in with a school account to manage this campus activity.'
        : 'Ask your school administrator to check whether this module is enabled for your campus.'}>
      {home && home !== location.pathname && <a href={home} className="auth-submit">Return to your workspace</a>}
      <button type="button" className="auth-secondary" onClick={() => logout()}>Sign out</button>
    </AuthLayout>;
  }
  return children;
};

const RedirectCampusParam = ({ subPath = '' }) => {
  const { id } = useParams();
  return <Navigate to={`/admin/campuses/${id}${subPath}`} replace />;
};

const LegacySchoolPathRedirect = () => {
  const location = useLocation();
  const nextPath = location.pathname.replace(/^\/franchise_admin/, '/school') + (location.search || '') + location.hash;
  return <Navigate to={nextPath} replace />;
};

function App() {
  const { user } = useAuth();

  return (
      <Router>
        <AppToast />
        <Notification />
        <Routes>
          {/* Auth Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password/:token" element={<ResetPassword />} />
          <Route path="/register-super-admin" element={<Navigate to="/login" replace />} />

          {/* Public Routes */}
          <Route path="/verify-certificate" element={<CertificateVerification />} />
          <Route path="/campuses" element={<Navigate to="/login" replace />} />
          <Route path="/verify-certificate-public" element={<VerifyCertificate />} />

          {/* Default route based on role / Landing Page */}
          <Route
            path="/"
            element={user ? <Navigate to={getHomeRouteForRole(user.role)} replace /> : <LandingPage />}
          />
          <Route path="/home" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />

          {/* Platform Super Admin Routes */}
          <Route
            path="/super_admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/super_admin/dashboard']}>
                <PlatformDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/super_admin/plans"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/super_admin/plans']}>
                <ManageSubscriptionPlans />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/dashboard']}>
                <AdminDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ai-insights"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/ai-insights']}>
                <AiInsightsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/ai-center"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/ai-center']}>
                <AiInsightsPage />
              </ProtectedRoute>
            }
          />

          {/* Dedicated Teacher Workspace Route */}
          <Route
            path="/teacher/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/teacher/dashboard']}>
                <TeacherDashboard />
              </ProtectedRoute>
            }
          />

          {/* Dedicated Parent & Guardian Portal Route */}
          <Route
            path="/parent/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/parent/dashboard']}>
                <ParentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/parent/notifications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/parent/notifications']}>
                <Notifications />
              </ProtectedRoute>
            }
          />

          {/* Dedicated Accountant Desk Route */}
          <Route
            path="/accountant/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/accountant/dashboard']}>
                <AccountantDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/users']}>
                <ManageUsers />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/activity"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/activity']}>
                <ActivityLog />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses']}>
                <ManageCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses/add']}>
                <AddCourse />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses/:id/edit']}>
                <EditCourse />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/:courseId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses/:courseId']}>
                <CourseDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/:courseId/add-lessons"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses/:courseId/add-lessons']}>
                <BatchAddLessons />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/courses/:courseId/mcqs/batch"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/courses/:courseId/mcqs/batch']}>
                <BatchAddMCQs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/courses/:courseId/add-lessons"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/courses/:courseId/add-lessons']}>
                <BatchAddLessons />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/courses/:courseId/mcqs/batch"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/courses/:courseId/mcqs/batch']}>
                <BatchAddMCQs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/lessons/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/lessons/add']}>
                <BatchAddLessons />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/mcqs/batch"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/mcqs/batch']}>
                <BatchAddMCQs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/testimonials"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/testimonials']}>
                <ManageTestimonials />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reviews"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/reviews']}>
                <ManageTestimonials />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/categories"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/categories']}>
                <ManageCategories />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/chapters"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/chapters']}>
                <ManageChapters />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/topics"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/topics']}>
                <ManageTopics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/mcqs"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/mcqs']}>
                <ManageMCQs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams']}>
                <ManageExams />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/:examId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/:examId']}>
                <ExamDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/preview/:examId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/preview/:examId']}>
                <PreviewExam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/:examId/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/:examId/edit']}>
                <EditExam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/:examId/analytics"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/:examId/analytics']}>
                <ExamAnalytics />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/add']}>
                <CreateExam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exams/create"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exams/create']}>
                <CreateExam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/reports"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/reports']}>
                <ReportsLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Reports />} />
            <Route path="student-performance/:studentId?" element={<StudentPerformanceReport />} />
            <Route path="student-attendance" element={<StudentAttendanceReport />} />
            <Route path="student-enrollment" element={<StudentEnrollmentReport />} />
            <Route path="student-certificates" element={<StudentCertificateReport />} />
            <Route path="revenue" element={<RevenueReport />} />
            <Route path="payments" element={<PaymentReport />} />
            <Route path="outstanding-payments" element={<OutstandingPaymentsReport />} />
            <Route path="course-revenue" element={<CourseRevenueReport />} />
            <Route path="course-popularity" element={<CoursePopularityReport />} />
            <Route path="course-completion" element={<CourseCompletionReport />} />
            <Route path="staff-attendance" element={<StaffAttendanceReport />} />
            <Route path="staff-performance" element={<StaffPerformanceReport />} />
            <Route path="payroll" element={<PayrollReport />} />
            <Route path="campus-performance" element={<CampusPerformanceReport />} />
            <Route path="campus-compliance" element={<CampusComplianceReport />} />
          </Route>
          <Route
            path="/admin/mcqs/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/mcqs/add']}>
                <BatchAddMCQs />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/mcqs/edit/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/mcqs/edit/:id']}>
                <AddEditMCQ />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchises"
            element={
              <Navigate to="/admin/campuses" replace />
            }
          />
          <Route
            path="/admin/franchises/add"
            element={
              <Navigate to="/admin/campuses/add" replace />
            }
          />
          <Route
            path="/admin/franchises/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchises/:id']}>
                <RedirectCampusParam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchises/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchises/:id/edit']}>
                <RedirectCampusParam subPath="/edit" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/seat-requests"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/seat-requests']}>
                <Navigate to="/admin/campuses" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchise-plans"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchise-plans']}>
                <Navigate to="/admin/campuses" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchise-plans/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchise-plans/add']}>
                <Navigate to="/admin/campuses" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchise-plans/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchise-plans/:id/edit']}>
                <Navigate to="/admin/campuses" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchise-plans/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchise-plans/:id']}>
                <Navigate to="/admin/campuses" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/students']}>
                <ManageStudents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/students/add']}>
                <AddStudent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/students/:id']}>
                <StudentDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/students/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/students/:id/edit']}>
                <EditStudent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff']}>
                <ManageStaff />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff/add']}>
                <AddStaff />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff/:id']}>
                <StaffDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff/:id/edit']}>
                <EditStaff />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff-attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff-attendance']}>
                <StaffAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff-salary"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff-salary']}>
                <StaffSalary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff-salary/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff-salary/generate']}>
                <GenerateSalary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/staff-salary/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/staff-salary/:id']}>
                <StaffSalaryDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff-salary"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff-salary']}>
                <StaffSalary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff-salary/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff-salary/generate']}>
                <GenerateSalary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff-salary/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff-salary/:id']}>
                <StaffSalaryDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/advance-payment"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/advance-payment']}>
                <AdvancePayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/programs"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/programs']}>
                <ManagePrograms />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/academic-setup"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/academic-setup']}>
                <AcademicSetup />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/classes"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/classes']}>
                <AcademicSetup defaultTab="classes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/sections"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/sections']}>
                <AcademicSetup defaultTab="classes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/academic-years"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/academic-years']}>
                <AcademicSetup defaultTab="sessions" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/subjects"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/subjects']}>
                <AcademicSetup defaultTab="subjects" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/academic-setup"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/academic-setup']}>
                <AcademicSetup />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/classes"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/classes']}>
                <AcademicSetup defaultTab="classes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/sections"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/sections']}>
                <AcademicSetup defaultTab="classes" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/academic-years"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/academic-years']}>
                <AcademicSetup defaultTab="sessions" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/subjects"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/subjects']}>
                <AcademicSetup defaultTab="subjects" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/school-fees"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/school-fees']}>
                <SchoolFees />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/school-fees"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/school-fees']}>
                <SchoolFees />
              </ProtectedRoute>
            }
          />

          {/* School Student Promotion Routes */}
          <Route
            path="/admin/student-promotion"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-promotion']}>
                <StudentPromotion />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/student-promotion"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-promotion']}>
                <StudentPromotion />
              </ProtectedRoute>
            }
          />

          {/* Fee Collection & Quick Receipt Routes */}
          <Route
            path="/admin/school-fees/collect"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/school-fees/collect']}>
                <ManagePayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/fees"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/fees']}>
                <ManagePayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/school-fees/collect"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/school-fees/collect']}>
                <CampusPayments />
              </ProtectedRoute>
            }
          />

          {/* School Campuses & Administration Aliases */}
          <Route
            path="/admin/campuses"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/campuses']}>
                <ManageCampuses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/campuses/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/campuses/add']}>
                <AddCampus />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/campuses/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/campuses/:id']}>
                <CampusDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/campuses/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/campuses/:id/edit']}>
                <EditCampus />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/settings"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/settings']}>
                <WebsiteSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/audit-logs"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/audit-logs']}>
                <ActivityLog />
              </ProtectedRoute>
            }
          />

          {/* School Branding & Multi-Tenant Settings */}
          <Route
            path="/admin/settings/branding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/settings/branding']}>
                <SchoolBrandingSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/branding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/branding']}>
                <SchoolBrandingSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/settings/branding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/settings/branding']}>
                <SchoolBrandingSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/branding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/branding']}>
                <SchoolBrandingSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/accounting-ledger"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/accounting-ledger']}>
                <AccountingLedger />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/accounting-ledger"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/accounting-ledger']}>
                <AccountingLedger />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/inventory"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/inventory']}>
                <SchoolInventory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/inventory"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/inventory']}>
                <SchoolInventory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/hostel"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/hostel']}>
                <HostelManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/examinations"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/examinations']}>
                <SchoolExaminations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/exam-seating"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/exam-seating']}>
                <SchoolExaminations initialTab="seating" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/examinations"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/examinations']}>
                <SchoolExaminations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/exam-seating"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/exam-seating']}>
                <SchoolExaminations initialTab="seating" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/timetable"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/timetable']}>
                <SchoolTimetable />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/timetable"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/timetable']}>
                <SchoolTimetable />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/library"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/library']}>
                <SchoolLibrary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/library"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/library']}>
                <SchoolLibrary />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/homework"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/homework']}>
                <SchoolHomework />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/homework"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/homework']}>
                <SchoolHomework />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/visitor-pass"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/visitor-pass']}>
                <VisitorGatePass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/visitor-pass"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/visitor-pass']}>
                <VisitorGatePass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/visitors"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/visitors']}>
                <VisitorGatePass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/visitors"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/visitors']}>
                <VisitorGatePass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/transport"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/transport']}>
                <TransportGPS />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/transport"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/transport']}>
                <TransportGPS />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/leaves"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/leaves']}>
                <LeaveManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/leaves"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/leaves']}>
                <LeaveManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/shifts"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/shifts']}>
                <LeaveManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/shifts"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/shifts']}>
                <LeaveManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/communications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/communications']}>
                <CommunicationsHub />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/communications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/communications']}>
                <CommunicationsHub />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/onboarding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/onboarding']}>
                <ExcelOnboarding />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/onboarding"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/onboarding']}>
                <ExcelOnboarding />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/school-attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/school-attendance']}>
                <SchoolAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/school-attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/school-attendance']}>
                <SchoolAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/transfer-certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/transfer-certificates']}>
                <SchoolTransferCertificates />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/transfer-certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/transfer-certificates']}>
                <SchoolTransferCertificates />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/discipline"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/discipline']}>
                <StudentDiscipline />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/discipline"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/discipline']}>
                <StudentDiscipline />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events-calendar"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/events-calendar']}>
                <SchoolEventsCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/events-calendar"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/events-calendar']}>
                <SchoolEventsCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/events"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/events']}>
                <SchoolEventsCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/events"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/events']}>
                <SchoolEventsCalendar />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/surveys"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/surveys']}>
                <SchoolSurveys />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/surveys"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/surveys']}>
                <SchoolSurveys />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/hostel"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/hostel']}>
                <HostelManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/clinic"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/clinic']}>
                <SchoolClinic />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/clinic"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/clinic']}>
                <SchoolClinic />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/maintenance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/maintenance']}>
                <CampusMaintenance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/maintenance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/maintenance']}>
                <CampusMaintenance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/workflows"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/workflows']}>
                <ApprovalWorkflows />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/workflows"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/workflows']}>
                <ApprovalWorkflows />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/alumni"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/alumni']}>
                <AlumniDirectory />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/alumni"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/alumni']}>
                <AlumniDirectory />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/batches"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/batches']}>
                <ManageBatches />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/batches/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/batches/add']}>
                <AddBatch />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/batches/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/batches/:id']}>
                <BatchDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/batches/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/batches/:id/edit']}>
                <EditBatch />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/financial-ledger"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/financial-ledger']}>
                <FinancialTransactions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/payments']}>
                <ManagePayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/payments/:id/edit']}>
                <EditPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/payments/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/payments/add']}>
                <AddPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/certificates/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/certificates/generate']}>
                <GenerateCertificate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/id-cards"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/id-cards']}>
                <IdCardManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/id-cards/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/id-cards/generate']}>
                <GenerateIdCard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/id-cards/templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/id-cards/templates/new']}>
                <IdCardTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/id-cards/templates/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/id-cards/templates/:id/edit']}>
                <IdCardTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/franchise-certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/franchise-certificates']}>
                <Navigate to="/admin/transfer-certificates" replace />
              </ProtectedRoute>
            }
          />
          <Route path="/admin/franchise-certificates/*" element={<ProtectedRoute allowedRoles={routeRoles['/admin/franchise-certificates/*']}><Navigate to="/admin/transfer-certificates" replace /></ProtectedRoute>} />
          <Route path="/admin/student-certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-certificates']}>
                <StudentCertificateManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/student-certificates/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-certificates/generate']}>
                <GenerateStudentCertificate />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/student-certificates/templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-certificates/templates/new']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/student-certificates/templates/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-certificates/templates/:id/edit']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/student-certificates/templates/edit/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/student-certificates/templates/edit/:id']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />
          {/* Marksheet Routes */}
          <Route
            path="/admin/marksheet-templates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/marksheet-templates']}>
                <MarksheetManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/marksheet-templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/marksheet-templates/new']}>
                <MarksheetTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/marksheet-templates/edit/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/marksheet-templates/edit/:id']}>
                <MarksheetTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/generate-marksheet"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/generate-marksheet']}>
                <GenerateMarksheet />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/company-profile"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/company-profile']}>
                <CompanyProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/template-assets"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/template-assets']}>
                <CompanyProfile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/online-classes"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/online-classes']}>
                <ManageOnlineClasses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/online-classes/:classId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/online-classes/:classId']}>
                <OnlineClassDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/online-classes/:classId/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/online-classes/:classId/edit']}>
                <EditOnlineClass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/online-classes/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/online-classes/add']}>
                <AddOnlineClass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/attendance']}>
                <ManageAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/enquiries"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/enquiries']}>
                <ManageEnquiries />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/admissions"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/admissions']}>
                <ManageAdmissions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/gallery"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/gallery']}>
                <ManageGallery />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/website-settings"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/website-settings']}>
                <WebsiteSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/app-management"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/app-management']}>
                <AppManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/notifications']}>
                <ManageNotifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/profile"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/admin/profile']}>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* School Admin Routes */}
          <Route
            path="/school/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/dashboard']}>
                <CampusDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/ai-insights"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/ai-insights']}>
                <AiInsightsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/ai-center"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/ai-center']}>
                <AiInsightsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/admissions"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/admissions']}>
                <ManageAdmissions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/manage-notifications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/manage-notifications']}>
                <ManageNotifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/notifications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/notifications']}>
                <Notifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/students"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/students']}>
                <CampusStudents />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/students/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/students/add']}>
                <CampusAddStudent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/students/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/students/:id']}>
                <StudentDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/students/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/students/:id/edit']}>
                <CampusEditStudent />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/marksheet-templates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/marksheet-templates']}>
                <MarksheetManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/marksheet-templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/marksheet-templates/new']}>
                <MarksheetTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/marksheet-templates/edit/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/marksheet-templates/edit/:id']}>
                <MarksheetTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/generate-marksheet"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/generate-marksheet']}>
                <GenerateMarksheet />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/attendance']}>
                <CampusAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff-attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff-attendance']}>
                <CampusStaffAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/financial-ledger"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/financial-ledger']}>
                <FinancialTransactions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/payments"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/payments']}>
                <CampusPayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/fees"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/fees']}>
                <CampusPayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/payments/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/payments/add']}>
                <CampusAddPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/payments/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/payments/:id/edit']}>
                <CampusEditPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/fees/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/fees/:id/edit']}>
                <CampusEditPayment />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/certificates']}>
                <Navigate to="/school/transfer-certificates" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/certificates/*"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/certificates/*']}>
                <Navigate to="/school/transfer-certificates" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/id-cards"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/id-cards']}>
                <IdCardManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/id-cards/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/id-cards/generate']}>
                <GenerateIdCard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/id-cards/templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/id-cards/templates/new']}>
                <IdCardTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/id-cards/templates/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/id-cards/templates/:id/edit']}>
                <IdCardTemplateForm />
              </ProtectedRoute>
            }
          />

          {/* School Admin Report Routes */}
          <Route
            path="/school/reports"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/reports']}>
                <ReportsLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<CampusReports />} />
            <Route path="student-performance/:studentId?" element={<StudentPerformanceReport />} />
            <Route path="student-attendance" element={<StudentAttendanceReport />} />
            <Route path="student-enrollment" element={<StudentEnrollmentReport />} />
            <Route path="student-certificates" element={<StudentCertificateReport />} />
            <Route path="revenue" element={<RevenueReport />} />
            <Route path="payments" element={<PaymentReport />} />
            <Route path="outstanding-payments" element={<OutstandingPaymentsReport />} />
            <Route path="course-revenue" element={<CourseRevenueReport />} />
            <Route path="course-popularity" element={<CoursePopularityReport />} />
            <Route path="course-completion" element={<CourseCompletionReport />} />
            <Route path="staff-attendance" element={<StaffAttendanceReport />} />
            <Route path="staff-performance" element={<StaffPerformanceReport />} />
            <Route path="payroll" element={<PayrollReport />} />
            <Route path="campus-performance" element={<CampusPerformanceReport />} />
            <Route path="campus-compliance" element={<CampusComplianceReport />} />
          </Route>
          <Route
            path="/school/transfer-certificates/templates/*"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/transfer-certificates/templates/*']}>
                <Navigate to="/school/transfer-certificates" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/student-certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-certificates']}>
                <StudentCertificateManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/student-certificates/templates/new"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-certificates/templates/new']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/student-certificates/templates/:id/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-certificates/templates/:id/edit']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/student-certificates/templates/edit/:id"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-certificates/templates/edit/:id']}>
                <StudentCertificateTemplateForm />
              </ProtectedRoute>
            }
          />

          <Route
            path="/school/student-certificates/generate"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/student-certificates/generate']}>
                <GenerateStudentCertificate />
              </ProtectedRoute>
            }
          />

          <Route
            path="/school/online-classes"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/online-classes']}>
                <CampusManageOnlineClasses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/online-classes/:classId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/online-classes/:classId']}>
                <OnlineClassDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/online-classes/:classId/edit"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/online-classes/:classId/edit']}>
                <EditOnlineClass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/online-classes/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/online-classes/add']}>
                <CampusAddOnlineClass />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/courses/:courseId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/courses/:courseId']}>
                <CourseDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/courses"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/courses']}>
                <ManageCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/seat-requests"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/seat-requests']}>
                <Navigate to="/school/students" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff']}>
                <ManageStaff />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/staff/add"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/staff/add']}>
                <AddStaff />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/profile"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/profile']}>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/settings"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/settings']}>
                <CampusSettings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/subscription"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/subscription']}>
                <Navigate to="/school/dashboard" replace />
              </ProtectedRoute>
            }
          />
          <Route
            path="/school/testimonials"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/school/testimonials']}>
                <CampusTestimonials />
              </ProtectedRoute>
            }
          />

          {/* Student Routes */}
          <Route
            path="/student/dashboard"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/dashboard']}>
                <StudentDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/notifications"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/notifications']}>
                <Notifications />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/progress"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/progress']}>
                <StudentProgress />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/courses"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/courses']}>
                <StudentCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/courses/:courseId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/courses/:courseId']}>
                <StudentCourseDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/learn/course/:courseId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/learn/course/:courseId']}>
                <CourseLearning />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/chapters"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/chapters']}>
                <ViewChapters />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/topic/:topicId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/topic/:topicId']}>
                <ViewTopic />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/test"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/test']}>
                <SelectTest />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/take-test"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/take-test']}>
                <TakeTest />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/exams"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/exams']}>
                <StudentExams />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/exam/:examId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/exam/:examId']}>
                <TakeExam />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/results"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/results']}>
                <TestResults />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/result/:resultId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/result/:resultId']}>
                <ViewResult />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/certificates"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/certificates']}>
                <MyCertificates />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/id-card"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/id-card']}>
                <MyIdCard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/marksheets"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/marksheets']}>
                <MyMarksheets />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/online-classes/:classId"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/online-classes/:classId']}>
                <OnlineClassDetails />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/online-classes"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/online-classes']}>
                <OnlineClasses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/payments"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/payments']}>
                <MyPayments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/attendance"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/attendance']}>
                <MyAttendance />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/profile"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/profile']}>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/testimonials"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/testimonials']}>
                <StudentReviews />
              </ProtectedRoute>
            }
          />
          <Route
            path="/student/reviews"
            element={
              <ProtectedRoute allowedRoles={routeRoles['/student/reviews']}>
                <StudentReviews />
              </ProtectedRoute>
            }
          />
          {/* Seamless redirect for any legacy bookmarks */}
          <Route path="/teacher/notifications" element={<ProtectedRoute allowedRoles={routeRoles['/teacher/notifications']}><Notifications /></ProtectedRoute>} />
          <Route path="/franchise_admin/*" element={<LegacySchoolPathRedirect />} />
        </Routes>
      </Router>
  );
}

export default App;
