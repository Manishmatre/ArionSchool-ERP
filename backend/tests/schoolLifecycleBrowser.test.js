const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const SchoolCampus = require('../models/SchoolCampus');
const User = require('../models/User');

const enabled = process.env.ARION_ISOLATED_TEST === '1' && process.env.ARION_BROWSER_TEST === '1';

test('school production UI carries enquiry, CSV registration, transfer and promotion through year close',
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
    const email = 'progress-owner@example.com';
    const campus = await SchoolCampus.create({
      name: 'Progress QA', code: 'LIFEUI', owner: { name: 'Browser Owner', email, mobile: '9988776673' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
    });
    const password = 'LocalOnly!Browser28';
    await User.create({
      name: 'Dr. Browser Owner', role: 'school_admin', email, password, franchise: campus._id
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
    await page.goto(base + '/login');
    await page.getByPlaceholder('Enter email or mobile').fill(email);
    await page.getByPlaceholder('Enter password', { exact: true }).fill(password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL(base + '/school/dashboard');
    await page.locator('a[href="/school/admissions"]').first().click();
    await button('Enquiries').click();
    await button('New enquiry').click();
    for (const [key, value] of Object.entries({ name: 'School Learner', email: 'school-learner@example.org',
      mobile: '9182736450', city: 'Pune', state: 'MH' })) await field(key).fill(value);
    await label('Requested class').selectOption(from.id);
    await button('Save enquiry').click();
    await button('Edit').click();
    await field('note').fill('Documents checked');
    await label('Stage').selectOption('interested');
    await ack('/admissions/enquiries/' + (await Enquiry.findOne({ franchise })).id, 'PUT', () => button('Save enquiry').click());
    await page.getByText('Activity (1)', { exact: true }).waitFor();
    await button('Start application').click();
    const row = page.locator('tr').filter({ hasText: 'School Learner' });
    await row.getByRole('button', { name: 'Enroll', exact: true }).waitFor();
    const application = await Admission.findOne({ franchise });
    await ack('/admissions/' + application.id, 'PUT', () => row.locator('select').first().selectOption('approved'));
    await row.getByRole('button', { name: 'Enroll', exact: true }).click();
    await page.locator('select[name=sectionId]').selectOption(a.id);
    await field('rollNumber').fill('07');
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
      buffer: Buffer.from('firstName,lastName,email,mobile,admissionNumber,rollNumber\r\nImported,Child,import-ui@example.org,,,08\r\n') });
    await button('Preview import').click();
    await button('Confirm import').waitFor();
    assert.equal(await Student.countDocuments({ franchise }), 1);
    await button('Confirm import').click();
    await page.getByText('Students imported', { exact: true }).waitFor();
    await button('Done').click();
    await page.reload();
    const imported = page.locator('tr').filter({ hasText: 'Imported Child' });
    await imported.getByTitle('Enrollment history').click();
    await label('Close enrollment').selectOption('transferred');
    await field('targetSchool').fill('Destination School');
    await field('tcNumber').fill('LIFE-TC-01');
    await field('reason').fill('Moved');
    await button('Confirm exit').click();
    await page.getByText(/Destination School.*LIFE-TC-01/).first().waitFor();
    assert.equal(await Student.countDocuments({ franchise, status: 'transferred' }), 1);
    await page.keyboard.press('Escape');
    await page.goto(base + '/school/examinations');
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
    await button('Load Students Roster').click();
    await label('Theory for School Learner').waitFor();
    await label('Theory maximum').fill('80');
    await label('Theory for School Learner').fill('67');
    await label('Practical for School Learner').fill('18');
    await page.getByPlaceholder('Optional remarks').fill('Strong reasoning');
    await ack('/marks/bulk', 'POST', () => button('Save marks').click());
    await page.reload();
    await button('Approve & publish').click();
    await page.getByText('PUBLISHED', { exact: true }).waitFor();
    const report = async () => {
      await button('CCE Report Cards').click();
      await page.getByPlaceholder('Search by student name or admission number...').fill('Learner');
      await page.getByText(/Generate Card/).first().click();
      await page.getByText('85%', { exact: true }).first().waitFor();
      await page.getByText('Class One A', { exact: true }).waitFor();
      await page.getByText('Mathematics — Strong reasoning', { exact: true }).waitFor();
      await page.emulateMedia({ media: 'print' });
      assert.ok(await page.locator('#school-report').isVisible());
      assert.ok((await page.pdf({ format: 'A4' })).length > 1000);
      await page.emulateMedia({ media: 'screen' });
    };
    await report();
    await page.locator('a[href="/school/student-promotion"]').first().click();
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
    await page.getByPlaceholder(/Search student by name/).fill(student.admissionNumber);
    await imported.waitFor({ state: 'hidden' });
    await row.getByTitle('Enrollment history').click();
    await page.getByText(/Class Two.*Roll 22/).first().waitFor();
    await page.goto(base + '/school/examinations');
    await report();
    assert.deepEqual(errors, []);
  });
