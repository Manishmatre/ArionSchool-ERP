const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const crypto = require('node:crypto');
const User = require('../models/User');
const SchoolCampus = require('../models/SchoolCampus');
const Student = require('../models/Student');

const enabled = process.env.ARION_ISOLATED_TEST === '1' && process.env.ARION_BROWSER_TEST === '1';

test('school auth pages support registration, sign-in, recovery and single-use links',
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

    const email = 'auth' + crypto.randomUUID() + '@example.com';
    const mobile = '9' + crypto.randomInt(100000000, 1000000000);
    const password = crypto.randomUUID();
    const newPassword = crypto.randomUUID();
    const errors = [];
    let campus, student;
    const open = async url => {
      const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('response', response => {
        const path = new URL(response.url()).pathname;
        if (response.status() >= 400 && !/^\/api\/auth\/(login|reset-password\/)/.test(path)) {
          errors.push(path + ' ' + response.status());
        }
      });
      // Deny third-party services in this run, including the Google SDK.
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === base || ['blob:', 'data:'].includes(url.protocol)) return route.continue();
        return route.fulfill({ status: 204 });
      });
      await page.goto(base + url);
      return page;
    };
    const submit = page => page.locator('form button[type=submit]').click();
    const checkLayout = async page => {
      await page.locator('.auth-panel').waitFor();
      for (const width of [320, 390, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(() =>
          [document.documentElement, ...document.querySelectorAll('.auth-panel, .auth-body, .auth-form')]
            .some(el => el.scrollWidth > el.clientWidth + 1));
        assert.equal(overflow, false, 'Form fits at ' + width);
      }
      await page.setViewportSize({ width: 360, height: 740 });
    };
    const register = async (role, address) => {
      const page = await open('/login');
      await page.getByRole('link', { name: 'Create an account' }).click();
      await checkLayout(page);
      await page.getByText(role, { exact: true }).click();
      await page.getByLabel('Full name').fill('Browser Test');
      await page.getByLabel('Email').fill(address);
      if (role === 'Student') await page.getByLabel('Mobile (optional)').fill(mobile);
      await page.getByLabel('Password', { exact: true }).fill(password);
      await page.getByLabel('Confirm password').fill(password);
      await submit(page);
      await page.waitForURL(base + '/' + role.toLowerCase() + '/dashboard');
      await page.getByRole('heading', { name: role === 'Student' ? 'Your account is ready' : 'No linked students found' }).waitFor();
      await page.waitForLoadState('networkidle');
      assert.equal((await User.findOne({ email: address })).role, role.toLowerCase());
      await page.close();
    };
    try {
      const page = await open('/login');
      await checkLayout(page);
      await page.getByRole('button', { name: 'Retry Google sign-in' }).click();
      await page.getByRole('button', { name: 'Retry Google sign-in' }).waitFor();
      await submit(page);
      assert.equal(await page.locator('[aria-invalid=true]').count(), 2);
      await page.getByRole('button', { name: 'Show password' }).click();
      assert.equal(await page.getByLabel('Password', { exact: true }).getAttribute('type'), 'text');
      await page.getByRole('button', { name: 'Hide password' }).click();
      await page.getByText('Forgot password?').click();
      await checkLayout(page);
      // An unknown address exercises the privacy-preserving response without sending mail.
      await page.getByLabel('Email address').fill(email);
      await submit(page);
      await page.getByText('Check your inbox').waitFor();
      await page.getByText('Try another email').click();
      await page.getByText('Back to sign in').click();
      await register('Student', email);
      await register('Parent', 'parent' + email);

      // Simulate delivery of a valid reset link in the disposable database only.
      const token = crypto.randomBytes(32).toString('hex');
      await User.updateOne({ email }, { $set: {
        resetPasswordToken: crypto.createHash('sha256').update(token).digest('hex'),
        resetPasswordExpire: new Date(Date.now() + 300000)
      } });
      const reset = async confirmation => {
        await page.getByLabel('New password', { exact: true }).fill(newPassword);
        await page.getByLabel('Confirm password').fill(confirmation);
        await submit(page);
      };
      await page.goto(base + '/reset-password/' + token);
      await checkLayout(page);
      await reset(password);
      await page.getByText('Passwords do not match.').waitFor();
      await reset(newPassword);
      await page.getByText('Password updated', { exact: true }).waitFor();
      assert.ok(!await page.evaluate(() => localStorage.getItem('token')));
      await page.reload();
      await reset(newPassword);
      await page.getByText('Request a new link').click();
      await page.getByText('Back to sign in').click();
      await page.getByPlaceholder('Enter email or mobile').fill(email);
      await page.getByPlaceholder('Enter password', { exact: true }).fill(password);
      await submit(page);
      await page.getByText('Invalid credentials', { exact: true }).waitFor();
      await page.getByPlaceholder('Enter email or mobile').fill(mobile);
      await page.getByPlaceholder('Enter password', { exact: true }).fill(newPassword);
      await submit(page);
      await page.waitForURL(base + '/student/dashboard');
      await page.waitForLoadState('networkidle');
      await page.reload();
      await page.waitForLoadState('networkidle');
      assert.equal(page.url(), base + '/student/dashboard');
      await page.getByRole('heading', { name: 'Your account is ready' }).waitFor();

      // A newly registered student may be linked by the school after sign-in.
      campus = await SchoolCampus.create({
        name: 'QA school', code: 'AUTHQA',
        owner: { name: 'School Office', email: 'office@example.org', mobile: '9988776671' },
        address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' }
      });
      student = await Student.create({
        user: (await User.findOne({ email }))._id, studentId: 'IT-AUTH', enrollmentNumber: 'ENR-AUTH',
        franchise: campus._id, personalInfo: { firstName: 'Browser', lastName: 'Test' }, contactInfo: { email }
      });
      const ready = page.waitForResponse(response =>
        new URL(response.url()).pathname === '/api/students/' + student.id + '/dashboard');
      await page.getByRole('button', { name: 'Check again' }).click();
      assert.equal((await ready).status(), 200);
      await page.waitForLoadState('networkidle');
      assert.equal(await page.getByRole('heading', { name: 'Your account is ready' }).count(), 0);
      assert.deepEqual(errors, []);
      await page.close();
    } finally {
      if (student) await Student.deleteOne({ _id: student._id });
      if (campus) await SchoolCampus.deleteOne({ _id: campus._id });
      await User.deleteMany({ email: { $in: [email, 'parent' + email] } });
    }
  });
