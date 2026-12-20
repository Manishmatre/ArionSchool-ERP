export const NAV_ITEMS = [
  { to: '/', label: 'Executive Dashboard', icon: 'FiGrid', exact: true },
  { to: '/reports', label: 'Company Reports', icon: 'FiBarChart2' },
  { to: '/schools', label: 'Schools & Tenants', icon: 'FiLayers' },
  { to: '/plans', label: 'Subscription Plans', icon: 'FiPackage' },
  { to: '/billing', label: 'Billing & Invoices', icon: 'FiCreditCard' },
  { to: '/finance', label: 'Company finance', icon: 'FiBookOpen' },
  { to: '/leads', label: 'School Onboarding Leads', icon: 'FiInbox' },
  { to: '/domains', label: 'Subdomains & DNS', icon: 'FiGlobe' },
  { to: '/sales', label: 'Sales pipeline', icon: 'FiBriefcase' },
  { to: '/support', label: 'Customer support', icon: 'FiLifeBuoy' },
  { to: '/help', label: 'My school tickets', icon: 'FiLifeBuoy' },
  { to: '/team', label: 'Company team', icon: 'FiUsers' },
  { to: '/integrations', label: 'Integrations', icon: 'FiLink2' },
  { to: '/health', label: 'System health', icon: 'FiActivity' },
  { to: '/users', label: 'Platform accounts', icon: 'FiUsers' },
  { to: '/audit', label: 'Audit & AI Usage', icon: 'FiShield' },
  { to: '/settings', label: 'System & Broadcasts', icon: 'FiSettings' }
];

const grants = { '/': 'overview', '/reports': 'reports', '/support': 'support', '/sales': 'sales', '/billing': 'finance', '/finance': 'finance', '/health': 'health' };
export const can = (user, permission) => user?.role === 'super_admin' || !!user?.permissions?.includes(permission);
export const accessible = (user, path) => user?.customer ? path === '/help' : !!user && path !== '/help' && (NAV_ITEMS.some(item => item.to === path) || /^\/schools\/[^/]+$/.test(path)) && can(user, grants[path] || 'admin');
export const home = user => user?.customer ? '/help' : Object.keys(grants).find(path => accessible(user, path)) || NAV_ITEMS.find(item => accessible(user, item.to))?.to || '/login';
