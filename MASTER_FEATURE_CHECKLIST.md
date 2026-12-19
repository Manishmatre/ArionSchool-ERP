# Release feature register

The identifiers follow the product directive. The first part of each evidence ID maps to the source and dependency below. A source is a place to inspect, not evidence of acceptance. PARTIAL is a conservative planning status for a module with existing code and unresolved scope. MISSING means no dedicated workflow identified in this scan. BLOCKED refers to live external verification. ? means the particular layer still needs review, NR means no result attributed to this feature in this release. No test result is inherited from a module name. See [issues](KNOWN_ISSUES.md), [priorities](IMPLEMENTATION_ROADMAP.md) and [verification](TESTING_STRATEGY.md).

- **A SaaS platform administration** starts at [platformAdmin](backend/controllers/platformAdminController.js) and depends on [SchoolCampus](backend/models/SchoolCampus.js).
- **B Multi-tenancy and tenant isolation** starts at [tenantAccess](backend/utils/tenantAccess.js) and depends on [User](backend/models/User.js).
- **C Subscription and billing business logic** starts at [subscription](backend/controllers/subscriptionController.js) and depends on [SchoolSubscription](backend/models/SchoolSubscription.js).
- **1 School Setup and Configuration** starts at [academicMaster](backend/controllers/academicMasterController.js) and depends on [AcademicSession](backend/models/AcademicSession.js).
- **2 Admissions and Enquiry CRM** starts at [admission](backend/controllers/admissionController.js) and depends on [Admission](backend/models/Admission.js).
- **3 Student Information System** starts at [student](backend/controllers/studentController.js) and depends on [Student](backend/models/Student.js).
- **4 Academic Management** starts at [academicMaster](backend/controllers/academicMasterController.js) and depends on [SchoolClass](backend/models/SchoolClass.js).
- **5 Attendance Management** starts at [attendance](backend/controllers/attendanceController.js) and depends on [Attendance](backend/models/Attendance.js).
- **6 Examination and Assessment System** starts at [schoolExam](backend/controllers/schoolExamController.js) and depends on [StudentMark](backend/models/StudentMark.js).
- **7 Timetable Management** starts at [timetable](backend/controllers/timetableController.js) and depends on [TimetableEntry](backend/models/TimetableEntry.js).
- **8 Homework and LMS** starts at [homework](backend/controllers/homeworkController.js) and depends on [Homework](backend/models/Homework.js).
- **9 Fees and Financial Collection** starts at [schoolFee](backend/controllers/schoolFeeController.js) and depends on [SchoolFeeReceipt](backend/models/SchoolFeeReceipt.js).
- **10 Accounting and Finance** starts at [accounting](backend/controllers/accountingController.js) and depends on [AccountVoucher](backend/models/AccountVoucher.js).
- **11 HR and Payroll** starts at [staffSalary](backend/controllers/staffSalaryController.js) and depends on [StaffSalary](backend/models/StaffSalary.js).
- **12 Communication and Notifications** starts at [communication](backend/controllers/communicationController.js) and depends on [Notification](backend/models/Notification.js).
- **13 Parent Portal and Mobile Experience** starts at [student](backend/controllers/studentController.js) and depends on [User](backend/models/User.js).
- **14 Teacher Portal** starts at [attendance](backend/controllers/attendanceController.js) and depends on [Staff](backend/models/Staff.js).
- **15 Student Portal** starts at [student](backend/controllers/studentController.js) and depends on [Student](backend/models/Student.js).
- **16 Transport and Fleet** starts at [transport](backend/controllers/transportController.js) and depends on [Vehicle](backend/models/Vehicle.js).
- **17 Library** starts at [library](backend/controllers/libraryController.js) and depends on [BookIssue](backend/models/BookIssue.js).
- **18 Inventory and Assets** starts at [inventory](backend/controllers/inventoryController.js) and depends on [InventoryItem](backend/models/InventoryItem.js).
- **19 Facilities and Campus Operations** starts at [maintenance](backend/controllers/maintenanceController.js) and depends on [MaintenanceTicket](backend/models/MaintenanceTicket.js).
- **20 Hostel Management** starts at [hostel](backend/controllers/hostelController.js) and depends on [HostelRoom](backend/models/HostelRoom.js).
- **21 Cafeteria Management** starts at [inventory](backend/controllers/inventoryController.js) and depends on [InventoryItem](backend/models/InventoryItem.js).
- **22 Health and Wellness** starts at [clinic](backend/controllers/clinicController.js) and depends on [ClinicVisit](backend/models/ClinicVisit.js).
- **23 Discipline and Safeguarding** starts at [discipline](backend/controllers/disciplineController.js) and depends on [DisciplineRecord](backend/models/DisciplineRecord.js).
- **24 Events and Calendar** starts at [schoolEvent](backend/controllers/schoolEventController.js) and depends on [SchoolEvent](backend/models/SchoolEvent.js).
- **25 Certificates and Documents** starts at [schoolCertificate](backend/controllers/schoolCertificateController.js) and depends on [SchoolCertificate](backend/models/SchoolCertificate.js).
- **26 ID Cards and Access** starts at [idCard](backend/controllers/idCardController.js) and depends on [IdCard](backend/models/IdCard.js).
- **27 Visitor and Security Management** starts at [visitorPass](backend/controllers/visitorPassController.js) and depends on [VisitorPass](backend/models/VisitorPass.js).
- **28 School Website and CMS** starts at [website](backend/controllers/websiteController.js) and depends on [WebsiteSettings](backend/models/WebsiteSettings.js).
- **29 Alumni Management** starts at [student](backend/controllers/studentController.js) and depends on [StudentEnrollment](backend/models/StudentEnrollment.js).
- **30 Forms and Surveys** starts at [schoolSurvey](backend/controllers/schoolSurveyController.js) and depends on [SchoolSurvey](backend/models/SchoolSurvey.js).
- **31 AI School Assistant** starts at [ai](backend/controllers/aiController.js) and depends on [AiConversation](backend/models/AiConversation.js).
- **32 Analytics and Business Intelligence** starts at [reports](backend/controllers/reportsController.js) and depends on [Transaction](backend/models/Transaction.js).
- **33 Workflow and Approval Engine** starts at [workflow](backend/controllers/workflowController.js) and depends on [LeaveApplication](backend/models/LeaveApplication.js).
- **34 Automation Engine** starts at [automation](backend/controllers/automationController.js) and depends on [Notification](backend/models/Notification.js).
- **35 Integration and API Platform** starts at [razorpay](backend/controllers/razorpayController.js) and depends on [Payment](backend/models/Payment.js).

