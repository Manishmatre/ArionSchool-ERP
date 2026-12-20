import React, { useEffect, useRef, useState } from 'react';
import { FiArrowRight, FiCheckCircle, FiSearch } from 'react-icons/fi';
import { pathFor, slugFor } from './pages.mjs';

const types = { demo: 'Book a demo', quote: 'Request a quote', contact: 'General question' };
const frequency = { monthly: 'Monthly', quarterly: 'Quarterly', annual: 'Annual', lifetime: 'Lifetime' };
const labels = { fees: 'Fees', exams: 'Exams', attendance: 'Attendance', aiCopilot: 'Teacher AI',
  certificates: 'Certificates', seating: 'Exam seating', library: 'Library', transport: 'Transport',
  lms: 'Homework & learning', hostel: 'Hostel', payroll: 'Payroll', parentPortal: 'Parent portal' };

async function request(api, path, options = {}) {
  const response = await fetch(api + '/platform-admin/public/' + path, { credentials: 'omit', ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.success) throw new Error(body?.message || 'The school enquiry service is unavailable. Please try again.');
  return body;
}

export function rememberCampaign() {
  const params = new URLSearchParams(location.search);
  const entry = {};
  for (const key of ['source', 'medium', 'campaign']) {
    const value = params.get('utm_' + key);
    if (value) entry['utm' + key[0].toUpperCase() + key.slice(1)] = value.replace(/[\r\n]/g, ' ').slice(0, 80);
  }
  if (Object.keys(entry).length) {
    try { sessionStorage.setItem('arion-campaign', JSON.stringify(entry)); } catch { /* Private browsing. */ }
  }
}

export function Enquiry({ from, type = 'demo', plan, launchCount, children, className = 'site-btn' }) {
  const q = new URLSearchParams({ type, from: pathFor(from) });
  if (launchCount) { q.set('offer', 'launch'); q.set('students', launchCount); }
  if (plan) q.set('plan', plan);
  return <a className={className} href={'/contact/?' + q}>{children || types[type]}<FiArrowRight /></a>;
}

export function Contact({ api, from = 'contact' }) {
  const [type, choose] = useState('demo');
  const [launch, setLaunch] = useState(false);
  const [count, setCount] = useState('');
  const [plan, setPlan] = useState('');
  const [source, setSource] = useState(pathFor(from));
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('idle');
  const [address, setAddress] = useState('');
  const [availability, setAvailability] = useState(null);
  const checkId = useRef(0);
  const key = useRef('');
  const sending = useRef(false);
  const result = useRef(null);

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (Object.hasOwn(types, q.get('type'))) choose(q.get('type'));
    if (q.get('type') === 'quote' && q.get('offer') === 'launch') {
      setLaunch(true);
      if (validCount(q.get('students'))) setCount(q.get('students'));
    } else if (q.get('type') === 'quote') setPlan((q.get('plan') || '').slice(0, 120));
    if (q.has('from') && slugFor(q.get('from')) !== '404') setSource(pathFor(slugFor(q.get('from'))));
  }, []);
  useEffect(() => { if (status === 'sent') result.current?.focus(); }, [status]);

  async function check() {
    const ticket = ++checkId.current;
    setAvailability({ pending: true });
    try {
      const data = await request(api, 'check-subdomain/' + encodeURIComponent(address));
      if (ticket === checkId.current) setAvailability(data);
    } catch {
      if (ticket === checkId.current) setAvailability({ message: 'Could not check this name. Try again or clear the field.' });
    }
  }

  async function submit(event) {
    event.preventDefault();
    if (sending.current) return;
    const form = new FormData(event.currentTarget);
    if (address && !availability?.available) {
      setMessage('Check an available portal name or clear the optional field.'); return;
    }
    if (type === 'contact' && !String(form.get('notes')).trim()) {
      setMessage('Please enter your question.'); return;
    }
    let campaign = {};
    try { campaign = JSON.parse(sessionStorage.getItem('arion-campaign') || '{}'); } catch { /* Storage disabled. */ }
    sending.current = true;
    setStatus('sending');
    setMessage('');
    try {
      key.current ||= Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
      const body = { ...Object.fromEntries(form), intent: type, requestId: key.current, plan: type === 'quote' ? plan : '',
        offer: launch && type === 'quote' ? 'launch' : '',
        sourcePage: source, utmSource: campaign?.utmSource || 'website', utmMedium: campaign?.utmMedium,
        utmCampaign: campaign?.utmCampaign, requestedSubdomain: availability?.available ? availability.subdomain : '' };
      await request(api, 'leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      setStatus('sent');
    } catch (e) {
      setStatus('idle');
      setMessage(e instanceof TypeError ? 'Unable to connect. Check your network and try again.' : e.message);
    } finally { sending.current = false; }
  }

  if (status === 'sent') return <section className="site-box success" tabIndex="-1" ref={result} role="status">
    <FiCheckCircle /><h2>We received your {type === 'demo' ? 'demo request' : type === 'quote' ? 'quote request' : 'question'}.</h2>
    <p>Our team will use the contact details you provided to follow up.</p>
    <a className="site-btn" href="/resources/">Explore school guides</a>
  </section>;

  return <form onSubmit={submit} className="site-box site-form" onChange={() => { setMessage(''); key.current = ''; }}>
    <fieldset disabled={status === 'sending'}>
      <legend>How can we help?</legend>
      <div className="site-options">{Object.entries(types).map(([value, label]) =>
        <label key={value}><input type="radio" name="intent" value={value} checked={type === value} onChange={() => choose(value)} /><span>{label}</span></label>
      )}</div>
      {launch && type === 'quote' && <p className="site-plan">First-Year Launch Offer • ₹1 per student per month for the first year
        <button type="button" onClick={() => { setLaunch(false); key.current = ''; setMessage(''); }}>Remove</button></p>}
      {plan && type === 'quote' && <p className="site-plan">Selected plan • {plan} <button type="button" onClick={() => { setPlan(''); key.current = ''; setMessage(''); }}>Remove</button></p>}
      <label className="bot-trap" aria-hidden="true">Leave empty<input name="website" autoComplete="off" tabIndex="-1" /></label>
      <div className="site-fields">
        <label>School name<input name="schoolName" autoComplete="organization" maxLength="160" required /></label>
        <label>Your name<input name="contactName" autoComplete="name" maxLength="100" required /></label>
        <label>Work email<input type="email" name="email" maxLength="254" autoComplete="email" required /></label>
        <label>Phone number<input type="tel" name="phone" maxLength="32" autoComplete="tel" required /></label>
        <label>Number of students{launch && type === 'quote' ? '' : ' (optional)'}<input name="studentCount"
          value={count} required={launch && type === 'quote'} onChange={e => setCount(e.target.value)} type="number" min="1" max="10000000" /></label>
        <label>School board (optional)<input name="board" maxLength="64" /></label>
      </div>
      <label>{type === 'contact' ? 'Your question' : 'What should we cover? (optional)'}
        <textarea name="notes" rows="3" maxLength="2000" required={type === 'contact'} placeholder="Please leave out names and details of individual students." />
      </label>
      <details id="subdomains"><summary>Check a school portal name (optional)</summary>
        <div className="site-subdomain">
          <input aria-label="Portal name" value={address} maxLength="63" placeholder="your-school" onChange={e => {
            checkId.current++; setAvailability(null); setAddress(e.target.value.toLowerCase());
          }} />
          <button type="button" className="site-outline" onClick={check} disabled={availability?.pending || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(address)}>
            <FiSearch />{availability?.pending ? 'Checking…' : 'Check name'}
          </button>
        </div>
        <p aria-live="polite">{availability?.available ? availability.domain + ' is available. Checking does not reserve it.' :
          availability?.message || 'Use at least three letters or digits. Hyphens can go between them.'}</p>
      </details>
      <p>We use your details to respond to this enquiry. <a href="/privacy/">Privacy policy</a></p>
      {message && <p role="alert">{message}</p>}
      <button type="submit" className="site-btn">{status === 'sending' ? 'Sending…' : type === 'demo' ? 'Request a demo' : type === 'quote' ? 'Request a quote' : 'Send question'}<FiArrowRight /></button>
    </fieldset>
  </form>;
}

