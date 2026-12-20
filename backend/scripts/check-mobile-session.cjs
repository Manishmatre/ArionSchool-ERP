const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const User = require('../models/User');
const Campus = require('../models/SchoolCampus');

test('mobile school session client with the real isolated API', { timeout: 210000 }, async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(() => mongoose.disconnect());
  const { create } = await import('../../mobile/node_modules/axios/index.js');
  const { bindSession, createSession, hostOrigin, account } = await import('../../mobile/src/services/schoolSession.mjs');
  const host = 'http://127.0.0.1:' + process.env.PORT;
  const campus = await Campus.create({ name: 'Mobile QA', code:'MOBQA',
    owner:{name:'Office',email:'office@example.org',mobile:'9000000011'},
    address:{street:'Street',city:'Test',state:'Test',pincode:'000000'} });
  const credentials = { identifier:'mobile@example.org', password:'Session!Example09' };
  await User.create({ name:'School Mobile', email:credentials.identifier, password:credentials.password,
    franchise:campus._id, role:'school_admin' });

  // In-memory adapters exercise the same store logic as native devices without writing login data to disk.
  const publicData = new Map(), secureData = new Map();
  const prefs = { getItem: async k => publicData.get(k), setItem: async(k,v) => publicData.set(k,v),
    multiRemove: async keys => keys.forEach(k => publicData.delete(k)), removeItem: async k => publicData.delete(k) };
  const vault = { get: async k => secureData.get(k), set:async(k,v) => secureData.set(k,v), remove:async k => secureData.delete(k) };
  const fresh = () => createSession({ prefs, vault, nonce:require('node:crypto').randomUUID });
  const api = create({ baseURL:host + '/api', proxy:false });
  const session = fresh();
  let expired = 0;
  bindSession(api, session, () => { expired++; });

  await t.test('legacy credentials are removed and insecure release hosts are rejected', async () => {
    for (const k of ['@ses_auth_token','@ses_auth_user','@ses_selected_child_id']) publicData.set(k,'legacy');
    assert.equal(await session.restore(host),null);
    assert.equal(publicData.size,0);
    assert.throws(() => hostOrigin(host));
    assert.equal(hostOrigin(host + '/api',true), host);
    assert.throws(() => hostOrigin('https://example.org/not-an-api'));
    assert.throws(() => account({_id:'123',role:'super_admin'}));
    assert.throws(() => account({_id:'123',role:'parent',workspaceDenied:{message:'Suspended'}}));
  });
  const { data } = await api.post('/auth/login',credentials);
  await t.test('login, restore, same account verification and child selection stay in the vault', async () => {
    const entry = await session.save(host, data.token, data.user);
    assert.equal(account((await api.get('/auth/me')).data.user),entry.account);
    await session.select(entry,'linked-child');
    const again = await fresh().restore(host);
    assert.equal(again.child,'linked-child');
    assert.equal(again.token,entry.token);
    assert.deepEqual([...publicData.values()],[entry.marker]);
    assert.ok(!JSON.stringify([...secureData]).includes(credentials.identifier));
    await assert.rejects(api.get('https://example.org/'),/school API/);
    await assert.rejects(api.get('/students',{baseURL:'https://example.org/api'}),/school API/);
  });
  await t.test('an unrelated 401 keeps the session, server revocation clears it', async () => {
    // Substitute only the provider response. The identity check and logout use the real API.
    await assert.rejects(api.get('/provider-test',{ adapter:async config => {
      throw Object.assign(new Error('provider failed'),{ config,response:{status:401} });
    }}),/provider failed/);
    assert.equal(expired,0);
    assert.ok(session.read());
    await api.post('/auth/logout');
    await assert.rejects(api.get('/auth/me'),e => e.response?.status === 401);
    assert.equal(expired,1);
    assert.equal(session.read(),null);
    assert.equal(secureData.size,0);
    assert.equal(publicData.size,0);
  });
  await t.test('host changes, stale logout and a missing installation marker cannot restore a prior account',async () => {
    const { data: login } = await api.post('/auth/login',credentials);
    const one = await session.save(host,login.token,login.user);
    const two = await session.save(host,login.token,login.user);
    await session.clear(one);
    assert.equal(session.read(),two);
    assert.equal(await fresh().restore('https://another.school.example'),null);
    assert.equal(secureData.size,0);
    await session.save(host,login.token,login.user);
    publicData.clear();
    assert.equal(await fresh().restore(host),null);
    assert.equal(secureData.size,0);
  });

  await t.test('Expo web export signs in, opens the correct school and forgets credentials on reload', async t => {
    const { chromium } = require('playwright-core');
    const fs = require('node:fs');
    const path = require('node:path');
    const root = path.resolve(__dirname,'../../mobile/dist/verified187');
    assert.ok(fs.existsSync(path.join(root,'index.html')), 'Export the mobile web build first');
    const browser = await chromium.launch(process.env.CHROME_PATH ?
      { executablePath:process.env.CHROME_PATH } : { channel:'chrome' });
    t.after(() => browser.close());
    const page = await browser.newPage({ viewport:{width:390,height:844},serviceWorkers:'block' });
    page.setDefaultTimeout(12000);
    const errors = [];
    const calls = [];
    page.on('pageerror',e => errors.push(e.message));
    page.on('console',msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0, 250)); });
    t.after(() => console.log('Expo browser',calls,errors));
    // Keep every network request inside the disposable harness, including API requests in the production bundle.
    const site = 'https://mobile.arion.test';
    await page.route('**/*',async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.pathname.startsWith('/api/')) {
        const cors = { 'access-control-allow-origin':site, 'access-control-allow-methods':'GET,POST,PUT,DELETE,OPTIONS',
          'access-control-allow-headers':'authorization,content-type' };
        if (req.method() === 'OPTIONS') return route.fulfill({status:204,headers:cors});
        const auth = req.headers().authorization;
        const r = await fetch(host + url.pathname + url.search,{
          method:req.method(),headers:{ 'Content-Type':'application/json', ...(auth ? {authorization:auth} : {}) },
          body:req.postData() || undefined
        });
        calls.push([url.pathname,r.status,Boolean(auth)]);
        return route.fulfill({status:r.status,headers:cors,contentType:r.headers.get('content-type'),body:await r.text()});
      }
      if (url.origin !== site) return route.abort();
      const file = path.resolve(root,'.' + (url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname)));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({path:file});
    });
    await page.goto(site + '/');
    const email = page.getByPlaceholder('Student ID, Roll No, Mobile or Email');
    await email.fill(credentials.identifier);
    await page.getByPlaceholder('Enter your password').fill(credentials.password);
    await page.getByText('Sign In',{exact:true}).click();
    await page.getByText('School Mobile',{exact:true}).first().waitFor();
    await page.getByText('Mobile QA',{exact:false}).first().waitFor();
    await page.getByText('Enrolled Students', { exact:true }).waitFor();
    assert.ok(calls.some(([p,status]) => p === '/api/attendance/stats' && status === 200));
    assert.ok(calls.some(([p,status]) => p === '/api/reports/dashboard-stats' && status === 200));
    assert.deepEqual(calls.filter(([,status]) => status >= 400), []);
    assert.equal(await page.getByText('0',{exact:true}).count(),3);
    await page.getByText('—',{exact:true}).waitFor();
    await page.screenshot({path:'logs/admin-workspace.png'});
    assert.ok(calls.some(([path,status,auth]) => path === '/api/auth/login' && status === 200 && !auth));
    assert.ok(calls.some(([,status,auth]) => auth && status === 200));
    assert.equal(await page.evaluate(() => Object.keys(localStorage).some(k=>k.includes('auth_token')||k.includes('auth_user'))),false);
    await page.reload();
    await email.waitFor();
    await require('./mobile-role-workflows.cjs')({ page, host, campus, credentials, calls, errors });
    assert.deepEqual(errors,[]);
  });
});
