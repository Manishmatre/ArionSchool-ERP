// Real menu navigation in the built clients with internal isolated-check.js fixtures.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const path = require('node:path');
const mongoose = require('mongoose');
const User = require('../models/User');

test('portal menu links retain their own navigation after a real click', {timeout: 600000}, async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST,'1');
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname,'127.0.0.1');
  assert.match(db.pathname,/^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(() => mongoose.disconnect());
  const { navigation } = await import('../../frontend/src/navigation/portal.mjs');
  const { preview } = await import('../../frontend/node_modules/vite/dist/node/index.js');
  const target = 'http://127.0.0.1:' + process.env.PORT;
  const browser = await chromium.launch(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'});
  t.after(() => browser.close());
  const password = 'NavigationLocal189';
  const campus = await require('../models/SchoolCampus').create({ name:'Navigation QA', code:'NAVQA',
    owner:{name:'Office',email:'office@example.org',mobile:'9000000011'},
    address:{street:'Street',city:'Test',state:'Test',pincode:'000000'} });
  const { faculty, guardian, learner } = await require('./mobile-fixtures.cjs')(campus,{password});
  const school = await User.create({role:'school_admin',name:'Campus office',franchise:campus.id,email:'campus@example.org',password});
  const group = await User.create({role:'super_admin',name:'Group office',email:'group@example.org',password});
  const issues = [];
  for (const app of ['frontend','platform-admin']) {
    const server = await preview({ root:path.resolve(__dirname,'../../' + app), configFile:false, logLevel:'error',
      preview:{ port:0, host:'127.0.0.1', proxy:{'/api':{target},'/socket.io':{target,ws:true},'/uploads':{target}} } });
    t.after(() => server.httpServer.close());
    const base = 'http://127.0.0.1:' + server.httpServer.address().port;
    const company = app === 'platform-admin';
    for (const user of (company ? [group] : [school,faculty,guardian,learner,group])) {
      const role = company ? 'company' : user.role;
      if (process.env.ARION_MENU_ROLE && !process.env.ARION_MENU_ROLE.split(',').includes(role)) continue;
      const page = await browser.newPage({ viewport:{width:1366,height:900} });
      page.setDefaultTimeout(8500);
      let current = role + ' login';
      const error = text => { const line = current + ' ' + text; issues.push(line); console.log('ISSUE',line); };
      page.on('pageerror', e => error(e.message.slice(0,130)));
      page.on('response', res => { if (res.status() >= 400) error(res.status() + ' ' + new URL(res.url()).pathname); });
      page.on('console', msg => { if (msg.type() === 'error') error(msg.text().slice(0,110)); });
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === base || ['blob:','data:'].includes(url.protocol)) return route.continue();
        console.log('External resource blocked',url.hostname);
        return route.fulfill({status:204});
      });
      try {
        await page.goto(base + '/login');
        await page.getByPlaceholder(company ? 'Platform administrator email' : 'Enter email or mobile').fill(user.email);
        await page.getByPlaceholder(company ? 'Enter your platform password' : 'Enter password',{exact:true}).fill(password);
        const auth = !company && page.waitForResponse(r => r.url().endsWith('/auth/login'));
        await page.locator('form button[type=submit]').click();
        const session = auth && (await (await auth).json()).user;
        await page.waitForURL(base + (company ? '/' : navigation(role,{pathname:'/'}).home));
        const links = company ? (await import('../../platform-admin/src/portal.mjs')).NAV_ITEMS.filter(i => i.to !== '/help').map(i=>i.to)
          : navigation(role,{pathname:'/'},session).items.map(i=>i.path);
        if (role === 'school_admin') {
          assert.equal(session.moduleAccess.hostel,false);
          assert.ok(!links.includes('/school/hostel'));
        }
        let visited = 0;
        for (const href of links) {
          current = role + ' ' + href;
          const selector = (company ? 'aside ' : '#erp-sidebar ') + 'a[href="' + href + '"]';
          try {
            await page.locator(selector).first().click();
            await page.waitForURL(base + href, {timeout:3500});
            if (!company) await page.locator(selector + '[aria-current=page]').waitFor({ timeout:3500 });
            await page.waitForTimeout(320);
            await page.waitForFunction(() => Boolean(document.querySelector('main')?.innerText.trim()), null, {timeout:6500});
            if (company && href === '/plans') {
              await page.getByText('No subscription plans yet').waitFor();
              await page.getByRole('button',{name:'Create Pricing Plan'}).click();
              await page.locator('form').first().waitFor();
              await page.getByRole('button',{name:'Cancel'}).first().click();
            }
            if (href.endsWith('/ai-center')) await page.getByText(/administrator connects the AI provider/).waitFor();
            visited++;
          } catch (e) {
            error(e.message.split('\n')[0].slice(0,150));
            await page.goto(base + (company ? '/' : navigation(role,{pathname:'/'}).home));
          }
        }
        console.log('Visited',role,visited,'/',links.length);
      } catch(e) { error(e.message.split('\n')[0]); }
      await page.close();
    }
  }
  assert.deepEqual(issues,[]);
});