const validCount = n => /^(?:[1-9]\d{0,6}|10000000)$/.test(n);
const format = n => Number(n).toLocaleString('en-IN');

function LaunchOffer() {
  const [count, setCount] = useState('500');
  const valid = validCount(count);
  return <section className="launch" aria-labelledby="launch-title">
    <div><span className="eyebrow">First-Year Launch Offer</span>
      <h2 id="launch-title">₹1 per student per month</h2>
      <p>For the first year only. Enter your enrolment to estimate the monthly promotional price.</p>
      <ul>{[100,500,1000].map(n => <li key={n}>
        <button type="button" aria-pressed={count === String(n)} onClick={() => setCount(String(n))}>
          {format(n)} students = ₹{format(n)}/month
        </button></li>)}</ul>
      <Enquiry className="site-text" type="contact" from="pricing">Contact us for renewal pricing</Enquiry>
    </div>
    <div className="launch-box">
      <label htmlFor="enrolment">Number of students</label>
      <input id="enrolment" inputMode="numeric" value={count} aria-invalid={!valid} aria-describedby="monthly"
        onChange={e => setCount(e.target.value)} />
      <output htmlFor="enrolment" id="monthly" aria-live="polite">
        {valid ? <><strong>₹{format(count)}</strong> / month in year one</> : 'Enter a whole number from 1 to 10,000,000.'}
      </output>
      {valid ? <Enquiry from="pricing" type="quote" launchCount={count}>Request offer details</Enquiry> :
        <button className="site-btn" disabled>Request offer details</button>}
      <small>Enquiry only. No payment is taken. Confirm modules, taxes, setup, onboarding, SMS, WhatsApp and other provider charges in your written quote.</small>
    </div>
  </section>;
}

