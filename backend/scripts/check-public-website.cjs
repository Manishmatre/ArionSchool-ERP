// Run separately from the HTTP tests so each process has its own public enquiry quota.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const mongoose = require('mongoose');
const { chromium } = require('playwright-core');
const User = require('../models/User');
const Plan = require('../models/SubscriptionPlan');
const Lead = require('../models/PlatformLead');

async function host(t, app) {
  const root = path.resolve(__dirname, '../../', app);
  assert.ok(fs.existsSync(path.join(root, 'dist/index.html')), 'Build ' + app + ' before testing');
  const { preview } = await import('../../website/node_modules/vite/dist/node/index.js');
  const target = 'http://127.0.0.1:' + process.env.PORT;
  const server = await preview({
    root, configFile: app === 'platform-admin' ? false : path.join(root, 'vite.config.js'),
    logLevel: 'error', preview: { open: false, host: '127.0.0.1', port: 0, proxy: { '/api': { target } } }
  });
  t.after(() => server.httpServer.close());
  return 'http://127.0.0.1:' + server.httpServer.address().port;
}

test('production website to company console with a disposable database', { timeout: 180000 }, async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(() => mongoose.disconnect());
  const { pages, pathFor, guides, questions } = await import('../../shared/marketing/pages.mjs');
  const base = await host(t, 'website');
  const alternate = await host(t, 'landing');
  const consoleUrl = await host(t, 'platform-admin');
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true
  });
  t.after(() => browser.close());
  const paths = pages.filter(p => !['404','500'].includes(p.slug)).map(p => pathFor(p.slug));
  const index = paths.filter(p => p !== '/login/');
  const errors = [];
  async function tab() {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    page.setDefaultTimeout(8500);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text().slice(0,180)); });
    await page.route('**/*', route => [base, alternate, consoleUrl].includes(new URL(route.request().url()).origin) ?
      route.continue() : route.abort());
    return page;
  }
  t.after(() => console.log('Unexpected browser errors', errors));
  for (const site of [base, alternate]) {
    await t.test('static documents, redirects, structured data and error statuses in ' +
      (site === base ? 'website' : 'landing'), async () => {
      const sitemap = await (await fetch(site + '/sitemap.xml')).text();
      const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
      assert.equal(urls.length, 28);
      assert.deepEqual(urls.map(u => u.pathname), index);
      const origin = urls[0].origin;
      assert.ok((await (await fetch(site + '/robots.txt')).text()).includes('Sitemap: ' + origin + '/sitemap.xml'));
      const titles = new Set(), descriptions = new Set(), headings = new Set();
      for (const page of pages) {
        const error = ['404','500'].includes(page.slug);
        const route = error ? '/' + page.slug + '.html' : pathFor(page.slug);
        const res = await fetch(site + route);
        assert.equal(res.status, error ? Number(page.slug) : 200, route);
        const html = await res.text();
        const take = re => { const match = html.match(re); assert.ok(match, route + ' ' + re); return match[1]; };
        const title = take(/<title>(.+?)<\/title>/);
        const description = take(/<meta name="description" content="(.+?)"/);
        titles.add(title); descriptions.add(description);
        headings.add(take(/<h1>(.+?)<\/h1>/));
        assert.equal((html.match(/<h1>/g) || []).length, 1);
        assert.ok(html.includes('property="og:title" content="' + title + '"'));
        assert.ok(html.includes('name="twitter:description" content="' + description + '"'));
        assert.ok(html.includes('name="robots" content="' + (index.includes(route) ? 'index' : 'noindex') + ',follow"'));
        if (!error) assert.equal(take(/rel="canonical" href="([^"]+)"/), origin + route);
        if (!index.includes(route)) continue;
        const schema = JSON.parse(take(/<script type="application\/ld\+json">(.+?)<\/script>/));
        const graph = schema['@graph'];
        const types = graph.flatMap(n => n['@type']);
        assert.ok(types.includes('Organization'));
        assert.ok(types.includes(page.slug ? 'BreadcrumbList' : 'SoftwareApplication'));
        if (guides.includes(page) || page.slug === 'blog') assert.ok(types.includes('Article'));
        if (page.slug === 'features') assert.equal(graph.find(n => n['@type'] === 'ItemList').itemListElement.length, 9);
        if (page.slug === 'faq') assert.equal(graph.find(n => n['@type'] === 'FAQPage').mainEntity.length, questions.length);
      }
      for (const unique of [titles,descriptions,headings]) assert.equal(unique.size,31);
      const redirect = await fetch(site + '/pricing?utm_source=one', { redirect: 'manual' });
      assert.equal(redirect.status,301);
      assert.equal(redirect.headers.get('location'),'/pricing/?utm_source=one');
      assert.equal((await fetch(site + '/missing-page/')).status,404);
    });
  }

  await t.test('responsive pages, local links, mobile keyboard, buying journeys and accessibility', async () => {
    const page = await tab();
    const found = new Set(), issues = new Set();
    await page.addInitScript(() => {
      window.shifts = 0;
      window.paint = 0;
      new PerformanceObserver(list => list.getEntries().forEach(e => {
        if (!e.hadRecentInput) window.shifts += e.value;
      })).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver(list => list.getEntries().forEach(e => { window.paint = e.startTime; }))
        .observe({ type: 'largest-contentful-paint', buffered: true });
    });
    let references = 0;
    for (const route of paths) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(base + route);
      if (route === '/pricing/') await page.getByText(/No standard plans/).waitFor();
      if (route === '/') await page.screenshot({ path: 'logs/website184.png' });
      const links = await page.evaluate(() => Array.from(document.links, a => [a.origin, a.pathname, a.hash]));
      for (const [origin,pathname,hash] of links) {
        if (origin !== base) continue;
        assert.ok(paths.includes(pathname), route + ' invalid link ' + pathname);
        if (hash && pathname === route) assert.equal(await page.locator(hash).count(), 1);
        references++;
        found.add(pathname);
      }
      assert.equal(await page.locator('img:not([alt])').count(), 0);
      await page.evaluate(() => Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode(); })));
      await page.addScriptTag({ path: path.resolve(__dirname, '../../website/node_modules/axe-core/axe.min.js') });
      const violations = await page.evaluate(async () => (await axe.run({
        runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa'] }
      })).violations.map(v => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]));
      for (const v of violations) issues.add(JSON.stringify(v));
      if (route === '/') console.log('Local initial homepage', await page.evaluate(() => ({
        LCP: Math.round(window.paint), CLS: window.shifts, loadMs: Math.round(performance.getEntriesByType('navigation')[0].loadEventEnd)
      })));
      for (const width of [1440, 820, 390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        if (width === 390 && route === '/') await page.screenshot({ path: 'logs/website184phone.png' });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) issues.add(route + ' overflow at ' + width);
      }
      if (route === '/') {
        const menu = page.locator('.site-toggle');
        await menu.focus(); await page.keyboard.press('Enter');
        await page.locator('header nav').waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await menu.getAttribute('aria-expanded'), 'false');
        assert.equal(await page.locator('.portal-demo').count(),0);
        await page.getByText('Explore features', {exact:true}).click();
        for (const name of ['Finance','Admissions','Academics','Leadership']) {
          const option = page.getByRole('button',{name,exact:true});
          await option.click();
          assert.equal(await option.getAttribute('aria-pressed'),'true');
          assert.ok(paths.includes(await page.locator('.department a').getAttribute('href')));
        }
        await page.locator('details summary').first().click();
        assert.equal(await page.locator('details[open]').count(), 1);
      }
      if (route === '/features/') {
        const cards = page.locator('.directory article');
        assert.equal(await cards.count(), 30);
        assert.equal(await cards.locator('a[href^="/contact/"]').count(), 30);
        await page.getByRole('button', {name:'Teaching',exact:true}).click();
        assert.equal(await cards.count(), 6);
        await cards.first().locator('summary').click();
        await cards.first().getByText('Book a demo').waitFor();
        await page.getByRole('button', {name:'All',exact:true}).click();
        assert.equal(await cards.count(), 30);
      }
      if (route === '/pricing/') {
        for (const n of ['100','500','1,000']) {
          await page.getByText(n + ' students = ₹' + n + '/month', {exact:true}).click();
          assert.equal(await page.locator('#monthly strong').innerText(), '₹' + n);
        }
        for (const bad of ['','0','-4','1.9','1e4','10000001']) {
          await page.locator('#enrolment').fill(bad);
          assert.equal(await page.locator('.launch-box button:disabled').count(), 1);
        }
        await page.locator('#enrolment').fill('1250');
        assert.equal(await page.locator('#monthly strong').innerText(),'₹1,250');
        await page.getByText('Contact us for renewal pricing').waitFor();
        await page.screenshot({ path: 'logs/launch-phone.png' });
        await page.setViewportSize({ width:1440, height:1000 });
        await page.screenshot({ path: 'logs/launch.png' });
      }
      if (route === '/attendance-management/') {
        assert.equal(await page.locator('.portal-demo').count(),0);
        await page.getByRole('button', { name: 'Next step' }).click();
        assert.equal(await page.getByRole('button',{name:'Step 2'}).getAttribute('aria-pressed'), 'true');
      }
    }
    console.log('Internal links', references, 'unique destinations', found.size, 'issues', [...issues]);
    assert.equal(found.size, paths.length);
    assert.deepEqual([...issues], []);
    assert.deepEqual(errors, []);
    await page.close();
  });

  await t.test('publish from company account, filter pricing, submit quote, verify persisted lead and inbox', async () => {
    const owner = { email: 'public-site@example.org', password: 'Isolated!Website123' };
    await User.create({ ...owner, name: 'Website Owner', role: 'super_admin' });
    await Plan.create([
      { name: 'Web Monthly', code: 'WEB_M', price: 500, allowedModules: ['fees'], billingCycle: 'monthly' },
      { name: 'Web Annual', code: 'WEB_A', isPublic: true, price: 5800, billingCycle: 'annual' },
      { name: 'Private Annual', code: 'WEB_P', price: 1000 }
    ]);
    const admin = await tab();
    await admin.goto(consoleUrl + '/login');
    await admin.getByPlaceholder('Platform administrator email').fill(owner.email);
    await admin.getByPlaceholder('Enter your platform password').fill(owner.password);
    await admin.locator('form button[type=submit]').click();
    await admin.waitForURL(consoleUrl + '/');
    await admin.getByRole('heading', { name: 'Company dashboard' }).waitFor();
    await admin.goto(consoleUrl + '/plans');
    await admin.getByRole('button', {name: 'Edit Web Monthly'}).click();
    await admin.getByLabel(/Publish price/).check();
    const saved = admin.waitForResponse(r => r.url().includes('/plans/') && r.request().method() === 'PUT');
    await admin.getByRole('button', {name:'Update Plan'}).click();
    assert.equal((await saved).status(), 200);
    assert.equal((await Plan.findOne({ code: 'WEB_M' })).isPublic, true);
    const page = await tab();
    await page.setViewportSize({width: 360, height: 780});
    await page.goto(base + '/?utm_campaign=annual-meeting&utm_source=brochure&utm_medium=print');
    await page.getByRole('button', {name:'Open navigation'}).click();
    await page.locator('header nav').getByText('Pricing').click();
    await page.getByText('Web Monthly').waitFor();
    assert.equal(await page.getByText('Private Annual').count(), 0);
    assert.equal(await page.locator('thead th').count(), 3);
    await page.getByLabel('Billing period').selectOption('monthly');
    assert.equal(await page.locator('thead th').count(), 2);
    assert.match(await page.locator('table').innerText(), /500\.00/);
    assert.match(await page.locator('tr').filter({hasText:'Fees'}).innerText(), /Included/);
    assert.match(await page.locator('tr').filter({hasText:'Attendance'}).innerText(), /Not included/);
    await page.getByRole('link', {name:'Get a quote'}).click();
    await page.getByText(/Selected plan.*Web Monthly/).waitFor();
    await page.locator('form button[type=submit]').click();
    assert.ok(await page.locator('input[name=schoolName]').evaluate(input => input.validity.valueMissing));
    const values = { schoolName: 'Workflow School', contactName: 'Enquiry contact', email: 'office@example.org',
      phone: '+91 91111 22222', studentCount: '125', board: 'ICSE', notes: 'Please include training.' };
    const fill = async data => {
      for (const [name,value] of Object.entries(data)) await page.locator('form [name=' + name + ']').fill(value);
    };
    await fill(values);
    await page.locator('#subdomains summary').click();
    await page.getByLabel('Portal name').fill('workflow-school');
    await page.locator('form button[type=submit]').click();
    await page.getByText(/Check an available/).waitFor();
    await page.getByRole('button', { name: 'Check name' }).click();
    await page.getByText(/is available\. Checking/).waitFor();
    const submit = async text => {
      const response = page.waitForResponse(r => r.url().endsWith('/public/leads'));
      await page.locator('form button[type=submit]').dblclick();
      assert.equal((await response).status(), 201);
      await page.getByRole('heading', {name: text}).waitFor();
    };
    await submit(/received your quote request/);
    assert.equal(await Lead.countDocuments({ email: values.email }), 1);
    const row = await Lead.findOne({ email: values.email }).lean();
    assert.equal(row.requestedSubdomain, 'workflow-school');
    for (const [key,value] of Object.entries(values)) assert.equal(row[key], value);
    assert.deepEqual(row.enquiry, { intent:'quote', plan:'Web Monthly', page:'/pricing/',
      campaign:'annual-meeting', medium:'print', channel:'brochure' });
    await admin.goto(consoleUrl + '/leads');
    await admin.getByRole('searchbox', { name: 'Search leads' }).fill('annual-meeting');
    const result = admin.locator('tr').filter({hasText: values.schoolName});
    await result.getByText('Quote request').waitFor();
    assert.match(await result.innerText(), /Web Monthly.*\/pricing\/.*brochure.*print.*annual-meeting/);
    await admin.getByRole('searchbox', {name: 'Search leads'}).fill('different-campaign');
    await result.waitFor({state:'hidden'});
    await page.goto(base + '/pricing/');
    await page.locator('#enrolment').fill('1875');
    await page.getByText('Request offer details').click();
    await page.locator('.site-plan').getByText('Remove').waitFor();
    assert.equal(await page.locator('input[name=studentCount]').inputValue(),'1875');
    await fill({schoolName:'Offer QA', contactName:values.contactName, phone:values.phone, email:'launch@example.org'});
    await submit(/received your quote request/);
    const offer = await Lead.findOne({email:'launch@example.org'});
    assert.equal(offer.offerCode,'SCHOOL_FIRST_YEAR');
    assert.equal(offer.studentCount,'1875');
    assert.equal(offer.enquiry.page,'/pricing/');
    assert.ok(!offer.enquiry.plan);
    assert.equal(await Plan.countDocuments(),3);
    await admin.reload();
    await admin.getByRole('searchbox', { name:'Search leads' }).fill('Offer QA');
    await admin.locator('tr').filter({hasText:'Offer QA'}).getByText(/First-Year Launch Offer/).waitFor();
    await page.goto(alternate + '/admissions-management/');
    await page.locator('.site-title').getByText('Book a demo').click();
    await fill({...values,email:'demo@example.org'});
    await submit(/received your demo request/);
    assert.equal((await Lead.findOne({email:'demo@example.org'})).enquiry.page, '/admissions-management/');
    await page.goto(base + '/privacy/');
    await page.getByText('Contact ArionexTech').click();
    await fill({...values,email:'question@example.org',notes:''});
    await page.locator('form button[type=submit]').click();
    assert.ok(await page.locator('textarea').evaluate(input => input.validity.valueMissing));
    await fill({notes:'How do we correct a record?'});
    await submit(/received your question/);
    assert.equal((await Lead.findOne({email:'question@example.org'})).enquiry.intent, 'contact');
    await page.goto(base + '/blog/');
    await page.setViewportSize({width: 1280, height: 850});
    await page.locator('.site-header .site-btn').click();
    await page.waitForURL(base + '/book-a-demo/');
    await fill({...values,email:'walkthrough@example.org'});
    await submit(/received your demo request/);
    assert.equal((await Lead.findOne({email:'walkthrough@example.org'})).enquiry.page,'/book-a-demo/');
    assert.deepEqual(errors, []);
    await page.close();
    await admin.close();

    // Five accepted submissions. Invalid requests count against the remaining three slots.
    const invalid = [{studentCount:'-5'}, {intent:'demo'}, {plan:'Web Monthly'}, {}, {}, {}];
    for (let i = 0; i < invalid.length; i++) {
      const r = await fetch(base + '/api/platform-admin/public/leads', {
        method: 'POST', headers: { 'Content-Type':'application/json' },
        body: JSON.stringify({ ...values, intent:'quote', offer:'launch', ...invalid[i] })
      });
      assert.equal(r.status, i < 3 ? 400 : 429);
    }
    assert.equal(await Lead.countDocuments({}), 5);
  });
});
