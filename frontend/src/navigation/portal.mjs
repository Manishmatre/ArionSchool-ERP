import { getHomeRouteForRole, isRoleAllowed, isTeacherRole, isSchoolAdminRole, getRoleDisplayName } from '../utils/roles.js';
import { registry, reportRoutes } from './routes.mjs';

// Only canonical destinations belong in the menus. Other registered paths inherit
// their module through a segment boundary or a shared page component.
const school = {
  Dashboard: ['dashboard|Campus Overview', 'ai-center|AI Center', 'workflows|Approval Workflows'],
  Admissions: ['admissions|Applications & Enquiries', 'students/add|Student Registration', 'onboarding|Bulk Import'],
  Students: ['students|Student Directory', 'student-promotion|Promotion & Rollover', 'transfer-certificates|Transfers & Withdrawals', 'discipline|Discipline', 'alumni|Alumni'],
  Academics: ['classes|Classes & Sections', 'subjects|Subjects', 'timetable|Timetable', 'homework|Homework', 'online-classes|Online Classes', 'courses|Learning Resources'],
  Examinations: ['examinations|Exams & Results', 'marksheet-templates|Manage Marksheets', 'generate-marksheet|Generate Marksheet'],
  Attendance: ['school-attendance|Student Attendance', 'attendance|QR Attendance', 'staff-attendance|Staff Attendance'],
  Finance: ['school-fees|Fee Management', 'payments|Fee Collection & Receipts', 'accounting-ledger|Accounting', 'financial-ledger|Transactions'],
  'Staff & HR': ['staff|Staff Directory', 'staff/add|Add Staff', 'leaves|Leave Management', 'staff-salary|Payroll', 'staff-salary/generate|Generate Salary'],
  Communication: ['communications|Communication Hub', 'manage-notifications|Send Notices', 'notifications|Notifications', 'events-calendar|School Calendar', 'surveys|Surveys'],
  Documents: ['student-certificates|Manage Certificates', 'student-certificates/generate|Generate Certificate', 'id-cards|Manage ID Cards', 'id-cards/generate|Generate ID Card'],
  Operations: ['visitor-pass|Visitor Passes', 'transport|Transport', 'library|Library', 'inventory|Inventory', 'hostel|Hostel', 'clinic|School Clinic', 'maintenance|Maintenance'],
  Reports: ['reports|Reports & Analytics'],
  Settings: ['settings|School Settings', 'academic-years|Academic Years', 'settings/branding|School Branding', 'profile|My Profile']
};
const multi = {
  ...school,
  Dashboard: ['dashboard|School Overview', 'ai-center|AI Center', 'workflows|Approval Workflows'],
  Campuses: ['campuses|School Campuses', 'campuses/add|Register School'],
  Learning: ['programs|Programs', 'batches|Batches', 'categories|Categories', 'chapters|Chapters', 'topics|Topics', 'mcqs|Question Bank', 'exams|Online Exams'],
  Settings: ['company-profile|School Settings', 'academic-years|Academic Years', 'settings/branding|School Branding', 'users|Accounts', 'activity|Activity Log', 'profile|My Profile']
};
const students = {
  Dashboard: ['dashboard|Student Dashboard','progress|Progress','notifications|School Notices'],
  Learning: ['courses|My Classes & Subjects', 'online-classes|Online Classes', 'test|Practice Tests', 'exams|Exams', 'results|Results'],
  Records: ['attendance|Attendance', 'payments|Payments', 'marksheets|Report Cards', 'certificates|Certificates', 'id-card|ID Card'],
  Account: ['profile|My Profile', 'reviews|Reviews']
};
const parents = {
  'Family overview': ['dashboard|Parent Workspace','dashboard#fees|Fees & Receipts','dashboard#attendance|Attendance','dashboard#homework|Homework','notifications|School Notices']
};
const teachers = {
  Classroom: ['/teacher/dashboard|Teacher Workspace', 'school-attendance|Mark Attendance','students|Assigned Students','timetable|Class Timetable', 'homework|Homework & Tasks','examinations|Marks & Evaluations','online-classes|Online Classes'],
  Communication: ['/teacher/notifications|Notices & Circulars', 'communications|Communication Hub', 'events-calendar|School Calendar'],
  'Staff & HR': ['leaves|My Leave']
};
const roles = {
  super_admin: 'Multi-Campus Super Admin', school_owner: 'School Admin Portal',
  parent: 'Parent & Guardian Portal', student: 'Student Portal', accountant: 'Accounts Desk',
  admission_officer: 'Admissions Office', hr_manager: 'Human Resources', staff: 'Staff Portal',
  security_staff: 'Campus Security', librarian: 'Library Desk', transport_manager: 'Transport Desk'
};
const specialized = {
  accountant: { Finance: ['/accountant/dashboard|Accounts Dashboard', ...school.Finance], Reports: ['reports|Financial Reports'], Payroll: ['staff-salary|Payroll'] },
  admission_officer: { Admissions: ['admissions|Applications & Enquiries','students|Student Directory'] },
  hr_manager: { 'Staff & HR': school['Staff & HR'] },
  staff: { 'Staff & HR': ['leaves|My Leave'] },
  librarian: { Library: ['library|Library Circulation'] },
  security_staff: { Security: ['visitor-pass|Visitor Gate Pass'] },
  transport_manager: { Transport: ['transport|Transport & GPS Fleet'] }
};

