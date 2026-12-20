const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const SchoolCampus = require('../models/SchoolCampus');
const User = require('../models/User');

const enabled = process.env.ARION_ISOLATED_TEST === '1' && process.env.ARION_BROWSER_TEST === '1';

async function assertFits(page, step) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const boxes = [document.documentElement, ...document.querySelectorAll(
      '.school-home header, .erp-navbar, .erp-section-bar, .erp-actions, main, .erp-modal-body, dialog[open], .erp-records, .home-preview, .demo-card, .demo-tabs, .demo-marks'
    )];
    return boxes.filter(el => el.scrollWidth > el.clientWidth + 1)
      .map(el => [el.className || el.tagName, el.scrollWidth, el.clientWidth]);
  });
  assert.deepEqual(overflow, [], step + ' must fit ' + page.viewportSize().width + 'px');
}

async function checkSmallScreens(page, base, button) {
  await page.goto(base + '/');
  const header = page.locator('.school-home header');
  await header.waitFor();
  await header.getByText('ArionSchool ERP', { exact: true }).waitFor();
  await header.getByText('by ArionexTech', { exact: true }).waitFor();
  await header.locator('img').first().evaluate(el => el.decode());
  for (const width of [320, 360, 390, 501, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 740 });
    await assertFits(page, 'Homepage');
    assert.equal(await header.locator('a[href="/login"]:visible').count(), 1);
    assert.equal(await button('Open navigation').isVisible(), width < 1280);
    const logo = await header.locator('a[href="/"] img').boundingBox();
    assert.ok(logo.width >= 16 && logo.height >= 16, 'Logo should not collapse');
    if (width < 640) assert.ok((await header.boundingBox()).height < 90, 'Phone header should fit one row');
  }
  await page.setViewportSize({ width: 320, height: 568 });
  await button('Open navigation').tap();
  await page.locator('#site-menu a[href="#preview"]').tap();
  await page.locator('#site-menu').waitFor({ state: 'hidden' });
  const preview = page.locator('#preview');
  const tabs = preview.locator('button[aria-pressed]');
  const amount = preview.locator('.demo-balance strong');
  assert.equal(await amount.innerText(), '₹22,000');
  await preview.getByRole('checkbox', { name: 'Tuition fee' }).uncheck();
  assert.equal(await amount.innerText(), '₹7,500');
  await preview.getByRole('combobox', { name: 'Payment method' }).selectOption('Cash');
  await button('Preview receipt').tap();
  await preview.getByText('Sample fee receipt').waitFor();
  assert.equal(await preview.getByText('Tuition fee').count(), 0);
  assert.equal(await preview.getByText('Cash').count(), 1);
  assert.equal(await amount.innerText(), '₹7,500');
  await assertFits(page, 'Sample receipt');
  await button('Edit selection').tap();
  assert.equal(await preview.locator('input:checked').count(), 3);
  for (const box of await preview.getByRole('checkbox').all()) await box.uncheck();
  assert.equal(await amount.innerText(), '₹0');
  assert.ok(await button('Preview receipt').isDisabled());
  assert.equal(await tabs.count(), 5);
  for (const tab of await tabs.all()) {
    await tab.tap();
    assert.equal(await tab.getAttribute('aria-pressed'), 'true');
    assert.equal(await preview.locator('.demo-card').first().evaluate(el =>
      getComputedStyle(el).backgroundColor), 'rgb(255, 255, 255)');
    if (await tab.innerText() === 'Exam seating') {
      await preview.getByRole('combobox', { name: 'Exam hall' }).selectOption('4');
      assert.equal(await preview.locator('.demo-seat').count(), 12);
      assert.match(await preview.locator('.demo-seat').first().innerText(), /Roll 1007/);
    }
    if (await tab.innerText() === 'Teacher AI') {
      await preview.getByText('Show answer').tap();
      assert.ok(await preview.locator('details[open]').isVisible());
    }
    await assertFits(page, 'Product preview');
  }
  await button('Open navigation').tap();
  await page.locator('#site-menu button').tap();
  const dialog = page.getByRole('dialog', { name: 'Book a school demo' });
  await dialog.waitFor();
  for (const [width, height] of [[320, 568], [740, 320]]) {
    await page.setViewportSize({ width, height });
    await dialog.locator('button[type=submit]').scrollIntoViewIfNeeded();
    await assertFits(page, 'Demo form');
    const box = await dialog.locator('button[type=submit]').boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= height + 1, 'Demo submit must be reachable');
  }
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 360, height: 740 });
  await header.locator('a[href="/login"]').tap();
  await page.getByPlaceholder('Enter email or mobile').waitFor();
  await assertFits(page, 'Login');
}

