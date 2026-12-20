const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const source = file => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');

test('each portal menu resolves to its actual guarded route and a single active group', async () => {
  const { navigation, allowed, searchLink } = await import('../../frontend/src/navigation/portal.mjs');
  const { registry, reportRoutes } = await import('../../frontend/src/navigation/routes.mjs');
  const sourceText = source('frontend/src/App.jsx');
  const declared = [...sourceText.matchAll(/<Route\s+path="(\/[^"]+)"\s+element=\{\s*<ProtectedRoute allowedRoles=\{routeRoles\['([^']+)'\]\}>\s*<(\w+)/g)];
  assert.equal(declared.length, Object.keys(registry).length);
  assert.equal(new Set(declared.map(m => m[1])).size, declared.length);
  for (const [, route, reference, page] of declared) {
    assert.equal(route, reference);
    assert.equal(registry[route][1], page, route);
  }
  for (const report of reportRoutes) assert.equal(sourceText.split('path="' + report + '"').length - 1, 2);
  const matrix = ['super_admin','school_owner','franchise_admin','school_admin','principal','vice_principal',
    'teacher','class_teacher','student','parent','accountant','admission_officer','staff','hr_manager',
    'librarian','security_staff','transport_manager'];
  const counts = {};
  const unique = new Set();
  for (const role of matrix) {
    const { items, home, portal } = navigation(role, { pathname: '/' });
    counts[role] = items.length;
    assert.ok(items.find(i => i.path === home), role);
    assert.equal(new Set(items.map(i => i.path)).size, items.length);
    for (const item of items) {
      const location = new URL(item.path, 'http://localhost');
      unique.add(item.path);
      assert.ok(declared.find(m => m[1] === location.pathname), item.path);
      assert.ok(allowed(role, item.path));
      const state = navigation(role, location);
      assert.equal(state.portal, portal);
      assert.equal(state.active, item.path);
      assert.equal(state.group, item.group);
      assert.equal(state.title, item.label);
      assert.equal(state.tabs.filter(t => t.path === state.active).length, 1);
      assert.equal(state.menu.filter(i => i.active).length, 1);
      assert.ok(state.tabs.every(t => t.group === item.group && allowed(role, t.path)));
      assert.ok(state.breadcrumbs.every(b => !b.to || allowed(role, b.to)));
      assert.deepEqual(state, navigation(role, new URL(location.href)));
    }
  }
  const scoped = { role:'school_admin', moduleAccess:{ hostel:false, fees:false } };
  assert.equal(allowed(scoped.role, '/school/payments', scoped), false);
  assert.equal(allowed(scoped.role, '/school/hostel', scoped), false);
  assert.ok(!navigation(scoped.role, {pathname:'/school/dashboard'},scoped).items.some(i => i.path.includes('hostel')));
  assert.equal(allowed('super_admin','/admin/leaves',{role:'super_admin'}), false);
  assert.equal(allowed('parent','/parent/dashboard#fees',{role:'parent',moduleAccess:{fees:false}}), false);
  assert.equal(navigation('unknown', { pathname: '/' }).items.length, 0);
  assert.equal(navigation('teacher', { pathname: '/school/students/123' }).parent, '/school/students');
  assert.equal(navigation('school_admin', { pathname: '/school/students/add' }).group, 'Admissions');
  assert.equal(navigation('school_admin', { pathname: '/school/reports/student-attendance' }).group, 'Reports');
  assert.equal(navigation('school_admin', { pathname: '/school/staff-salary/123' }).parent, '/school/staff-salary');
  assert.equal(allowed('parent','/school/students'), false);
  assert.equal(allowed('student','/school/homework'), false);
  assert.equal(allowed('teacher','/school/payments'), false);
  assert.equal(searchLink('teacher', { type: 'user', role: 'student', studentId: 'a1' }), '/school/students/a1');
  assert.equal(searchLink('parent', { type: 'course', _id: 'a1' }), null);
  console.log('Guarded paths', declared.length, 'nested reports', 2 * reportRoutes.length, 'unique menu URLs', unique.size, counts);
});

test('company console items correspond to routes and grants, with customer help isolated', async () => {
  const { NAV_ITEMS, accessible, home } = await import('../../platform-admin/src/portal.mjs');
  const sourceText = source('platform-admin/src/App.jsx');
  const pages = [...sourceText.matchAll(/'(\/[^']*)': \w+Page/g)].map(m => m[1]).concat('/help');
  const admin = { role:'super_admin' }, customer = { customer:true };
  assert.equal(NAV_ITEMS.length, new Set(NAV_ITEMS.map(item => item.to)).size);
  for (const { to } of NAV_ITEMS) {
    assert.ok(pages.includes(to), to);
    assert.equal(accessible(admin, to), to !== '/help');
    assert.equal(accessible(customer, to), to === '/help');
    assert.equal(accessible({ permissions: ['finance'] }, to), ['/billing', '/finance'].includes(to));
  }
  assert.equal(home({ permissions: ['finance'] }), '/billing');
  assert.equal(accessible(admin, '/schools/:id'), true);
  assert.equal(accessible(admin, '/undefined'), false);
  console.log('Company routes', pages.length, 'menu links', NAV_ITEMS.length);
});
