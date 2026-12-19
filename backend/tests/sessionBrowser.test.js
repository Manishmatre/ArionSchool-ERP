const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const SchoolCampus = require('../models/SchoolCampus');
const User = require('../models/User');

const enabled = process.env.ARION_ISOLATED_TEST === '1' && process.env.ARION_BROWSER_TEST === '1';

test('production school app verifies session recovery, academics, enrollment and password rotation',
  { skip: !enabled, timeout: 90000 }, async (t) => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    const root = path.resolve(__dirname, '../../frontend');
    assert.ok(fs.existsSync(path.join(root, 'dist/index.html')), 'Build frontend before running the browser suite');
    const target = 'http://127.0.0.1:' + process.env.PORT;
    const { preview } = await import('../../frontend/node_modules/vite/dist/node/index.js');
    const server = await preview({
      root, configFile: false, logLevel: 'error',
      preview: {
        port: 0, host: '127.0.0.1',
        proxy: { '/api': { target }, '/socket.io': { target, ws: true }, '/uploads': { target } }
      }
    });
    t.after(() => server.httpServer.close());
    const base = 'http://127.0.0.1:' + server.httpServer.address().port;
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
      headless: true
    });
    t.after(() => browser.close());
    await mongoose.connect(process.env.MONGODB_URI);
    t.after(() => mongoose.disconnect());
    const email = 'browser-owner@example.com';
    const campus = await SchoolCampus.create({
      name: 'Browser QA', code: 'WEBQA', owner: { name: 'Browser Owner', email, mobile: '9988776655' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
    });
    const password = 'LocalOnly!Browser28';
    const newPassword = password + 'Updated';
    const user = await User.create({
      name: 'Dr. Browser Owner', role: 'school_owner', email, password, franchise: campus._id
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    const stats = [];
    const sockets = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text().slice(0, 160));
    });
    page.on('websocket', socket => sockets.push(new URL(socket.url()).pathname));
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.pathname === '/api/reports/dashboard-stats') stats.push(response.status());
      if (url.pathname.includes('/ai/insights/dashboard')) errors.push('unexpected dashboard AI request');
      if (response.status() >= 400) errors.push(url.pathname + ' ' + response.status());
    });
    t.after(() => console.log('Browser checks', { stats, sockets, errors }));
    // Keep the QA run local. Third-party login and external fonts are out of scope.
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === base || ['blob:', 'data:'].includes(url.protocol)) return route.continue();
      return route.fulfill({ status: 204 });
    });
    const dashboard = async () => {
      await page.waitForURL(base + '/school/dashboard');
      await page.getByRole('heading', { name: /Welcome back, .*Browser/ }).waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal(await page.getByText('AI Operational Intelligence').count(), 0);
    };
    const login = async secret => {
      await page.getByPlaceholder('Enter email or mobile').fill(email);
      await page.getByPlaceholder('Enter password', { exact: true }).fill(secret);
      await page.locator('form button[type=submit]').click();
      await dashboard();
    };
    await page.goto(base + '/login');
    await login(password);
    await page.reload();
    await dashboard();
    await SchoolCampus.updateOne({ _id: campus._id }, { status: 'suspended' });
    await page.reload();
    await page.getByRole('heading', { name: 'School access unavailable' }).waitFor();
    await SchoolCampus.updateOne({ _id: campus._id }, { status: 'active' });
    await page.getByRole('button', { name: 'Check again' }).click();
    await dashboard();
    await page.goto(base + '/super_admin/plans');
    await dashboard();
    await page.goto(base + '/school/academic-years');
    await page.waitForLoadState('networkidle');
    const yearRow = label => page.locator('tr').filter({ hasText: label });
    const addYear = async year => {
      await page.getByRole('button', { name: 'Add Session' }).click();
      await page.locator('input[name=sessionName]').fill('QA Year ' + year);
      await page.locator('input[name=startDate]').fill(year + '-04-01');
      await page.locator('input[name=endDate]').fill((year + 1) + '-03-31');
      await page.getByRole('button', { name: 'Create Session' }).click();
      await yearRow('QA Year ' + year).waitFor();
    };
    await addYear(2026);
    await addYear(2027);
    await yearRow('QA Year 2027').getByTitle('Edit Session').click();
    await page.locator('input[name=sessionName]').fill('QA New Year');
    await page.getByRole('button', { name: 'Save Session' }).click();
    page.once('dialog', dialog => dialog.accept());
    await yearRow('QA New Year').getByText('Make current').click();
    await yearRow('QA New Year').getByText('Active / Current').waitFor();
    await page.reload();
    await yearRow('QA New Year').getByText('Active / Current').waitFor();
    const Year = require('../models/AcademicSession');
    const current = await Year.findOne({ franchise: campus._id, isCurrent: true });
    assert.equal(current.sessionName, 'QA New Year');
    assert.equal(String((await SchoolCampus.findById(campus._id)).academicSession), current.id);
    page.once('dialog', dialog => dialog.accept());
    await yearRow('QA Year 2026').getByTitle('Delete Session').click();
    await yearRow('QA Year 2026').waitFor({ state: 'detached' });
    assert.equal(await Year.countDocuments({ franchise: campus._id }), 1);
    await page.goto(base + '/school/classes');
    await page.waitForLoadState('networkidle');
    const button = name => page.getByRole('button', { name, exact: true });
    const field = name => page.locator('input[name="' + name + '"]');
    const SchoolClass = require('../models/SchoolClass');
    const Section = require('../models/Section');
    await button('Add Class').click();
    await field('classForm-name').fill('Grade Four');
    await field('classForm-code').fill('G4');
    await button('Create Class').click();
    await page.getByText('Sec A', { exact: true }).waitFor();
    await page.getByTitle('Edit Class').click();
    await field('classForm-name').fill('Grade 4');
    await button('Save Class').click();
    await page.getByRole('heading', { name: 'Grade 4' }).waitFor();
    const grade = await SchoolClass.findOne({ franchise: campus._id, name: 'Grade 4' });
    assert.equal(String(grade.academicSession), current.id);
    await button('Add Section').click();
    await field('sectionForm-name').fill('B');
    await field('sectionForm-capacity').fill('22');
    await page.locator('form').getByRole('button', { name: 'Add Section', exact: true }).click();
    await page.getByText('Sec B', { exact: true }).click();
    await field('sectionForm-roomNumber').fill('West 12');
    await field('sectionForm-name').fill('C');
    await button('Save Section').click();
    await page.getByText('Sec C', { exact: true }).waitFor();
    assert.equal((await Section.findOne({ schoolClass: grade._id, name: 'C' })).roomNumber, 'West 12');
    await page.reload();
    await page.getByLabel('Filter by academic year').selectOption(current.id);
    const classSearch = page.getByLabel('Search classes');
    await classSearch.fill('No such grade');
    await page.getByText('No classes match your filters.').waitFor();
    await classSearch.fill('G4');
    page.once('dialog', dialog => dialog.accept());
    await page.getByText('Sec C', { exact: true }).locator('..').getByTitle('Remove Section').click();
    await page.getByText('Sec C', { exact: true }).waitFor({ state: 'detached' });
    page.once('dialog', dialog => dialog.accept());
    await page.getByTitle('Delete Class').click();
    await page.getByRole('heading', { name: 'Grade 4' }).waitFor({ state: 'detached' });
    assert.equal(await SchoolClass.countDocuments({ franchise: campus._id }), 0);
    assert.equal(await Section.countDocuments({ franchise: campus._id }), 0);
    // Isolated pagination fixtures, removed with the disposable replica set.
    await SchoolClass.insertMany(Array.from({ length: 10 }, (_, i) => ({
      name: 'Paging class ' + (i + 1), code: 'PAGE-' + (i + 1), order: i, franchise: campus._id, academicSession: current._id
    })));
    await page.reload();
    const pager = page.getByRole('navigation', { name: 'Class pages' });
    await pager.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('heading', { name: 'Paging class 10', exact: true }).waitFor();
    await pager.getByRole('button', { name: 'Previous' }).click();
    await page.getByRole('heading', { name: 'Paging class 1', exact: true }).waitFor();

    const Admission = require('../models/Admission');
    const Student = require('../models/Student');
    const Enrollment = require('../models/StudentEnrollment');
    const enrollmentGrade = await SchoolClass.findOne({ franchise: campus._id, name: 'Paging class 1' });
    const assigned = await Section.create({ name: 'A', franchise: campus._id, schoolClass: enrollmentGrade._id, capacity: 2 });
    const application = await Admission.create({
      fullName: 'QA Enrolled Child', email: 'qa-enrolled-browser@example.org', phone: '9468357723',
      center: campus.name, city: 'Indore', state: 'MP', course: enrollmentGrade.name, franchise: campus._id
    });
    await page.goto(base + '/school/admissions');
    const row = page.locator('tr').filter({ hasText: application.fullName });
    await row.getByRole('button', { name: 'Enroll', exact: true }).click();
    const select = name => page.locator('select[name="' + name + '"]');
    await select('academicSessionId').selectOption(current.id);
    await select('schoolClassId').selectOption(enrollmentGrade.id);
    await select('sectionId').selectOption(assigned.id);
    await button('Confirm & Enroll Student').click();
    await page.getByText('Student Successfully Enrolled!', { exact: true }).waitFor();
    await button('Done').click();
    const enrolled = await Admission.findById(application.id);
    assert.equal(enrolled.status, 'enrolled');
    const history = await Enrollment.findOne({ student: enrolled.convertedToStudent, franchise: campus._id });
    assert.equal(String(history.section), assigned.id);
    assert.equal(String(history.academicSession), current.id);
    await page.reload();
    await row.getByRole('button', { name: 'Profile', exact: true }).waitFor();
    await page.goto(base + '/school/students/add');
    await select('academicSession').selectOption(current.id);
    await select('schoolClass').selectOption(enrollmentGrade.id);
    await select('section').selectOption(assigned.id);
    await field('firstName').fill('Direct');
    await field('lastName').fill('Enrollment');
    await field('phone').fill('9468357725');
    await field('email').fill('qa-direct-browser@example.org');
    await button('Confirm & Complete Admission').click();
    await page.getByText('Student login created', { exact: true }).waitFor();
    const admitted = await Student.findOne({ franchise: campus._id, 'contactInfo.email': 'qa-direct-browser@example.org' });
    assert.equal(String(admitted.section), assigned.id);
    assert.equal(String(admitted.schoolClass), enrollmentGrade.id);
    assert.match(admitted.admissionNumber, /^WEBQA-ADM-\d{4}-0002$/);
    await button('Open student profile').click();
    await page.waitForURL(base + '/school/students/' + admitted.id);
    await page.waitForLoadState('networkidle');
    await page.getByText('Direct Enrollment', { exact: true }).first().waitFor();
    const destination = await Section.create({ name: 'B', franchise: campus._id, schoolClass: enrollmentGrade._id, capacity: 1 });
    const editPupil = async () => {
      await button('Edit student').click();
      await page.waitForURL(base + '/school/students/' + admitted.id + '/edit');
      await field('firstName').waitFor();
    };
    const savePupil = async () => {
      await button('Save Student Record').click();
      await page.waitForURL(base + '/school/students/' + admitted.id);
      await page.getByText('Updated Enrollment', { exact: true }).first().waitFor();
    };
    await editPupil();
    assert.equal(await field('city').inputValue(), '');
    await field('firstName').fill('Updated');
    await field('rollNumber').fill('032');
    await select('section').selectOption(destination.id);
    await savePupil();
    await page.reload();
    await editPupil();
    assert.equal(await select('section').inputValue(), destination.id);
    assert.equal(await field('rollNumber').inputValue(), '032');
    await select('status').selectOption('withdrawn');
    await savePupil();
    assert.equal((await User.findById(admitted.user)).isActive, false);
    assert.equal((await Enrollment.findOne({ student: admitted.id })).status, 'withdrawn');
    await editPupil();
    await select('status').selectOption('active');
    await savePupil();
    const updatedHistory = await Enrollment.findOne({ student: admitted.id });
    assert.equal(updatedHistory.status, 'active');
    assert.equal(String(updatedHistory.section), destination.id);
    assert.equal((await User.findById(admitted.user)).isActive, true);
    await page.goto(base + '/school/staff/add');
    await field('firstName').fill('Mathematics');
    await field('lastName').fill('Instructor');
    await field('email').fill('mathbrowser@example.org');
    await field('phone').fill('9898911553');
    await field('designation').fill('Maths teacher');
    await page.getByRole('button', { name: 'Generate password' }).click();
    assert.ok((await field('password').inputValue()).length >= 18);
    await page.getByRole('button', { name: 'Add Staff Member' }).click();
    await page.waitForURL(/\/admin\/staff\/[a-f0-9]{24}$/);
    await page.getByText('Mathematics Instructor', { exact: true }).first().waitFor();
    const instructor = await User.findOne({ email: 'mathbrowser@example.org', franchise: campus.id });
    assert.equal(instructor.role, 'teacher');
    assert.ok(await require('../models/Staff').exists({ user: instructor._id, franchise: campus.id }));
    await page.goto(base + '/school/profile');
    await page.getByRole('button', { name: 'Change password', exact: true }).click();
    await page.getByPlaceholder('Enter your current password').fill(password);
    await page.getByPlaceholder('Minimum 6 characters').fill(newPassword);
    await page.getByPlaceholder('Re-enter new password').fill(newPassword);
    await page.getByRole('button', { name: 'Update password', exact: true }).click();
    await page.waitForURL(base + '/login');
    const saved = await User.findById(user._id).select('+password');
    assert.equal(saved.tokenVersion, 1);
    assert.equal(await saved.comparePassword(newPassword), true);
    await login(newPassword);
    assert.ok(stats.length >= 3 && stats.every(code => code === 200));
    assert.ok(sockets.length > 0, 'Browser opened a live notification connection');
    assert.deepEqual(errors, []);
  });