export function Pricing({ api }) {
  const [cycle, setCycle] = useState('');
  const [plans, setPlans] = useState(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    request(api, 'plans', { signal: controller.signal }).then(response => setPlans(response.data))
      .catch(() => { if (!controller.signal.aborted) setPlans(false); });
    return () => controller.abort();
  }, [api, attempt]);
  const periods = new Set((plans || []).map(p => p.billingCycle));
  const visible = (plans || []).filter(p => !cycle || p.billingCycle === cycle);
  const list = [
    ['Student capacity', p => p.maxStudents || 'No fixed limit'], ['Staff capacity', p => p.maxStaff || 'No fixed limit'],
    ['Campuses', p => p.maxCampuses], ['Storage', p => p.storageLimitGb + ' GB'], ['Trial', p => p.trialDays ? p.trialDays + ' days' : 'No trial'],
    ...Object.entries(labels).map(([key, name]) => [name, p => p.allowedModules?.includes(key) ? 'Included' : 'Not included']),
    ['Additional features', p => p.features?.join(' · ') || '—']
  ];
  return <>
    <LaunchOffer />
    <h2>Compare published plans</h2>
    <p>Check Standard or Premium options when listed below. Compare each plan’s actual limits, included modules and billing period. Launch offer terms are quoted separately.</p>
    {plans === null && <p role="status">Checking the published plans…</p>}
    {plans === false && <p role="alert">Plans could not load. <button onClick={() => { setPlans(null); setAttempt(attempt + 1); }}>Try again</button></p>}
    {plans?.length === 0 && <p>No standard plans are currently published. Request an individual proposal below.</p>}
    {periods.size > 1 && <label>Billing period <select value={cycle} onChange={event => setCycle(event.target.value)}>
      <option value="">All periods</option>{[...periods].map(value => <option key={value} value={value}>{frequency[value]}</option>)}
    </select></label>}
    {!!visible.length && <div className="site-table" role="region" tabIndex="0" aria-label="Plan comparison">
      <table><thead><tr><th scope="col">Plan</th>{visible.map(p => <th key={p.name} scope="col">{p.name}
        <small>{p.description}</small></th>)}</tr></thead>
        <tbody><tr><th scope="row">Price</th>{visible.map(p => <td key={p.name}>
          <strong>{new Intl.NumberFormat('en-IN',{ style: 'currency', currency: p.currency || 'INR' }).format(p.price)}</strong>
          <small>{frequency[p.billingCycle]}</small></td>)}</tr>
          {list.map(([name, format]) => <tr key={name}><th scope="row">{name}</th>{visible.map(p => <td key={p.name}>{format(p)}</td>)}</tr>)}
          <tr><th scope="row">Next step</th>{visible.map(p => <td key={p.name}>
            <Enquiry from="pricing" type="quote" plan={p.name} className="site-text">Get a quote</Enquiry></td>)}</tr>
        </tbody></table>
    </div>}
    <div className="site-box"><h2>Custom and enterprise plans</h2>
      <p>Tell us how many students, staff and campuses you have. Ask for separate pricing on extra modules, migration and provider charges. Confirm taxes and renewal terms in writing.</p>
      <Enquiry from="pricing" type="quote">Request a custom quote</Enquiry>
    </div>
  </>;
}