for (const mobile of [false, true]) {
  test((mobile ? 'phone' : 'desktop') + ' school production UI carries enquiry, CSV registration, transfer and promotion through year close',
  { skip: !enabled, timeout: 150000 }, async (t) => {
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
    const email = mobile ? 'phone-owner@example.com' : 'progress-owner@example.com';
    const campus = await SchoolCampus.create({
      name: mobile ? 'Phone QA' : 'Progress QA', code: mobile ? 'LIFEPH' : 'LIFEUI', owner: { name: 'Browser Owner', email, mobile: mobile ? '9988776674' : '9988776673' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
    });
    const password = 'LocalOnly!Browser28';
    await User.create({
      name: 'Dr. Browser Owner', role: 'school_admin', email, password, franchise: campus._id
    });
    const page = await browser.newPage(mobile ? {
      viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true
    } : {});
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
    const Year = require('../models/AcademicSession');
    const Grade = require('../models/SchoolClass');
    const Section = require('../models/Section');
    const Student = require('../models/Student');
    const Enrollment = require('../models/StudentEnrollment');
    const Enquiry = require('../models/Enquiry');
    const Admission = require('../models/Admission');
    const franchise = campus._id;
    const year = await Year.create({ franchise, sessionName: 'Start year', startDate: '2026-04-01', endDate: '2027-03-31', isCurrent: true });
    const next = await Year.create({ franchise, sessionName: 'Next year', startDate: '2027-04-01', endDate: '2028-03-31', status: 'upcoming' });
    await SchoolCampus.updateOne({ _id: franchise }, { academicSession: year.id });
    const from = await Grade.create({ franchise, name: 'Class One', code: 'G1', order: 1 });
    const to = await Grade.create({ franchise, name: 'Class Two', code: 'G2', order: 2 });
    const a = await Section.create({ franchise, name: 'A', capacity: 2, schoolClass: from.id });
    const b = await Section.create({ franchise, name: 'B', capacity: 2, schoolClass: to.id });
    const subject = await require('../models/Subject').create({ franchise, name: 'Mathematics', code: 'MATH', schoolClasses: [from.id] });
    const button = name => page.getByRole('button', { name, exact: true });
    const field = name => page.locator('input[name="' + name + '"]');
    const label = name => page.getByLabel(name);
    const ack = async (path, method, action) => {
      const [result] = await Promise.all([page.waitForResponse(res => res.request().method() === method &&
        new URL(res.url()).pathname.endsWith(path)), action()]);
      assert.ok(result.ok(), path + ' ' + result.status());
    };
    page.on('dialog', dialog => dialog.accept());
    if (mobile) await checkSmallScreens(page, base, button);
    else await page.goto(base + '/login');
    await page.getByPlaceholder('Enter email or mobile').fill(email);
    await page.getByPlaceholder('Enter password', { exact: true }).fill(password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(base + '/school/dashboard');
    if (mobile) {
      await button('Scroll sections right').tap();
      await page.waitForFunction(() => document.querySelector('.erp-section-bar .erp-tabs').scrollLeft > 0);
      await button('Scroll sections left').tap();
      await button('Open search').tap();
      await page.getByLabel('Search portal').waitFor();
      await assertFits(page, 'Phone search');
      await page.keyboard.press('Escape');
      await button('Account menu').tap();
      await assertFits(page, 'Account menu');
      await page.keyboard.press('Escape');
      await button('Open sidebar').tap();
      await button('Close sidebar').tap();
      await button('Open sidebar').tap();
    }
    await page.locator('#erp-sidebar a[href="/school/admissions"]').first().click();
    if (mobile) await page.locator('#erp-sidebar').waitFor({ state: 'hidden' });
    await button('Enquiries').click();
    await button('New enquiry').click();
    for (const [key, value] of Object.entries({ name: 'School Learner', email: mobile ? 'phone-learner@example.org' : 'school-learner@example.org',
      mobile: mobile ? '9182736451' : '9182736450', city: 'Pune', state: 'MH' })) await field(key).fill(value);
    await label('Requested class').selectOption(from.id);
    await assertFits(page, 'Enquiry form');
    await button('Save enquiry').click();
    await button('Edit').click();
    await field('note').fill('Documents checked');
    await label('Stage').selectOption('interested');
    await ack('/admissions/enquiries/' + (await Enquiry.findOne({ franchise })).id, 'PUT', () => button('Save enquiry').click());
    await page.getByText('Activity (1)', { exact: true }).waitFor();
    await button('Start application').click();
    const row = page.locator('tr').filter({ hasText: 'School Learner' });
    await row.getByRole('button', { name: 'Enroll', exact: true }).waitFor();
    await assertFits(page, 'Applications');
    const application = await Admission.findOne({ franchise });
    await ack('/admissions/' + application.id, 'PUT', () => row.locator('select').first().selectOption('approved'));
    await row.getByRole('button', { name: 'Enroll', exact: true }).click();
    await page.locator('select[name=sectionId]').selectOption(a.id);
    await field('rollNumber').fill('07');
    await assertFits(page, 'Enrollment');
    await button('Confirm & Enroll Student').click();
    await page.getByText('Student Successfully Enrolled!', { exact: true }).waitFor();
    await button('Done').click();
    const lead = await Enquiry.findOne({ franchise });
    assert.equal(lead.status, 'converted');
    assert.equal(lead.followUps[0].notes, 'Documents checked');
    const student = await Student.findById(lead.convertedToStudent);
    assert.equal(student.rollNumber, '07');
    await page.goto(base + '/school/students');
    await button('Import CSV').click();
    await label('Import year').selectOption(year.id);
    await label('Import class').selectOption(from.id);
    await label('Import section').selectOption(a.id);
    await label('Student CSV').setInputFiles({ name: 'students.csv', mimeType: 'text/csv',
      buffer: Buffer.from('firstName,lastName,email,mobile,admissionNumber,rollNumber\r\nImported,Child,' + (mobile ? 'import-phone' : 'import-ui') + '@example.org,,,08\r\n') });
    await button('Preview import').click();
    await button('Confirm import').waitFor();
    await assertFits(page, 'CSV preview');
    assert.equal(await Student.countDocuments({ franchise }), 1);
    await button('Confirm import').click();
    await page.getByText('Students imported', { exact: true }).waitFor();
    await button('Done').click();
    await page.reload();
    const imported = page.locator('tr').filter({ hasText: 'Imported Child' });
    await assertFits(page, 'Students');
    await imported.getByTitle('Enrollment history').click();
    await label('Close enrollment').selectOption('transferred');
    await field('targetSchool').fill('Destination School');
    await field('tcNumber').fill('LIFE-TC-01');
    await field('reason').fill('Moved');
    await assertFits(page, 'Transfer');
    await button('Confirm exit').click();
    await page.getByText(/Destination School.*LIFE-TC-01/).first().waitFor();
    assert.equal(await Student.countDocuments({ franchise, status: 'transferred' }), 1);
    await page.keyboard.press('Escape');
    await page.goto(base + '/school/examinations');
    await assertFits(page, 'Exams');
    await button('Create Examination').click();
    await page.getByPlaceholder(/Mid-Term Examination/).fill('Annual review');
    await label('Exam year').selectOption(year.id);
    await label('Exam start').fill('2027-03-01');
    await label('Exam end').fill('2027-03-10');
    await ack('/school-exams', 'POST', () => button('Save exam schedule').click());
    await page.getByText('Annual review', { exact: true }).waitFor();
    await button('Print Admit Cards').click();
    await button('Print Admit Cards (1)').waitFor();
    assert.equal(await page.getByText(/CENTRAL EXAMINATION BOARD|09:30 AM - 12:30 PM/).count(), 0);
    await button('Close').last().click();
    await button('Marks Entry & Grading').click();
    await label('Marks class').selectOption(from.id);
    await label('Marks section').selectOption(a.id);
    await label('Marks subject').selectOption(subject.id);
    await assertFits(page, 'Marks toolbar');
    await button('Load Students Roster').click();
    await label('Theory for School Learner').waitFor();
    await label('Theory maximum').fill('80');
    await label('Theory for School Learner').fill('67');
    await label('Practical for School Learner').fill('18');
    await page.getByPlaceholder('Optional remarks').fill('Strong reasoning');
    await assertFits(page, 'Marks');
    await ack('/marks/bulk', 'POST', () => button('Save marks').click());
    await page.reload();
    await button('Approve & publish').click();
    await page.getByText('PUBLISHED', { exact: true }).waitFor();
    const report = async () => {
      await button('CCE Report Cards').click();
      await page.getByLabel('Search by student name or admission number').fill('Learner');
      await page.getByText(/Generate Card/).first().click();
      await page.getByText('85%', { exact: true }).first().waitFor();
      await assertFits(page, 'Report card');
      await page.getByText('Class One A', { exact: true }).waitFor();
      await page.getByText('Mathematics — Strong reasoning', { exact: true }).waitFor();
      await page.emulateMedia({ media: 'print' });
      assert.ok(await page.locator('#school-report').isVisible());
      assert.ok((await page.pdf({ format: 'A4' })).length > 1000);
      await page.emulateMedia({ media: 'screen' });
    };
    await report();
    if (mobile) await button('Open sidebar').tap();
    await page.locator('#erp-sidebar a[href="/school/student-promotion"]').first().click();
    await label('Source class').selectOption(from.id);
    await label('Source section').selectOption(a.id);
    await label('Promotion class').selectOption(to.id);
    await button('Load roster').click();
    await label('Decision for School Learner').waitFor();
    await page.getByText(/85\/100.*85% A2/).first().waitFor();
    assert.equal(await button('Close Start year and start Next year').isDisabled(), true);
    assert.equal(await label('Decision for Imported Child').count(), 0);
    await label('Decision for School Learner').selectOption('promoted');
    await label('Next roll for School Learner').fill('22');
    await assertFits(page, 'Promotion');
    await button('Save decisions (1)').click();
    await page.getByText('Promotion history (1)').waitFor();
    await button('Close Start year and start Next year').click();
    await page.getByText(/is now current/).waitFor();
    await page.reload();
    await page.locator('summary').filter({ hasText: 'Start year' }).click();
    await page.getByText('promoted Class Two B 22', { exact: true }).waitFor();
    assert.equal((await Year.findById(year.id)).status, 'completed');
    assert.equal((await Year.findById(next.id)).isCurrent, true);
    const current = await Enrollment.findOne({ student: student.id, status: 'active' });
    assert.equal(current.rollNumber, '22');
    assert.equal(String(current.section), b.id);
    await page.goto(base + '/school/students');
    await page.getByLabel('Find student by name, roll or admission number').fill(student.admissionNumber);
    await imported.waitFor({ state: 'hidden' });
    await row.getByTitle('Enrollment history').click();
    await page.getByText(/Class Two.*Roll 22/).first().waitFor();
    await page.goto(base + '/school/examinations');
    await report();
    if (mobile) {
      await page.setViewportSize({ width: 320, height: 640 });
      for (const [path, control] of [
        ['discipline', 'Log Incident / Merit'], ['events-calendar', 'Add School Event'],
        ['leaves', 'Apply for Leave'], ['shifts', 'Apply for Leave']
      ]) {
        await page.goto(base + '/school/' + path);
        await button(control).waitFor();
        await assertFits(page, path);
        await button(control).tap();
        await page.getByRole('dialog').waitFor();
        await assertFits(page, path + ' dialog');
        await page.getByRole('dialog').locator('button[type=submit]').scrollIntoViewIfNeeded();
        await button('Close dialog').tap();
        await page.getByRole('dialog').waitFor({ state: 'hidden' });
      }
      await ack('/courses/franchise', 'GET', () => page.goto(base + '/school/courses'));
      await assertFits(page, 'Courses');
    }
    assert.deepEqual(errors, []);
  });
}