test('platform console converts a lead into a school with a working principal login',
  { skip: !enabled, timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    const root = path.resolve(__dirname, '../../platform-admin');
    assert.ok(fs.existsSync(path.join(root, 'dist/index.html')), 'Build the platform console before testing');
    const target = 'http://127.0.0.1:' + process.env.PORT;
    const { preview } = await import('../../frontend/node_modules/vite/dist/node/index.js');
    const server = await preview({
      root, configFile: false, logLevel: 'error',
      preview: { port: 0, host: '127.0.0.1', proxy: { '/api': { target } } }
    });
    t.after(() => server.httpServer.close());
    const base = 'http://127.0.0.1:' + server.httpServer.address().port;
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
      headless: true
    });
    t.after(() => browser.close());
    await mongoose.connect(process.env.MONGODB_URI);
    t.after(() => mongoose.disconnect());
    const operator = { email: 'console-browser@example.com', password: 'ConsoleQA!123' };
    await User.create({ ...operator, name: 'Console QA', role: 'super_admin' });
    const Lead = require('../models/PlatformLead');
    const Plan = require('../models/SubscriptionPlan');
    const plan = await Plan.create({ code: 'QA_CONSOLE', name: 'Console plan', trialDays: 9, price: 1200 });
    const lead = await Lead.create({
      schoolName: 'Browser Lead School', contactName: 'Principal Browser', email: 'browser-lead@example.com',
      phone: '9444477777', city: 'Indore', state: 'Madhya Pradesh', board: 'ICSE'
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 130)); });
    page.on('response', resp => { if (resp.status() >= 400) errors.push(new URL(resp.url()).pathname + ' ' + resp.status()); });
    t.after(() => console.log('Console browser errors', errors));
    await page.route('**/*', route => new URL(route.request().url()).origin === base ?
      route.continue() : route.fulfill({ status: 204 }));
    await page.goto(base + '/login');
    await page.getByPlaceholder('Platform administrator email').fill(operator.email);
    await page.getByPlaceholder('Enter your platform password').fill(operator.password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(base + '/');
    await page.getByRole('heading', { name: 'Company dashboard' }).waitFor();
    await page.getByRole('link', { name: /Revenue collected/ }).waitFor();
    const refresh = page.waitForResponse(r => r.url().includes('/platform-admin/overview?'));
    await page.getByRole('button', { name: 'Apply dates' }).click();
    assert.equal((await refresh).status(), 200);
    await page.getByRole('link', { name: /Revenue collected/ }).click();
    await page.getByRole('heading', { name: 'Company reports' }).waitFor();
    await page.goto(base + '/leads');
    await page.locator('tr').filter({ hasText: lead.schoolName }).getByText('Convert to School').click();
    await page.getByText('Convert lead to school', { exact: true }).waitFor();
    const field = name => page.locator('[name="' + name + '"]');
    assert.equal(await field('ownerEmail').inputValue(), lead.email);
    await field('code').fill('QA-CONSOLE');
    await field('street').fill('Integration Road');
    await field('pincode').fill('452001');
    await field('planId').selectOption(plan.id);
    assert.match(await field('subscriptionStatus').innerText(), /9-day trial/);
    await page.getByRole('button', { name: 'Provision School Now' }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const password = await dialog.locator('code').textContent();
    const auth = await fetch(target + '/api/auth/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: lead.email, password })
    });
    assert.equal(auth.status, 200);
    const principal = (await auth.json()).user;
    assert.equal(principal.role, 'school_admin');
    const saved = await Lead.findById(lead._id);
    assert.equal(saved.status, 'converted');
    const campus = await SchoolCampus.findById(saved.convertedSchool);
    assert.equal(String(campus.admin), principal.id);
    assert.equal(String(campus.plan), plan.id);
    await dialog.getByRole('button', { name: 'Done' }).click();
    await page.reload();
    await page.locator('tr').filter({ hasText: lead.schoolName }).waitFor();
    assert.equal(await dialog.count(), 0);
    const row = page.locator('tr').filter({ hasText: lead.schoolName });
    await row.getByTitle('Edit School').click();
    await field('city').fill('Ujjain');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await field('city').waitFor({ state: 'hidden' });
    assert.equal((await SchoolCampus.findById(campus._id)).address.city, 'Ujjain');
    const search = page.getByPlaceholder(/Search by school name/);
    await search.fill('QA-CONSOLE');
    await search.press('Enter');
    await page.getByText(/1 schools? · Page 1 of 1/).waitFor();
    page.once('dialog', prompt => prompt.accept());
    await row.getByTitle('Deactivate School').click();
    await row.getByTitle('Activate School', { exact: true }).waitFor();
    assert.equal((await SchoolCampus.findById(campus._id)).status, 'inactive');
    await row.getByTitle('Activate School', { exact: true }).click();
    await row.getByTitle('Suspend School').waitFor();
    assert.equal((await SchoolCampus.findById(campus._id)).status, 'active');
    const click = (view, name) => view.getByRole('button', { name, exact: true }).click();
    await row.getByRole('link', { name: lead.schoolName, exact: true }).click();
    await page.getByLabel('Review note').fill('Registration checked against original');
    await click(page, 'Verify school');
    await page.getByText('School verified', { exact: true }).waitFor();
    await page.reload();
    await page.getByText('School verified', { exact: true }).waitFor();
    for (const tab of ['Subscription','Usage','Campuses','Activity','Integrations','Support','Users']) {
      await click(page, tab);
      await page.getByRole('heading', { name: tab, exact: true }).waitFor();
    }
    await page.getByRole('link', { name: 'Manage school administrators' }).click();
    await page.locator('tr').filter({ hasText: lead.email }).waitFor();
    await page.goto(base + '/plans');
    await click(page, 'Edit Console plan');
    await page.getByLabel('Library', { exact: true }).uncheck();
    await page.getByLabel('Max staff', { exact: false }).fill('35');
    await click(page, 'Update Plan');
    await page.getByRole('button', { name: 'Update Plan' }).waitFor({ state: 'hidden' });
    const tier = await Plan.findById(plan.id);
    assert.equal(tier.maxStaff, 35);
    assert.ok(!tier.allowedModules.includes('library'));
    await page.goto(base + '/schools/' + campus.id + '?tab=Settings');
    await page.getByText('Excluded by plan').waitFor();
    assert.ok(await page.getByLabel(/Library/).isDisabled());
    await page.getByLabel('Transport', { exact: true }).uncheck();
    const savedFlags = page.waitForResponse(r => r.url().endsWith('/features') && r.request().method() === 'PATCH');
    await click(page, 'Save module access');
    assert.equal((await savedFlags).status(), 200);
    await page.reload();
    await page.getByLabel('Transport', { exact: true }).waitFor();
    assert.equal(await page.getByLabel('Transport', { exact: true }).isChecked(), false);
    assert.equal((await SchoolCampus.findById(campus.id)).enabledModules.transport, false);
    await click(page, 'Billing');
    await page.getByRole('link', { name: 'Manage subscription and invoices' }).click();
    await click(page, 'Payment orders');
    await page.getByText(/Online checkout is unavailable/).waitFor();
    await page.getByRole('button', { name: /Subscriptions \(/ }).click();
    assert.equal(await page.getByText('Request online payment').count(), 0);
    await click(page, 'Renewals');
    await click(page, 'Check renewals');
    const renewal = page.locator('article').filter({ hasText: lead.schoolName });
    await renewal.getByText(/Automatic request|Reminder only/).waitFor();
    await renewal.locator('summary').click();
    await renewal.getByText(/30 days ·/).waitFor();
    const billingContact = await client(base + '/help');
    await billingContact.locator('input[type=email]').fill(lead.email);
    await billingContact.locator('input[type=password]').fill(password);
    await billingContact.locator('form button[type=submit]').click();
    await billingContact.getByText(/Trial ending/).waitFor();
    if (await billingContact.getByRole('button', { name: 'Request renewal' }).count()) await click(billingContact, 'Request renewal');
    await billingContact.getByText(/Renewal requested/).waitFor();
    await billingContact.close();
    await click(renewal, 'Review subscription');
    await click(page, 'Promotions');
    await click(page, 'New promotion');
    const today = new Date(Date.now() + 19800000).toISOString().slice(0, 10);
    await page.getByLabel('Promotion code', { exact: true }).fill('CONSOLE10');
    await page.getByLabel('Eligible plan').selectOption(plan.id);
    await page.getByLabel('Discount (%)').fill('10');
    await page.getByLabel('Maximum uses').fill('1');
    await page.getByLabel('Last date (IST)').fill(today);
    await click(page, 'Save promotion');
    const offer = page.locator('article').filter({ hasText: 'CONSOLE10' });
    await offer.getByText(/0 reserved/).waitFor();
    await click(offer, 'Edit');
    await page.getByLabel('Maximum uses').fill('2');
    await click(page, 'Save promotion');
    await offer.getByText(/2 maximum/).waitFor();
    await page.reload();
    await click(row, 'Apply code');
    await page.getByLabel('Promotional code', { exact: true }).fill('console10');
    await click(page, 'Reserve discount');
    await row.getByText(/CONSOLE10 · Next/).waitFor();
    await click(row, 'Remove discount');
    await click(page, 'Remove reservation');
    await click(row, 'Apply code');
    await page.getByLabel('Promotional code', { exact: true }).fill('CONSOLE10');
    await click(page, 'Reserve discount');
    await row.getByText(/CONSOLE10 · Next/).waitFor();
    await page.reload();
    await row.getByText(/CONSOLE10 · Next/).waitFor();
    await row.getByText('Record Payment').click();
    assert.equal(await page.getByLabel('Payment amount').inputValue(), '1080');
    await page.getByLabel('Payment reference').fill('QA-BROWSER-INVOICE');
    page.once('dialog', prompt => prompt.accept());
    await click(page, 'Issue Invoice & Activate');
    await page.getByText('Record SaaS Payment').waitFor({ state: 'hidden' });
    const billing = await require('../models/SchoolSubscription').findOne({ school: campus._id });
    assert.equal(billing.invoices.length, 1);
    assert.equal(billing.invoices[0].kind, 'conversion');
    assert.equal(billing.invoices[0].discount.saving, 12000);
    assert.equal(billing.invoices[0].amount, 1080);
    assert.equal(billing.discount, undefined);
    await page.getByRole('button', { name: /Invoices Ledger/ }).click();
    await page.getByText(/CONSOLE10 · Saved/).waitFor();
    await click(page, 'Renewals');
    await page.getByLabel('Renewal status').selectOption('settled');
    await renewal.getByText(billing.invoices[0].invoiceNumber, { exact: true }).waitFor();
    await renewal.getByText(/1,080\.00/).waitFor();
    await click(page, 'Promotions');
    await page.getByLabel('Search promotion codes').fill('console10');
    await offer.getByText(/1 used · 0 reserved/).waitFor();
    page.once('dialog', d => d.accept());
    await click(offer, 'Archive');
    await offer.waitFor({ state: 'hidden' });
    await page.getByLabel('Archived only').check();
    await offer.getByText(/Archived/).waitFor();
    await page.getByRole('button', { name: /Subscriptions \(/ }).click();
    await row.getByRole('button', { name: 'Edit subscription' }).click();
    await page.getByLabel('Grace period in days').fill('3');
    await click(page, 'Save Subscription');
    await page.getByLabel('Grace period in days').waitFor({ state: 'hidden' });
    await row.getByRole('button', { name: 'Cancel subscription' }).click();
    await page.getByLabel('Decision reason').fill('Cancellation requested in writing');
    await click(page, 'Confirm cancellation');
    await row.getByText('cancelled', { exact: true }).waitFor();
    assert.equal(await row.getByText('Record Payment').count(), 0);
    await page.reload();
    await row.getByRole('button', { name: 'Restore subscription' }).click();
    await page.getByLabel('Decision reason').fill('Reopening approved');
    await click(page, 'Confirm restoration');
    await row.getByText('Record Payment').waitFor();
    const reopened = await require('../models/SchoolSubscription').findById(billing.id);
    assert.equal(reopened.invoices.length, 1);
    assert.equal(reopened.gracePeriodDays, 3);
    assert.equal(+reopened.currentPeriodEnd, +billing.currentPeriodEnd);
    await page.goto(base + '/schools/' + campus.id + '?tab=Subscription');
    await page.getByText('Reopening approved').waitFor();
    await page.getByText('Cancellation requested in writing').waitFor();
    await page.goto(base + '/reports?kind=revenue');
    await page.getByLabel('Search report').fill(campus.code);
    await page.getByText(billing.invoices[0].invoiceNumber).waitFor();
    await page.getByText('1 records · Page 1 of 1').waitFor();
    const download = page.waitForEvent('download');
    await click(page, 'Export CSV');
    assert.match(fs.readFileSync(await (await download).path(), 'utf8'), /QA-CONSOLE/);
    await click(page, 'Schedules');
    await click(page, 'New schedule');
    await page.getByLabel('Schedule name').fill('Console collections');
    await page.getByLabel('Repeat', { exact: true }).selectOption('monthly');
    await page.getByLabel('Day of month').fill('31');
    await page.getByLabel('Include', { exact: true }).selectOption('today');
    await click(page, 'Save schedule');
    const scheduleRow = page.locator('article').filter({ hasText: 'Console collections' });
    await scheduleRow.getByText(/Monthly on day 31/).waitFor();
    await page.reload();
    await click(scheduleRow, 'Edit');
    await page.getByLabel('Repeat', { exact: true }).selectOption('weekly');
    await page.getByLabel('Weekday').selectOption('3');
    await click(page, 'Save schedule');
    await scheduleRow.getByText(/Wednesday/).waitFor();
    await click(scheduleRow, 'Pause');
    await scheduleRow.getByText('Paused', { exact: true }).waitFor();
    await click(scheduleRow, 'Resume');
    await scheduleRow.getByText(/Next run/).waitFor();
    await click(scheduleRow, 'Run now');
    const exportRow = page.locator('article').filter({ hasText: 'Console collections' });
    await exportRow.getByText(/ready · 1 records/).waitFor();
    const generated = page.waitForEvent('download');
    await click(exportRow, 'Download CSV');
    assert.match(fs.readFileSync(await (await generated).path(), 'utf8'), /QA-CONSOLE/);
    await click(page, 'Schedules');
    page.once('dialog', prompt => prompt.accept());
    await click(scheduleRow, 'Delete');
    await scheduleRow.waitFor({ state: 'hidden' });
    await click(page, 'Run history');
    await exportRow.getByText(/ready · 1 records/).waitFor();
    await page.goto(base + '/team');
    await click(page, 'Invite employee');
    const agentEmail = 'browser-support@example.org';
    await field('name').fill('Browser Support');
    await field('email').fill(agentEmail);
    await field('department').fill('Customer care');
    await field('designation').fill('Case owner');
    await field('job').selectOption('Support executive');
    await click(page, 'Create invitation');
    const invite = await page.getByLabel('Activation link').inputValue();
    await click(page, 'Close invitation');

    async function client(url) {
      const view = await browser.newPage({ viewport: { width: 390, height: 844 } });
      view.setDefaultTimeout(12000);
      view.on('pageerror', err => errors.push(err.message));
      view.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 130)); });
      view.on('response', res => { if (res.status() >= 400) errors.push(new URL(res.url()).pathname + ' ' + res.status()); });
      await view.route('**/*', route => new URL(route.request().url()).origin === base ?
        route.continue() : route.fulfill({ status: 204 }));
      await view.goto(url);
      return view;
    }
    const signIn = async (view, email, secret) => {
      await view.locator('input[type=email]').fill(email);
      await view.locator('input[type=password]').fill(secret);
      await view.locator('form button[type=submit]').click();
    };
    const support = await client(invite);
    const secret = require('node:crypto').randomBytes(16).toString('hex');
    await support.locator('input[name=password]').fill(secret);
    await support.locator('input[name=repeat]').fill(secret);
    await click(support, 'Activate account');
    await support.getByText('Account activated').waitFor();
    await support.getByRole('link', { name: 'Sign in' }).click();
    await signIn(support, agentEmail, secret);
    await support.waitForURL(base + '/support');
    assert.equal(await support.locator('a[href="/schools"]').count(), 0);
    await support.goto(base + '/schools');
    await support.waitForURL(base + '/support');

    // An isolated order fixture exercises the real signed callback route. No
    // merchant credentials, network checkout or simulated provider API is used.
    const { Order } = require('../models/CompanyOrder');
    const merchant = process.env.COMPANY_RAZORPAY_ACCOUNT_ID;
    const charge = await Order.create({ school: campus.id, subscription: reopened.id, actor: campus.admin,
      plan: plan._id, planName: plan.name, amountPaise: plan.price * 100, version: reopened.updatedAt,
      account: merchant, providerId: 'order_BrowserCheck' });
    const deliver = async status => {
      const body = JSON.stringify({ account_id: merchant, event: 'payment.' + status,
        payload: { payment: { entity: { order_id: charge.providerId, amount: charge.amountPaise, currency: 'INR',
          status, captured: status === 'captured', id: 'pay_Browser' + status } } } });
      const signature = require('node:crypto').createHmac('sha256', process.env.COMPANY_RAZORPAY_WEBHOOK_SECRET).update(body).digest('hex');
      const result = await fetch(target + '/api/platform-admin/public/company-payments', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-event-id': 'browser' + status,
          'x-razorpay-signature': signature }, body
      });
      assert.equal(result.status, 200);
    };
    await deliver('failed');
    const customer = await client(base + '/help');
    await signIn(customer, lead.email, password);
    await customer.getByText(/Last attempt failed/).waitFor();
    await customer.getByText(/Online checkout unavailable/).waitFor();
    await deliver('captured');
    await page.goto(base + '/billing?school=' + campus.id);
    await click(page, 'Payment orders');
    const receipt = await Order.findById(charge.id);
    assert.equal(receipt.status, 'paid');
    await page.getByText(receipt.invoice, { exact: true }).waitFor();
    await customer.reload();
    await click(customer, 'New ticket');
    assert.equal(await customer.getByText(/Last attempt failed/).count(), 0);
    const subject = 'Verify browser invoice';
    await customer.locator('input[name=subject]').fill(subject);
    await customer.locator('textarea[name=message]').fill('Please check our invoice.');
    const uploadBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64');
    await customer.locator('input[name=attachment]').setInputFiles({ name: 'case.png', mimeType: 'image/png', buffer: uploadBytes });
    await click(customer, 'Create ticket');
    await customer.getByRole('heading', { name: subject }).waitFor();
    const Case = require('../models/CompanyTicket');
    const item = await Case.findOne({ subject, school: campus._id });
    assert.ok(item);
    const caseDownload = customer.waitForEvent('download');
    await click(customer, 'case.png');
    assert.deepEqual(fs.readFileSync(await (await caseDownload).path()), uploadBytes);
    await page.goto(base + '/schools/' + campus.id + '?tab=Usage');
    await page.getByText('1 stored file · ' + uploadBytes.length + ' bytes allocated', { exact: false }).waitFor();
    await page.reload();
    assert.equal(await page.getByLabel('Allocated file storage').getAttribute('value'), String(uploadBytes.length));
    await page.goto(base + '/schools/' + campus.id + '?tab=Support');
    await page.getByRole('link', { name: subject }).click();
    await page.getByRole('heading', { name: subject }).waitFor();
    const pick = view => view.getByRole('button', { name: new RegExp(subject) }).click();
    const agent = await User.findOne({ email: agentEmail });
    await page.getByLabel('Assign to').selectOption(agent.id);
    await page.getByText('Assigned to Browser Support', { exact: true }).waitFor();
    await click(support, 'Refresh');
    await pick(support);
    await support.locator('textarea[name=message]').fill('Private verification note');
    await support.getByLabel('Message visibility').selectOption('note');
    await click(support, 'Send message');
    await support.getByText('Private verification note', { exact: true }).waitFor();
    await support.locator('textarea[name=message]').fill('Invoice payment confirmed');
    await click(support, 'Send message');
    await support.getByText('Invoice payment confirmed', { exact: true }).waitFor();
    await support.getByLabel('Ticket status').selectOption('resolved');
    await support.getByText('Status changed to resolved').waitFor();
    await click(customer, 'Refresh');
    await customer.getByText('Invoice payment confirmed').waitFor();
    assert.equal(await customer.getByText('Private verification note').count(), 0);
    await click(customer, '5 ★');
    await customer.getByText('Rated 5 out of 5').waitFor();
    assert.equal((await Case.findById(item._id)).rating, 5);
    assert.equal(await customer.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
    await page.goto(base + '/team');
    page.once('dialog', prompt => prompt.accept());
    await page.locator('article').filter({ hasText: agentEmail }).getByRole('button', { name: 'Deactivate' }).click();
    await page.getByText(/· inactive/).first().waitFor();
    assert.equal((await User.findById(agent.id)).isActive, false);
    assert.deepEqual(errors, []);
  });

