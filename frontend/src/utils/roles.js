export const SCHOOL_OWNER_ROLES = ['school_owner'];
export const SCHOOL_ADMIN_ROLES = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'];
export const TEACHER_ROLES = ['teacher', 'class_teacher'];

export const isSchoolOwnerRole = (role) => SCHOOL_OWNER_ROLES.includes(role);
export const isSchoolAdminRole = (role) => SCHOOL_ADMIN_ROLES.includes(role);
export const isTeacherRole = (role) => TEACHER_ROLES.includes(role);
export const isSuperAdminRole = (role) => role === 'super_admin';

export const getHomeRouteForRole = (role) => {
  if (isSuperAdminRole(role)) return '/admin/dashboard';
  if (isSchoolAdminRole(role)) return '/school/dashboard';
  if (isTeacherRole(role)) return '/teacher/dashboard';
  if (role === 'parent') return '/parent/dashboard';
  if (role === 'accountant') return '/accountant/dashboard';
  if (role === 'student') return '/student/dashboard';
  if (role === 'admission_officer') return '/school/admissions';
  if (role === 'hr_manager' || role === 'staff') return '/school/leaves';
  if (role === 'librarian') return '/school/library';
  if (role === 'security_staff') return '/school/visitor-pass';
  if (role === 'transport_manager') return '/school/transport';
  return null;
};

export const isRoleAllowed = (userRole, allowedRoles) => {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  if (allowedRoles.includes(userRole)) return true;
  if (isSchoolAdminRole(userRole) && allowedRoles.some((r) => r === 'school_admin' || r === 'franchise_admin')) {
    return true;
  }
  if (isTeacherRole(userRole) && allowedRoles.some((r) => TEACHER_ROLES.includes(r))) {
    return true;
  }
  return false;
};

export const getRoleDisplayName = (role) => {
  const map = {
    super_admin: 'School Super Admin',
    school_owner: 'School Owner',
    school_admin: 'Campus Principal / Admin',
    principal: 'Principal',
    vice_principal: 'Vice Principal',
    franchise_admin: 'Campus Admin',
    teacher: 'Teacher',
    class_teacher: 'Class Teacher',
    accountant: 'Accountant',
    parent: 'Parent',
    student: 'Student',
    admission_officer: 'Admission Officer',
    hr_manager: 'HR Manager',
    transport_manager: 'Transport Manager',
    librarian: 'Librarian'
  };
  return map[role] || role || 'User';
};