const clean = path => path.replace(/\/+$/, '') || '/';
const patterns = Object.entries(registry).filter(([path]) => path.includes(':')).map(([path, row]) =>
  [new RegExp('^' + path.replace(/:\w+/g, '[^/]+') + '$'), row]);
function lookup(path) {
  if (registry[path]) return registry[path];
  const report = path.match(/^\/(school|admin)\/reports\/([^/]+)(?:\/[^/]+)?$/);
  if (report && reportRoutes.some(p => p.split('/')[0] === report[2])) return registry['/' + report[1] + '/reports'];
  return patterns.find(([pattern]) => pattern.test(path))?.[1];
}
// The server remains authoritative. Use the same effective module flags for
// links, search and direct entry, including paid add-ons and campus switches.
const modules = {
  fees: ['payments','school-fees','fees','financial-ledger'],
  attendance: ['attendance','school-attendance','staff-attendance'],
  exams: ['exams','exam','examinations','marksheet-templates','generate-marksheet','marksheets','results'],
  certificates: ['certificates','student-certificates'],
  lms: ['homework','online-classes'], payroll:['staff-salary'],
  aiCopilot:['ai-center'], hostel:['hostel'], library:['library'], transport:['transport']
};
export function available(user, href) {
  if (!user) return true;
  const [path, hash] = href.split('#');
  const slug = path.split('/')[2]?.split('?')[0];
  if (user.role === 'super_admin') {
    return Boolean(user.franchise) || !['homework','leaves','communications'].includes(slug);
  }
  const key = Object.keys(modules).find(key => modules[key].includes(
    user.role === 'parent' && hash ? hash : slug));
  return !key || user.moduleAccess?.[key] !== false;
}

export function allowed(role, path, user) {
  const row = lookup(clean(path.split(/[?#]/)[0]));
  return Boolean(available(user, path) && row && row[1] !== 'Navigate' && isRoleAllowed(role, row[0]));
}
function config(role) {
  if (role === 'super_admin') return ['admin', multi];
  if (role === 'student') return ['student', students];
  if (role === 'parent') return ['parent', parents];
  return ['school', isTeacherRole(role) ? teachers : isSchoolAdminRole(role) ? school : specialized[role] || {}];
}
const titleCase = s => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
export function navigation(role, location, user) {
  const [prefix, groups] = config(role);
  const home = getHomeRouteForRole(role);
  const portal = roles[role] || (isSchoolAdminRole(role) ? 'Campus Admin Portal' : isTeacherRole(role) ? 'Teacher Portal' : getRoleDisplayName(role));
  const items = Object.entries(groups).flatMap(([section, links]) => links.map(link => {
    const [slug, label] = link.split('|');
    const path = slug.startsWith('/') ? slug : '/' + prefix + '/' + slug;
    return { path, label, group: section };
  })).filter(item => allowed(role, item.path, user));
  const path = clean(location.pathname);
  const current = path + (location.hash || '');
  const page = lookup(path)?.[1];
  const match = items.find(i => i.path === current) || items.find(i => i.path === path)
    || items.find(i => registry[i.path]?.[1] === page && path.endsWith('/school-fees/collect'))
    || items.filter(i => path.startsWith(i.path + '/')).sort((a,b) => b.path.length - a.path.length)[0]
    || items.find(i => registry[i.path]?.[1] === page)
    || items.find(i => i.path.endsWith('/' + path.split('/')[2]));
  const group = match?.group;
  const tabs = items.filter(i => i.group === group);
  const menu = items.flatMap((item, index) => [
    ...(item.group !== items[index - 1]?.group ? [{ section: item.group, active: group === item.group }] : []), item
  ]);
  const parent = match?.path || home;
  const detail = Boolean(parent && path !== parent.split('#')[0] && path !== home);
  const title = detail && page ? (path.includes('/reports/') ? titleCase(path.split('/')[3]) :
    page.replace(/^Campus/, '').replace(/([a-z])([A-Z])/g, '$1 $2')) : match?.label || portal;
  const breadcrumbs = group ? [{ label: group, to: tabs[0].path === parent ? null : tabs[0].path }] : [];
  if (detail && match) breadcrumbs.push({ label: match.label, to: parent });
  return { portal, home, items, menu, tabs, group, active: match?.path, title, breadcrumbs, detail, parent,
    profile: items.find(i => i.path.endsWith('/profile'))?.path,
    notices: items.find(i => i.path.endsWith('/notifications'))?.path };
}

export function searchLink(role, result, user) {
  const [prefix] = config(role);
  const id = encodeURIComponent(result._id);
  const root = '/' + prefix;
  const link = { course: root + '/courses/' + id, topic: root + '/topic/' + id,
    test: role === 'student' ? '/student/exam/' + id : root + '/exams/' + id,
    user: result.role === 'student' ? root + '/students/' + (result.studentId || id) : root + '/users' }[result.type];
  return link && allowed(role, link, user) ? link : null;
}