test('platform console links a branch and activates, transfers and reassigns campus administrators',
  { skip: !enabled, timeout: 90000 }, async t => {
    const db = new URL(process.env.MONGODB_URI);
    assert.equal(db.hostname, '127.0.0.1');
    assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
    const root = path.resolve(__dirname, '../../platform-admin');
    const target = 'http://127.0.0.1:' + process.env.PORT;
    const { preview } = await import('../../frontend/node_modules/vite/dist/node/index.js');
    const server = await preview({ root, configFile: false, logLevel: 'error',
      preview: { port: 0, host: '127.0.0.1', proxy: { '/api': { target } } } });
    t.after(() => server.httpServer.close());
    const base = 'http://127.0.0.1:' + server.httpServer.address().port;
    const browser = await chromium.launch({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }), headless: true
    });
    t.after(() => browser.close());
    await mongoose.connect(db.href);
    t.after(() => mongoose.disconnect());
    const password = require('node:crypto').randomBytes(18).toString('hex');
    const owner = await User.create({ name: 'Campus owner', email: 'campus.owner@example.org', role: 'super_admin', password });
    const school = code => SchoolCampus.create({ name: code + ' School', code,
      address: { city: 'Indore', street: 'Main', state: 'MP', pincode: '452001' },
      owner: { name: code, mobile: '9333311111', email: code + '@example.org' } });
    const main = await school('UI-MAIN');
    const child = await school('UI-BRANCH');
    const initial = await User.create({ name: 'Outgoing officer', email: 'outgoing.campus@example.org',
      password, franchise: main.id, role: 'school_admin' });
    main.admin = initial._id;
    await main.save();
    const plan = await require('../models/SubscriptionPlan').create({ name: 'Two campuses', code: 'UI-GROUP', maxCampuses: 2, price: 700, allowedModules: ['library'] });
    await require('../models/SchoolSubscription').create({ school: main.id, plan: plan.id, status: 'active' });
    const errors = [];
    t.after(() => console.log('Campus browser errors', errors));
    const open = async url => {
      const tab = await browser.newPage();
      tab.setDefaultTimeout(10000);
      tab.on('pageerror', e => errors.push(e.message));
      tab.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 100)); });
      tab.on('response', r => { if (r.status() >= 400) errors.push(new URL(r.url()).pathname + ' ' + r.status()); });
      await tab.route('**/*', route => new URL(route.request().url()).origin === base ? route.continue() : route.abort());
      await tab.goto(url);
      return tab;
    };
    const page = await open(base + '/login');
    const click = (name, tab = page) => tab.getByRole('button', { name, exact: true }).click();
    await page.getByPlaceholder('Platform administrator email').fill(owner.email);
    await page.getByPlaceholder('Enter your platform password').fill(password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(base + '/');
    await page.goto(base + '/schools/' + main.id + '?tab=Campuses');
    await page.getByLabel('Existing school code').fill(child.code);
    await click('Find campus');
    await click('Link branch');
    await page.locator('strong').filter({ hasText: /^Campus linked$/ }).waitFor();
    await page.reload();
    await page.getByText('Campus group · 2 of 2 in use').waitFor();
    await page.getByRole('link', { name: 'UI-BRANCH School · UI-BRANCH' }).click();
    await page.getByText('Open the main campus to link or detach branches.').waitFor();
    await click('Settings');
    await page.getByLabel('Transport', { exact: true }).uncheck();
    const saved = page.waitForResponse(r => r.url().endsWith('/features') && r.request().method() === 'PATCH');
    await click('Save module access');
    assert.equal((await saved).status(), 200);
    assert.equal((await SchoolCampus.findById(child.id)).enabledModules.transport, false);
    assert.equal((await SchoolCampus.findById(main.id)).enabledModules.transport, true);
    await page.goto(base + '/schools/' + main.id + '?tab=Users');
    const privateLink = page.getByLabel('Private activation link');
    async function activate(email) {
      await page.getByLabel('New login email').fill(email);
      await click('Create private invitation');
      const link = await privateLink.inputValue();
      assert.ok(link.startsWith(base + '/school-invite#'));
      const tab = await open(link);
      await tab.getByLabel('New password', { exact: true }).fill(password);
      await tab.getByLabel('Confirm password').fill(password);
      await click('Activate account', tab);
      await tab.getByText('Account activated').waitFor();
      assert.equal(tab.url(), base + '/school-invite');
      await tab.close();
      const login = await fetch(target + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: email, password }) });
      assert.equal(login.status, 200);
      await page.reload();
      return User.findOne({ email });
    }
    await page.getByLabel('Administrator name').fill('Incoming officer');
    const incoming = await activate('incoming.campus@example.org');
    await page.getByLabel('New primary administrator').selectOption(incoming.id);
    await page.getByLabel('Keep the previous administrator active').check();
    page.once('dialog', d => d.accept());
    await click('Transfer primary access');
    await page.getByText('Primary administrator changed', { exact: true }).waitFor();
    assert.equal(String((await SchoolCampus.findById(main.id)).admin), incoming.id);
    assert.equal((await User.findById(initial.id)).isActive, true);
    await page.getByLabel('Assignment', { exact: true }).selectOption(initial.id);
    await page.getByLabel('Destination campus').selectOption(child.id);
    const moved = await activate('moved.campus@example.org');
    assert.equal(String(moved.franchise), child.id);
    assert.equal((await User.findById(initial.id)).isActive, false);
    await page.getByText('Administrator reassigned', { exact: true }).waitFor();
    await click('Campuses');
    page.once('dialog', d => d.accept());
    await click('Detach branch');
    await page.locator('strong').filter({ hasText: /^Campus detached$/ }).waitFor();
    await page.reload();
    await page.getByText('Campus group · 1 of 2 in use').waitFor();
    await click('Subscription');
    await page.getByLabel('Fees and receipts', { exact: true }).check();
    await page.getByLabel('Fees and receipts price in INR').fill('99.25');
    await page.getByLabel('Agreement reference or reason').fill('Signed module agreement');
    await page.getByText(/Next invoice .*799.25/).waitFor();
    await click('Save add-ons');
    await page.getByText('Signed module agreement', { exact: true }).waitFor();
    await page.reload();
    assert.equal(await page.getByLabel('Fees and receipts price in INR').inputValue(), '99.25');
    await page.getByRole('link', { name: 'Manage subscription and invoices' }).click();
    const mainRow = page.locator('tr').filter({ hasText: main.name });
    await mainRow.getByText('Record Payment').click();
    assert.equal(await page.getByLabel('Payment amount').inputValue(), '799.25');
    await page.getByLabel('Payment reference').fill('QA-ADDON-BROWSER');
    page.once('dialog', d => d.accept());
    await click('Issue Invoice & Activate');
    await page.getByText('Record SaaS Payment').waitFor({ state: 'hidden' });
    const subscription = await require('../models/SchoolSubscription').findOne({ school: main.id });
    assert.equal(subscription.invoices[0].addOns[0].amountPaise, 9925);
    await page.goto(base + '/schools/' + main.id + '?tab=Subscription');
    await page.getByText(/Fees and receipts · Paid from/).waitFor();
    await page.getByLabel('Fees and receipts', { exact: true }).uncheck();
    await page.getByLabel('Agreement reference or reason').fill('Remove at renewal');
    await click('Save add-ons');
    await page.getByText('Remove at renewal', { exact: true }).waitFor();
    await page.getByText(/Next invoice .*700.00/).waitFor();
    await page.getByText(/Fees and receipts · Paid from/).waitFor();
    assert.deepEqual(errors, []);
  });