The B.2–B.4 and B.7 results cover only the requests, accounts and socket events listed in [the foundation verification log](TESTING_STRATEGY.md#foundation-20149). Other tenant paths remain open.

School and trial entries refer to [the onboarding verification log](TESTING_STRATEGY.md#school-onboarding-20150). Permanent deletion, domain ownership and payment acceptance are still open.

Calendar, class and section evidence comes from [academicYearHttp](backend/tests/academicYearHttp.test.js) and [sessionBrowser](backend/tests/sessionBrowser.test.js). These checks leave promotion, concurrent admissions, streams and teacher allocation open.

## Feature checks

| Module | Feature | Priority | Audit status | Frontend | Backend | Database | Business logic | Permissions | Integration | Unit tests | Integration tests | E2E tests | Security tests | Final status | Evidence |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Foundation | Encrypted MongoDB backup and restore | P0 | PARTIAL | Operator CLI | Recovery worker | Application DB | Snapshot and clean restore | Separate operator credentials | Restored API | NR | Pass | Local login and fees | Damaged archive, key and destination checks passed | PARTIAL | [Recovery](DATABASE_RECOVERY.md) |
| Foundation | Sign-in, logout and revocation | P0 | PARTIAL | Web and mobile | Auth routes | User.tokenVersion | Atomic revocation | Enabled accounts | Profile and live connections | NR | Pass | Web owner | Pass for tested cases | PARTIAL | authSessionHttp, sessionBrowser |
| Foundation | Password change and recovery | P0 | PARTIAL | Web and mobile | Auth and users | User | Atomic consumption | Current password or valid token | Sessions | NR | Pass | Web password change | Concurrent writes pass | PARTIAL | SMTP and native device pending |
| A SaaS platform administration | Global SaaS dashboard | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.1 |
| A SaaS platform administration | School/tenant registration | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.2 |
| A SaaS platform administration | School onboarding and verification | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.3 |
| A SaaS platform administration | Tenant activation, suspension and reactivation | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.4 |
| A SaaS platform administration | Tenant configuration and settings | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.5 |
| A SaaS platform administration | Subscription plans | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.6 |
| A SaaS platform administration | Trial management | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | A.7 |
| A SaaS platform administration | Subscription renewals | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.8 |
| A SaaS platform administration | Billing and invoices | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.9 |
| A SaaS platform administration | Payment status | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.10 |
| A SaaS platform administration | Grace periods | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | A.11 |
| A SaaS platform administration | Subscription expiration | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | A.12 |
| A SaaS platform administration | Upgrade and downgrade workflows | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.13 |
| A SaaS platform administration | Plan-wise feature restrictions | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.14 |
| A SaaS platform administration | Usage limits and usage tracking | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.15 |
| A SaaS platform administration | Student, staff, storage and campus limits | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.16 |
| A SaaS platform administration | Custom domain management | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.17 |
| A SaaS platform administration | White-label configuration | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.18 |
| A SaaS platform administration | Tenant-specific branding | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.19 |
| A SaaS platform administration | Platform-wide announcements | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.20 |
| A SaaS platform administration | Support ticket management | P1 | MISSING | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | MISSING | A.21 |
| A SaaS platform administration | Tenant activity monitoring | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.22 |
| A SaaS platform administration | Platform revenue and subscription analytics | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.23 |
| A SaaS platform administration | Failed payment monitoring | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.24 |
| A SaaS platform administration | Tenant export and deletion workflows | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolCampus | PARTIAL | Super admin | PARTIAL | NR | Selected paths pass | Console workflow | Selected paths pass | PARTIAL | A.25 |
| A SaaS platform administration | Platform audit logs | P1 | PARTIAL | ? | ? | SchoolCampus? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | A.26 |
| B Multi-tenancy and tenant isolation | Unique tenant identification | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.1 |
| B Multi-tenancy and tenant isolation | School-specific database access boundaries | P0 | PARTIAL | PARTIAL | PARTIAL | User | PARTIAL | PARTIAL | PARTIAL | NR | Selected paths pass | Owner dashboard | Selected paths pass | PARTIAL | B.2 |
| B Multi-tenancy and tenant isolation | Tenant-aware APIs and services | P0 | PARTIAL | PARTIAL | PARTIAL | User | PARTIAL | PARTIAL | PARTIAL | NR | Selected paths pass | Owner dashboard | Selected paths pass | PARTIAL | B.3 |
| B Multi-tenancy and tenant isolation | Tenant-scoped database queries | P0 | PARTIAL | PARTIAL | PARTIAL | User | PARTIAL | PARTIAL | PARTIAL | NR | Selected paths pass | Owner dashboard | Selected paths pass | PARTIAL | B.4 |
| B Multi-tenancy and tenant isolation | Tenant-specific files and storage paths | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.5 |
| B Multi-tenancy and tenant isolation | Tenant-aware background jobs | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.6 |
| B Multi-tenancy and tenant isolation | Tenant-aware notifications | P0 | PARTIAL | PARTIAL | PARTIAL | User | PARTIAL | PARTIAL | PARTIAL | NR | Selected paths pass | Owner dashboard | Selected paths pass | PARTIAL | B.7 |
| B Multi-tenancy and tenant isolation | Tenant-specific configuration | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.8 |
| B Multi-tenancy and tenant isolation | Tenant-level access control | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.9 |
| B Multi-tenancy and tenant isolation | Protection against cross-tenant data leakage | P0 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | B.10 |
| C Subscription and billing business logic | Trial starts and expiration | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | C.1 |
| C Subscription and billing business logic | Trial conversion | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.2 |
| C Subscription and billing business logic | Paid subscription activation | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.3 |
| C Subscription and billing business logic | Renewal | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.4 |
| C Subscription and billing business logic | Failed payment | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.5 |
| C Subscription and billing business logic | Retry and dunning | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.6 |
| C Subscription and billing business logic | Grace period | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | C.7 |
| C Subscription and billing business logic | Expiration | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | C.8 |
| C Subscription and billing business logic | Suspension | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | C.9 |
| C Subscription and billing business logic | Reactivation | P1 | PARTIAL | PARTIAL | PARTIAL | SchoolSubscription | PARTIAL | Super admin | PARTIAL | Dates pass | Selected paths pass | Trial setup | Selected paths pass | PARTIAL | C.10 |
| C Subscription and billing business logic | Upgrade | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.11 |
| C Subscription and billing business logic | Downgrade | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.12 |
| C Subscription and billing business logic | Proration where applicable | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.13 |
| C Subscription and billing business logic | Refund and cancellation | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.14 |
| C Subscription and billing business logic | Invoice generation | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.15 |
| C Subscription and billing business logic | Tax and billing details | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.16 |
| C Subscription and billing business logic | Payment reconciliation | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.17 |
| C Subscription and billing business logic | Plan entitlement enforcement | P1 | PARTIAL | ? | ? | SchoolSubscription? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | C.18 |
| 1 School Setup and Configuration | School profile and branding | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.1 |
| 1 School Setup and Configuration | Multiple campuses and branches | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.2 |
| 1 School Setup and Configuration | Academic sessions | P0 | PARTIAL | Setup form | Sessions CRUD | AcademicSession, SchoolCampus | Current year lock | School administrators | Campus pointer | Year boundaries | Pass | School owner CRUD | Scope and concurrency pass | PARTIAL | 1.3 · academicYearHttp, sessionBrowser |
| 1 School Setup and Configuration | Terms and semesters | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.4 |
| 1 School Setup and Configuration | Classes, sections and streams | P0 | PARTIAL | Academic Setup | Academics API | SchoolClass, Section | Class and section checks | School admin | PARTIAL | NR | Pass | Owner CRUD | Tenant denials pass | PARTIAL | 1.5 |
| 1 School Setup and Configuration | Subjects and optional subjects | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.6 |
| 1 School Setup and Configuration | School timings | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.7 |
| 1 School Setup and Configuration | Periods and breaks | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.8 |
| 1 School Setup and Configuration | Holidays and working days | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.9 |
| 1 School Setup and Configuration | Grading and promotion policies | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.10 |
| 1 School Setup and Configuration | Custom fields | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.11 |
| 1 School Setup and Configuration | Document templates | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.12 |
| 1 School Setup and Configuration | School-specific settings | P0 | PARTIAL | ? | ? | AcademicSession? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 1.13 |
| 2 Admissions and Enquiry CRM | Online admission enquiries | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.1 |
| 2 Admissions and Enquiry CRM | Lead management | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.2 |
| 2 Admissions and Enquiry CRM | Follow-up scheduling | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.3 |
| 2 Admissions and Enquiry CRM | Counsellor assignment | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.4 |
| 2 Admissions and Enquiry CRM | Application forms | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.5 |
| 2 Admissions and Enquiry CRM | Document submission | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.6 |
| 2 Admissions and Enquiry CRM | Application verification | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.7 |
| 2 Admissions and Enquiry CRM | Entrance tests and interviews | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.8 |
| 2 Admissions and Enquiry CRM | Approval and rejection | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.9 |
| 2 Admissions and Enquiry CRM | Waiting lists | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.10 |
| 2 Admissions and Enquiry CRM | Admission fee collection | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.11 |
| 2 Admissions and Enquiry CRM | Admission confirmation | P0 | PARTIAL | Manage Admissions | Admission conversion | Admission, Student | Transactional conversion | Admission staff | Student + fees | NR | Pass | Owner pass | Foreign and family denied | PARTIAL | 2.12 |
| 2 Admissions and Enquiry CRM | Student record creation | P0 | PARTIAL | Both admission forms | School enrollment | Student, User | Atomic create | School staff | School + roster | NR | Pass | Owner pass | Duplicate rollback | PARTIAL | 2.13 |
| 2 Admissions and Enquiry CRM | Admission cancellation | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.14 |
| 2 Admissions and Enquiry CRM | Duplicate enquiry detection | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.15 |
| 2 Admissions and Enquiry CRM | Admission funnel and conversion reports | P0 | PARTIAL | ? | ? | Admission? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 2.16 |
| 3 Student Information System | Complete student profiles | P0 | PARTIAL | Edit Student | Profile PUT | Student, User | Atomic profile edit | School staff | Login and placement | NR | Pass | Owner edit | Foreign edit denied | PARTIAL | 3.1 |
| 3 Student Information System | Admission numbers and unique identifiers | P0 | PARTIAL | Add Student | School enrollment | SchoolCampus | Per-school sequence | School staff | Both create paths | NR | Pass | Owner pass | NR | PARTIAL | 3.2 |
| 3 Student Information System | Parent and guardian information | P0 | PARTIAL | Manage Admissions | Admission conversion | User, Student | Optional new guardian | School staff | Parent fee access | NR | Pass | NR | Duplicate rollback | PARTIAL | 3.3 |
| 3 Student Information System | Emergency contacts | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.4 |
| 3 Student Information System | Medical and allergy information with restricted access | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.5 |
| 3 Student Information System | Previous school records | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.6 |
| 3 Student Information System | Student documents | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.7 |
| 3 Student Information System | Class and section allocation | P0 | PARTIAL | Admission and Edit | School enrollment | StudentEnrollment | Campus placement lock | School staff | Classes + roster | NR | Create and move races | Owner pass | Foreign section denied | PARTIAL | 3.8 |
| 3 Student Information System | Academic history | P0 | PARTIAL | Edit Student | School enrollment | StudentEnrollment | Placement and timeline | School staff | Academic year | NR | Pass | Owner pass | NR | PARTIAL | 3.9 |
| 3 Student Information System | Attendance history | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.10 |
| 3 Student Information System | Fee history | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.11 |
| 3 Student Information System | Transfer and withdrawal | P0 | PARTIAL | Enrollment status | PUT and soft DELETE | Student, User, StudentEnrollment | Withdrawal and return | Administrators | Session revocation | NR | Pass | Owner withdrawal | Old token denied | PARTIAL | 3.12 |
| 3 Student Information System | Promotion and detention | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.13 |
| 3 Student Information System | Alumni records | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.14 |
| 3 Student Information System | Bulk import and export | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.15 |
| 3 Student Information System | Duplicate detection | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.16 |
| 3 Student Information System | Student status lifecycle | P0 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 3.17 |
| 4 Academic Management | Academic year management | P0 | PARTIAL | Academic Setup | Academics API | AcademicSession | Current year transaction | School admin | PARTIAL | NR | Pass | Owner CRUD | Tenant denials pass | PARTIAL | 4.1 |
| 4 Academic Management | Classes and sections | P0 | PARTIAL | Academic Setup | Academics API | SchoolClass, Section | Class and section checks | School admin | PARTIAL | NR | Pass | Owner CRUD | Tenant denials pass | PARTIAL | 4.2 |
| 4 Academic Management | Subject allocation | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.3 |
| 4 Academic Management | Teacher allocation | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.4 |
| 4 Academic Management | Curriculum | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.5 |
| 4 Academic Management | Syllabus and chapters | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.6 |
| 4 Academic Management | Lesson plans | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.7 |
| 4 Academic Management | Learning objectives | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.8 |
| 4 Academic Management | Academic progress | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.9 |
| 4 Academic Management | Promotion and detention | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.10 |
| 4 Academic Management | Class capacity | P0 | PARTIAL | Academic Setup | Academics API | SchoolClass, Section | Class and section checks | School admin | PARTIAL | NR | Pass | Section edit | Tenant denials pass | PARTIAL | 4.11 |
| 4 Academic Management | Student transfers | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.12 |
| 4 Academic Management | Academic performance tracking | P0 | PARTIAL | ? | ? | SchoolClass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 4.13 |
| 5 Attendance Management | Daily attendance | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.1 |
| 5 Attendance Management | Period-wise attendance | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.2 |
| 5 Attendance Management | Present, absent, late and half-day | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.3 |
| 5 Attendance Management | Leave requests | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.4 |
| 5 Attendance Management | Attendance correction requests | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.5 |
| 5 Attendance Management | Approval workflows | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.6 |
| 5 Attendance Management | Attendance locking | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.7 |
| 5 Attendance Management | Attendance history | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.8 |
| 5 Attendance Management | Monthly reports | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.9 |
| 5 Attendance Management | Attendance percentage | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.10 |
| 5 Attendance Management | Low-attendance alerts | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.11 |
| 5 Attendance Management | Parent notifications | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.12 |
| 5 Attendance Management | QR, RFID and biometric integration readiness | P0 | PARTIAL | ? | ? | Attendance? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 5.13 |
| 6 Examination and Assessment System | Exam categories | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.1 |
| 6 Examination and Assessment System | Exam schedules | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.2 |
| 6 Examination and Assessment System | Subject-wise marks | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.3 |
| 6 Examination and Assessment System | Theory and practical marks | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.4 |
| 6 Examination and Assessment System | Internal assessments | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.5 |
| 6 Examination and Assessment System | Assessment weights | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.6 |
| 6 Examination and Assessment System | Grade systems | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.7 |
| 6 Examination and Assessment System | GPA and percentage | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.8 |
| 6 Examination and Assessment System | Pass/fail criteria | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.9 |
| 6 Examination and Assessment System | Grace marks | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.10 |
| 6 Examination and Assessment System | Re-examinations | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.11 |
| 6 Examination and Assessment System | Result approval | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.12 |
| 6 Examination and Assessment System | Result publishing | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.13 |
| 6 Examination and Assessment System | Report cards | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.14 |
| 6 Examination and Assessment System | Class rankings where configured | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.15 |
| 6 Examination and Assessment System | Student performance analytics | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.16 |
| 6 Examination and Assessment System | Question bank | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.17 |
| 6 Examination and Assessment System | Online tests and quizzes | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.18 |
| 6 Examination and Assessment System | Automatic evaluation for supported question types | P0 | PARTIAL | ? | ? | StudentMark? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 6.19 |
| 7 Timetable Management | Class timetable | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.1 |
| 7 Timetable Management | Teacher timetable | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.2 |
| 7 Timetable Management | Room and lab allocation | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.3 |
| 7 Timetable Management | Period configuration | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.4 |
| 7 Timetable Management | Teacher availability | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.5 |
| 7 Timetable Management | Conflict detection | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.6 |
| 7 Timetable Management | Double-booking prevention | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.7 |
| 7 Timetable Management | Manual timetable creation | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.8 |
| 7 Timetable Management | Automated timetable generation where feasible | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.9 |
| 7 Timetable Management | Teacher substitutions | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.10 |
| 7 Timetable Management | Timetable publishing | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.11 |
| 7 Timetable Management | Timetable history | P1 | PARTIAL | ? | ? | TimetableEntry? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 7.12 |
| 8 Homework and LMS | Homework and assignments | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.1 |
| 8 Homework and LMS | Projects | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.2 |
| 8 Homework and LMS | Learning materials | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.3 |
| 8 Homework and LMS | File attachments | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.4 |
| 8 Homework and LMS | Student submissions | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.5 |
| 8 Homework and LMS | Late submissions | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.6 |
| 8 Homework and LMS | Teacher feedback | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.7 |
| 8 Homework and LMS | Marks and grading | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.8 |
| 8 Homework and LMS | Courses and lessons | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.9 |
| 8 Homework and LMS | Videos and resources | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.10 |
| 8 Homework and LMS | Online quizzes | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.11 |
| 8 Homework and LMS | Student learning progress | P1 | PARTIAL | ? | ? | Homework? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 8.12 |
| 9 Fees and Financial Collection | Fee structures | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.1 |
| 9 Fees and Financial Collection | Admission fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.2 |
| 9 Fees and Financial Collection | Tuition fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.3 |
| 9 Fees and Financial Collection | Transport fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.4 |
| 9 Fees and Financial Collection | Hostel fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.5 |
| 9 Fees and Financial Collection | Activity and examination fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.6 |
| 9 Fees and Financial Collection | Installments | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.7 |
| 9 Fees and Financial Collection | Monthly, quarterly and annual schedules | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.8 |
| 9 Fees and Financial Collection | Discounts and scholarships | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.9 |
| 9 Fees and Financial Collection | Sibling concessions | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.10 |
| 9 Fees and Financial Collection | Late fees | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.11 |
| 9 Fees and Financial Collection | Waivers | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.12 |
| 9 Fees and Financial Collection | Partial payments | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.13 |
| 9 Fees and Financial Collection | Advance payments | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.14 |
| 9 Fees and Financial Collection | Payment allocation | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.15 |
| 9 Fees and Financial Collection | Receipts | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.16 |
| 9 Fees and Financial Collection | Refunds | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.17 |
| 9 Fees and Financial Collection | Reversals | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.18 |
| 9 Fees and Financial Collection | Outstanding dues | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.19 |
| 9 Fees and Financial Collection | Defaulter reports | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.20 |
| 9 Fees and Financial Collection | Online payment gateways | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.21 |
| 9 Fees and Financial Collection | Payment reconciliation | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.22 |
| 9 Fees and Financial Collection | Duplicate payment prevention | P0 | PARTIAL | ? | ? | SchoolFeeReceipt? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 9.23 |
| 10 Accounting and Finance | Chart of accounts | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.1 |
| 10 Accounting and Finance | Income and expenses | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.2 |
| 10 Accounting and Finance | Cash and bank accounts | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.3 |
| 10 Accounting and Finance | Vouchers | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.4 |
| 10 Accounting and Finance | Journal entries | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.5 |
| 10 Accounting and Finance | General ledger | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.6 |
| 10 Accounting and Finance | Vendor management | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.7 |
| 10 Accounting and Finance | Purchases | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.8 |
| 10 Accounting and Finance | Budgeting | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.9 |
| 10 Accounting and Finance | Bank reconciliation | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.10 |
| 10 Accounting and Finance | Financial reports | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.11 |
| 10 Accounting and Finance | Cash flow | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.12 |
| 10 Accounting and Finance | Audit history | P2 | PARTIAL | ? | ? | AccountVoucher? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 10.13 |
| 11 HR and Payroll | Staff profiles | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.1 |
| 11 HR and Payroll | Departments | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.2 |
| 11 HR and Payroll | Designations | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.3 |
| 11 HR and Payroll | Recruitment | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.4 |
| 11 HR and Payroll | Onboarding | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.5 |
| 11 HR and Payroll | Employee documents | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.6 |
| 11 HR and Payroll | Contracts | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.7 |
| 11 HR and Payroll | Staff attendance | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.8 |
| 11 HR and Payroll | Leave management | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.9 |
| 11 HR and Payroll | Salary structures | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.10 |
| 11 HR and Payroll | Allowances and deductions | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.11 |
| 11 HR and Payroll | Overtime and bonuses | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.12 |
| 11 HR and Payroll | Advances | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.13 |
| 11 HR and Payroll | Payroll processing | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.14 |
| 11 HR and Payroll | Payslips | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.15 |
| 11 HR and Payroll | Payroll history | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.16 |
| 11 HR and Payroll | Staff performance | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.17 |
| 11 HR and Payroll | Training records | P2 | PARTIAL | ? | ? | StaffSalary? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 11.18 |
| 12 Communication and Notifications | Notices and circulars | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.1 |
| 12 Communication and Notifications | Parent-teacher communication | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.2 |
| 12 Communication and Notifications | Staff announcements | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.3 |
| 12 Communication and Notifications | Email | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.4 |
| 12 Communication and Notifications | SMS | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.5 |
| 12 Communication and Notifications | WhatsApp integration | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.6 |
| 12 Communication and Notifications | Push notifications | P1 | BLOCKED | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 12.7 |
| 12 Communication and Notifications | Notification templates | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.8 |
| 12 Communication and Notifications | Scheduled notifications | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.9 |
| 12 Communication and Notifications | Delivery status | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.10 |
| 12 Communication and Notifications | Retry mechanism | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.11 |
| 12 Communication and Notifications | Communication history | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.12 |
| 12 Communication and Notifications | Read receipts | P1 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 12.13 |
| 13 Parent Portal and Mobile Experience | View multiple children | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.1 |
| 13 Parent Portal and Mobile Experience | View profiles | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.2 |
| 13 Parent Portal and Mobile Experience | Check attendance | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.3 |
| 13 Parent Portal and Mobile Experience | Receive absence alerts | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.4 |
| 13 Parent Portal and Mobile Experience | View and pay fees | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.5 |
| 13 Parent Portal and Mobile Experience | Download receipts | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.6 |
| 13 Parent Portal and Mobile Experience | View examination results | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.7 |
| 13 Parent Portal and Mobile Experience | Download report cards | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.8 |
| 13 Parent Portal and Mobile Experience | View homework | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.9 |
| 13 Parent Portal and Mobile Experience | View timetable | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.10 |
| 13 Parent Portal and Mobile Experience | Receive school notices | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.11 |
| 13 Parent Portal and Mobile Experience | Request leave | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.12 |
| 13 Parent Portal and Mobile Experience | View school calendar | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.13 |
| 13 Parent Portal and Mobile Experience | Communicate with teachers | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.14 |
| 13 Parent Portal and Mobile Experience | View transport information | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.15 |
| 13 Parent Portal and Mobile Experience | Access relevant documents | P1 | PARTIAL | ? | ? | User? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 13.16 |
| 14 Teacher Portal | Teacher dashboard | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.1 |
| 14 Teacher Portal | Assigned classes and subjects | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.2 |
| 14 Teacher Portal | Timetable | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.3 |
| 14 Teacher Portal | Attendance marking | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.4 |
| 14 Teacher Portal | Student profiles with authorized access | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.5 |
| 14 Teacher Portal | Marks entry | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.6 |
| 14 Teacher Portal | Examination management | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.7 |
| 14 Teacher Portal | Homework management | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.8 |
| 14 Teacher Portal | Lesson plans | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.9 |
| 14 Teacher Portal | Syllabus tracking | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.10 |
| 14 Teacher Portal | Student progress | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.11 |
| 14 Teacher Portal | Communication | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.12 |
| 14 Teacher Portal | Leave requests | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.13 |
| 14 Teacher Portal | Substitution schedules | P1 | PARTIAL | ? | ? | Staff? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 14.14 |
| 15 Student Portal | Student dashboard | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.1 |
| 15 Student Portal | Profile | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.2 |
| 15 Student Portal | Timetable | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.3 |
| 15 Student Portal | Attendance | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.4 |
| 15 Student Portal | Examination results | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.5 |
| 15 Student Portal | Homework | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.6 |
| 15 Student Portal | Assignments | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.7 |
| 15 Student Portal | Learning resources | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.8 |
| 15 Student Portal | Online tests | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.9 |
| 15 Student Portal | Notices | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.10 |
| 15 Student Portal | Calendar | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.11 |
| 15 Student Portal | Certificates | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.12 |
| 15 Student Portal | Fee information | P1 | PARTIAL | ? | ? | Student? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 15.13 |
| 16 Transport and Fleet | Vehicles | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.1 |
| 16 Transport and Fleet | Drivers and conductors | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.2 |
| 16 Transport and Fleet | Routes and stops | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.3 |
| 16 Transport and Fleet | Student allocation | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.4 |
| 16 Transport and Fleet | Vehicle capacity | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.5 |
| 16 Transport and Fleet | Transport fees | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.6 |
| 16 Transport and Fleet | Vehicle documents | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.7 |
| 16 Transport and Fleet | Insurance and permits | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.8 |
| 16 Transport and Fleet | Maintenance | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.9 |
| 16 Transport and Fleet | Fuel records | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.10 |
| 16 Transport and Fleet | GPS integration | P2 | BLOCKED | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 16.11 |
| 16 Transport and Fleet | Parent transport notifications | P2 | PARTIAL | ? | ? | Vehicle? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 16.12 |
| 17 Library | Books and catalogues | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.1 |
| 17 Library | ISBN and accession numbers | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.2 |
| 17 Library | Authors and publishers | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.3 |
| 17 Library | Categories | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.4 |
| 17 Library | Copies and availability | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.5 |
| 17 Library | Barcode and QR support | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.6 |
| 17 Library | Issue and return | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.7 |
| 17 Library | Renewals | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.8 |
| 17 Library | Reservations | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.9 |
| 17 Library | Overdue fines | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.10 |
| 17 Library | Lost and damaged books | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.11 |
| 17 Library | Member history | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.12 |
| 17 Library | Library reports | P2 | PARTIAL | ? | ? | BookIssue? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 17.13 |
| 18 Inventory and Assets | Items and categories | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.1 |
| 18 Inventory and Assets | Vendors | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.2 |
| 18 Inventory and Assets | Purchase requests | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.3 |
| 18 Inventory and Assets | Approvals | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.4 |
| 18 Inventory and Assets | Purchase orders | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.5 |
| 18 Inventory and Assets | Stock receiving | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.6 |
| 18 Inventory and Assets | Stock allocation | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.7 |
| 18 Inventory and Assets | Issue and return | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.8 |
| 18 Inventory and Assets | Asset registers | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.9 |
| 18 Inventory and Assets | Asset tagging | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.10 |
| 18 Inventory and Assets | Maintenance | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.11 |
| 18 Inventory and Assets | Depreciation | P2 | MISSING | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | MISSING | 18.12 |
| 18 Inventory and Assets | Transfers | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.13 |
| 18 Inventory and Assets | Disposal | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.14 |
| 18 Inventory and Assets | Low-stock alerts | P2 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 18.15 |
| 19 Facilities and Campus Operations | Buildings and rooms | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.1 |
| 19 Facilities and Campus Operations | Laboratories | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.2 |
| 19 Facilities and Campus Operations | Facilities | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.3 |
| 19 Facilities and Campus Operations | Maintenance requests | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.4 |
| 19 Facilities and Campus Operations | Complaints | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.5 |
| 19 Facilities and Campus Operations | Work orders | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.6 |
| 19 Facilities and Campus Operations | Staff/vendor assignment | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.7 |
| 19 Facilities and Campus Operations | Priorities | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.8 |
| 19 Facilities and Campus Operations | Status tracking | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.9 |
| 19 Facilities and Campus Operations | Preventive maintenance | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.10 |
| 19 Facilities and Campus Operations | Safety records | P2 | PARTIAL | ? | ? | MaintenanceTicket? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 19.11 |
| 20 Hostel Management | Hostels | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.1 |
| 20 Hostel Management | Rooms and beds | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.2 |
| 20 Hostel Management | Student allocation | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.3 |
| 20 Hostel Management | Wardens | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.4 |
| 20 Hostel Management | Hostel attendance | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.5 |
| 20 Hostel Management | Visitor management | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.6 |
| 20 Hostel Management | Outpass requests | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.7 |
| 20 Hostel Management | Hostel fees | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.8 |
| 20 Hostel Management | Mess management | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.9 |
| 20 Hostel Management | Inspections | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.10 |
| 20 Hostel Management | Complaints | P3 | PARTIAL | ? | ? | HostelRoom? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 20.11 |
| 21 Cafeteria Management | Menu | P3 | MISSING | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | MISSING | 21.1 |
| 21 Cafeteria Management | Meal plans | P3 | MISSING | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | MISSING | 21.2 |
| 21 Cafeteria Management | Vendors | P3 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 21.3 |
| 21 Cafeteria Management | Student meal accounts | P3 | MISSING | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | MISSING | 21.4 |
| 21 Cafeteria Management | Meal purchases | P3 | MISSING | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | MISSING | 21.5 |
| 21 Cafeteria Management | Inventory | P3 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 21.6 |
| 21 Cafeteria Management | Payments | P3 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 21.7 |
| 21 Cafeteria Management | Food allergy information with restricted access | P3 | PARTIAL | ? | ? | InventoryItem? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 21.8 |
| 22 Health and Wellness | Medical profiles | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.1 |
| 22 Health and Wellness | Allergies | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.2 |
| 22 Health and Wellness | Emergency information | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.3 |
| 22 Health and Wellness | Clinic records | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.4 |
| 22 Health and Wellness | Nurse visits | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.5 |
| 22 Health and Wellness | Incident reports | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.6 |
| 22 Health and Wellness | Medication records where legally appropriate | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.7 |
| 22 Health and Wellness | Health screenings | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.8 |
| 22 Health and Wellness | Counselling and follow-ups | P2 | PARTIAL | ? | ? | ClinicVisit? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 22.9 |
| 23 Discipline and Safeguarding | Behaviour records | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.1 |
| 23 Discipline and Safeguarding | Incident reporting | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.2 |
| 23 Discipline and Safeguarding | Complaints | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.3 |
| 23 Discipline and Safeguarding | Bullying reports | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.4 |
| 23 Discipline and Safeguarding | Follow-up actions | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.5 |
| 23 Discipline and Safeguarding | Counselling | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.6 |
| 23 Discipline and Safeguarding | Parent communication | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.7 |
| 23 Discipline and Safeguarding | Restricted safeguarding cases | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.8 |
| 23 Discipline and Safeguarding | Audit history | P2 | PARTIAL | ? | ? | DisciplineRecord? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 23.9 |
| 24 Events and Calendar | Academic calendar | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.1 |
| 24 Events and Calendar | Holidays | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.2 |
| 24 Events and Calendar | Events | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.3 |
| 24 Events and Calendar | Sports and competitions | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.4 |
| 24 Events and Calendar | Trips | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.5 |
| 24 Events and Calendar | Parent-teacher meetings | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.6 |
| 24 Events and Calendar | Registrations | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.7 |
| 24 Events and Calendar | Permissions | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.8 |
| 24 Events and Calendar | Attendance | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.9 |
| 24 Events and Calendar | Notifications | P2 | PARTIAL | ? | ? | SchoolEvent? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 24.10 |
| 25 Certificates and Documents | Bonafide certificates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.1 |
| 25 Certificates and Documents | Transfer certificates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.2 |
| 25 Certificates and Documents | Leaving certificates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.3 |
| 25 Certificates and Documents | Character certificates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.4 |
| 25 Certificates and Documents | Fee certificates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.5 |
| 25 Certificates and Documents | Custom templates | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.6 |
| 25 Certificates and Documents | PDF generation | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.7 |
| 25 Certificates and Documents | QR verification | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.8 |
| 25 Certificates and Documents | Document history | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.9 |
| 25 Certificates and Documents | Expiry alerts | P2 | PARTIAL | ? | ? | SchoolCertificate? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 25.10 |
| 26 ID Cards and Access | Student ID cards | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.1 |
| 26 ID Cards and Access | Staff ID cards | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.2 |
| 26 ID Cards and Access | Visitor badges | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.3 |
| 26 ID Cards and Access | QR and barcode generation | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.4 |
| 26 ID Cards and Access | Custom templates | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.5 |
| 26 ID Cards and Access | Bulk printing | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.6 |
| 26 ID Cards and Access | Access control integration | P2 | PARTIAL | ? | ? | IdCard? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 26.7 |
| 27 Visitor and Security Management | Visitor registration | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.1 |
| 27 Visitor and Security Management | Identity details | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.2 |
| 27 Visitor and Security Management | Visit purpose | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.3 |
| 27 Visitor and Security Management | Host assignment | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.4 |
| 27 Visitor and Security Management | Approval | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.5 |
| 27 Visitor and Security Management | Check-in and check-out | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.6 |
| 27 Visitor and Security Management | Visitor badges | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.7 |
| 27 Visitor and Security Management | Delivery records | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.8 |
| 27 Visitor and Security Management | Incident logs | P2 | PARTIAL | ? | ? | VisitorPass? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 27.9 |
| 28 School Website and CMS | School homepage | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.1 |
| 28 School Website and CMS | About | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.2 |
| 28 School Website and CMS | Academics | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.3 |
| 28 School Website and CMS | Faculty | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.4 |
| 28 School Website and CMS | Admissions | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.5 |
| 28 School Website and CMS | Courses | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.6 |
| 28 School Website and CMS | Events | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.7 |
| 28 School Website and CMS | News | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.8 |
| 28 School Website and CMS | Gallery | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.9 |
| 28 School Website and CMS | Contact forms | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.10 |
| 28 School Website and CMS | Careers | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.11 |
| 28 School Website and CMS | SEO settings | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.12 |
| 28 School Website and CMS | Custom domains | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.13 |
| 28 School Website and CMS | White-label website | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.14 |
| 28 School Website and CMS | Enquiry integration | P2 | PARTIAL | ? | ? | WebsiteSettings? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 28.15 |
| 29 Alumni Management | Alumni records | P2 | PARTIAL | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 29.1 |
| 29 Alumni Management | Graduation years | P2 | PARTIAL | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 29.2 |
| 29 Alumni Management | Directory | P2 | PARTIAL | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 29.3 |
| 29 Alumni Management | Alumni events | P2 | MISSING | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | MISSING | 29.4 |
| 29 Alumni Management | Mentorship | P2 | MISSING | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | MISSING | 29.5 |
| 29 Alumni Management | Achievements | P2 | PARTIAL | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 29.6 |
| 29 Alumni Management | Donations | P2 | MISSING | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | MISSING | 29.7 |
| 29 Alumni Management | Communication | P2 | PARTIAL | ? | ? | StudentEnrollment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 29.8 |
| 30 Forms and Surveys | Custom forms | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.1 |
| 30 Forms and Surveys | Parent surveys | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.2 |
| 30 Forms and Surveys | Student surveys | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.3 |
| 30 Forms and Surveys | Teacher surveys | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.4 |
| 30 Forms and Surveys | Staff feedback | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.5 |
| 30 Forms and Surveys | Event registrations | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.6 |
| 30 Forms and Surveys | Anonymous feedback where configured | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.7 |
| 30 Forms and Surveys | Response analytics | P2 | PARTIAL | ? | ? | SchoolSurvey? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 30.8 |
| 31 AI School Assistant | Natural-language queries | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.1 |
| 31 AI School Assistant | Administrative insights | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.2 |
| 31 AI School Assistant | Attendance insights | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.3 |
| 31 AI School Assistant | Fee and dues analysis | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.4 |
| 31 AI School Assistant | Admission insights | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.5 |
| 31 AI School Assistant | Academic summaries | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.6 |
| 31 AI School Assistant | Lesson-plan assistance | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.7 |
| 31 AI School Assistant | Question generation | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.8 |
| 31 AI School Assistant | Homework assistance | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.9 |
| 31 AI School Assistant | Parent portal support | P3 | PARTIAL | ? | ? | AiConversation? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 31.10 |
| 32 Analytics and Business Intelligence | Student enrollment | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.1 |
| 32 Analytics and Business Intelligence | Admissions conversion | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.2 |
| 32 Analytics and Business Intelligence | Attendance | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.3 |
| 32 Analytics and Business Intelligence | Fee collection | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.4 |
| 32 Analytics and Business Intelligence | Outstanding dues | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.5 |
| 32 Analytics and Business Intelligence | Academic performance | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.6 |
| 32 Analytics and Business Intelligence | Class and subject analysis | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.7 |
| 32 Analytics and Business Intelligence | Teacher performance | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.8 |
| 32 Analytics and Business Intelligence | Retention and dropout indicators | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.9 |
| 32 Analytics and Business Intelligence | Revenue and expenses | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.10 |
| 32 Analytics and Business Intelligence | Transport and operational analytics | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.11 |
| 32 Analytics and Business Intelligence | Custom dashboards | P1 | MISSING | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | MISSING | 32.12 |
| 32 Analytics and Business Intelligence | Report builder | P1 | MISSING | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | MISSING | 32.13 |
| 32 Analytics and Business Intelligence | Filters | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.14 |
| 32 Analytics and Business Intelligence | Export | P1 | PARTIAL | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 32.15 |
| 32 Analytics and Business Intelligence | Scheduled reports | P1 | MISSING | ? | ? | Transaction? | ? | ? | ? | NR | NR | NR | NR | MISSING | 32.16 |
| 33 Workflow and Approval Engine | Admissions | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.1 |
| 33 Workflow and Approval Engine | Leave | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.2 |
| 33 Workflow and Approval Engine | Fee discounts | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.3 |
| 33 Workflow and Approval Engine | Refunds | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.4 |
| 33 Workflow and Approval Engine | Expenses | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.5 |
| 33 Workflow and Approval Engine | Purchases | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.6 |
| 33 Workflow and Approval Engine | Marks and results | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.7 |
| 33 Workflow and Approval Engine | Student transfers | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.8 |
| 33 Workflow and Approval Engine | Certificates | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.9 |
| 33 Workflow and Approval Engine | Other configured school processes | P2 | PARTIAL | ? | ? | LeaveApplication? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 33.10 |
| 34 Automation Engine | Student admission | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.1 |
| 34 Automation Engine | Student absence | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.2 |
| 34 Automation Engine | Fee due and overdue | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.3 |
| 34 Automation Engine | Payment received | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.4 |
| 34 Automation Engine | Examination results | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.5 |
| 34 Automation Engine | Homework deadlines | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.6 |
| 34 Automation Engine | Birthdays | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.7 |
| 34 Automation Engine | Admission follow-ups | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.8 |
| 34 Automation Engine | Leave approvals | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.9 |
| 34 Automation Engine | Document expiry | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.10 |
| 34 Automation Engine | Subscription renewal | P2 | PARTIAL | ? | ? | Notification? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 34.11 |
| 35 Integration and API Platform | REST APIs | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.1 |
| 35 Integration and API Platform | API keys | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.2 |
| 35 Integration and API Platform | Webhooks | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.3 |
| 35 Integration and API Platform | Payment gateways | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.4 |
| 35 Integration and API Platform | Email providers | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.5 |
| 35 Integration and API Platform | SMS providers | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.6 |
| 35 Integration and API Platform | WhatsApp providers | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.7 |
| 35 Integration and API Platform | Push notifications | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.8 |
| 35 Integration and API Platform | Cloud file storage | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.9 |
| 35 Integration and API Platform | Calendar | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.10 |
| 35 Integration and API Platform | Accounting integrations | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.11 |
| 35 Integration and API Platform | RFID and biometric devices | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.12 |
| 35 Integration and API Platform | GPS providers | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.13 |
| 35 Integration and API Platform | External LMS integrations | P3 | BLOCKED | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | BLOCKED | 35.14 |
| 35 Integration and API Platform | Import and export | P3 | PARTIAL | ? | ? | Payment? | ? | ? | ? | NR | NR | NR | NR | PARTIAL | 35.15 |
