import React, { useState, useEffect, useRef } from 'react';
import { FiArrowRight, FiArrowUpRight, FiBookOpen, FiCalendar, FiCheckSquare, FiClipboard, FiCreditCard,
  FiFileText, FiGrid, FiMenu, FiSmartphone, FiUsers, FiX } from 'react-icons/fi';
import { bySlug, pathFor, modules, questions, guides } from './pages.mjs';
import { Contact, Pricing, Enquiry, rememberCampaign } from './Enquiries';
import SchoolPreview from '../SchoolPreview';
import './site.css';

const icons = [FiGrid, FiUsers, FiClipboard, FiCheckSquare, FiCreditCard, FiFileText, FiCalendar, FiBookOpen, FiSmartphone];
const audiences = [
  ['Principals and administrators', 'Follow a pupil from an initial enquiry to promotion. Check class capacity, pending decisions and year-end handovers.', 'school-management-software'],
  ['Admissions teams', 'Track a family’s application, confirm documents and verify the new class list before the first day.', 'admissions-management'],
  ['Teachers', 'Start with assignments, check the weekly timetable and open the right section for attendance and marks.', 'teacher-management'],
  ['Accounts teams', 'Match charges to receipts, check concessions and investigate unpaid balances with the family.', 'fee-management'],
  ['Parents and students', 'Switch linked children, find homework and review attendance or fee questions with the school.', 'parent-student-portals']
];
function Logo() {
  return <a className="site-logo" href="/"><img width="40" height="40" src="/arionschool.svg" alt="" />
    <span>ArionSchool ERP<small>by ArionexTech</small></span></a>;
}
function PageLink({ slug, children, ...props }) {
  return <a {...props} href={pathFor(slug)}>{children || bySlug[slug].name}</a>;
}
function Header({ slug }) {
  const [open, toggle] = useState(false);
  const button = useRef(null);
  return <header className="site-header" onKeyDown={e => {
    if (e.key === 'Escape' && open) { toggle(false); button.current?.focus(); }
  }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) toggle(false); }}>
    <div className="site-wrap">
      <Logo />
      <button className="site-toggle" ref={button} aria-expanded={open} aria-controls="site-links"
        aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => toggle(!open)}>{open ? <FiX /> : <FiMenu />}</button>
      <nav id="site-links" aria-label="Primary navigation" className={open ? 'expanded' : ''}>
        {['features', 'solutions', 'pricing', 'resources', 'about'].map(to =>
          <PageLink key={to} slug={to} aria-current={to === slug ? 'page' : undefined} />)}
        <PageLink slug="contact" className="site-mobile">Book a demo</PageLink>
      </nav>
      <PageLink className="site-login" slug="login">Sign in <FiArrowUpRight /></PageLink>
      <Enquiry from={slug} />
    </div>
  </header>;
}

function Cards({ items }) {
  return <div className="site-cards">{items.map(item => {
    const Icon = icons[modules.indexOf(item)] || FiBookOpen;
    return <PageLink key={item.slug} slug={item.slug} className="site-card">
      <span className="site-card-mark"><Icon /><FiArrowUpRight /></span>
      <h3>{item.name}</h3><p>{item.description}</p>
    </PageLink>;
  })}</div>;
}

function FAQs({ short = false }) {
  return <section className="site-wrap site-block site-faq" id="faq">
    <div><span className="eyebrow">Questions</span><h2>Before you get started</h2>
      {short && <PageLink className="site-text" slug="faq">All questions <FiArrowRight /></PageLink>}</div>
    <div>{questions.slice(0, short ? 4 : undefined).map(([q,a]) =>
      <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
  </section>;
}

function Home({ portal }) {
  return <>
    <section className="site-wrap site-hero">
      <div>
        <span className="eyebrow">School management software</span>
        <h1>One school day.<br /><em>One shared <br />record.</em></h1>
        <p>From the first admission to the final report card, keep your office, teachers and families working from the same student information.</p>
        <div className="site-actions"><Enquiry from="">Book a demo</Enquiry><PageLink className="site-outline" slug="features">Explore features</PageLink></div>
      </div>
      <div className="site-scene"><img src="/school-morning.webp" width="1122" height="1402" alt="Illustration of students arriving at school" />
        <a href="#live-previews">Try the fee desk <FiArrowRight /></a>
      </div>
    </section>
    <div className="site-band"><section className="site-wrap site-block" id="features">
      <span className="eyebrow">Across the school year</span><h2>Follow one student from intake to graduation</h2>
      <div className="site-flow">{[
        ['admissions-management','Admit','Confirm the application and class placement.'],
        ['attendance-management','Teach','Take attendance and share classroom work.'],
        ['fee-management','Collect','Match fee payments with receipts and balances.'],
        ['examinations-results','Assess','Review subject marks and publish the report.'],
        ['school-management-software','Promote or exit','Keep the old record when a pupil moves on.']
      ].map(([path, title, text], index) => <PageLink key={path} slug={path}><b>0{index + 1}</b><h3>{title}</h3><p>{text}</p></PageLink>)}</div>
    </section></div>
    <SchoolPreview id="live-previews" portalUrl={portal} includeAttendance />
    <section className="site-wrap site-block"><span className="eyebrow">School teams</span><h2>What does your day look like?</h2>
      <Cards items={[modules[1], modules[7], modules[8]]} />
    </section>
    <section className="site-band"><div className="site-wrap site-block site-links">
      <div><span className="eyebrow">Planning your rollout</span><h2>Check the details before you choose</h2></div>
      <div>{[
        ['mobile-apps', 'Mobile app pilot and device access'],
        ['security', 'Record access and data recovery'],
        ['integrations', 'Payments and communication providers'],
        ['pricing', 'Plan limits, billing and custom quotes']
      ].map(([slug, text]) => <PageLink key={slug} slug={slug}>{text}<FiArrowRight /></PageLink>)}</div>
    </div></section>
    <FAQs short />
  </>;
}

function Detail({ page, portal }) {
  const [step, setStep] = useState(0);
  return <>
    <section className="site-wrap site-block site-case">
      <div><span className="eyebrow">A school workflow</span><h2>How it works</h2><p>{page.problem}</p>
        {page.note && <p className="site-note">{page.note}</p>}</div>
      <div className="site-box">
        <div className="site-options" role="group" aria-label="Workflow steps">
          {page.steps.map(([title], i) => <button key={title} onClick={() => setStep(i)} aria-pressed={i === step}>Step {i + 1}</button>)}
        </div>
        <div aria-live="polite"><h3>{page.steps[step][0]}</h3><p>{page.steps[step][1]}</p></div>
        <button className="site-text" onClick={() => setStep((step + 1) % page.steps.length)}>
          {step === page.steps.length - 1 ? 'Start again' : 'Next step'}<FiArrowRight /></button>
      </div>
    </section>
    <div className="site-band"><section className="site-wrap site-block">
      <h2>What changes for each team</h2>
      <div className="site-three">{page.benefits.map((text,i) => <div key={text}>
        <h3>{['The school office','Teachers','Families and students'][i]}</h3><p>{text}</p>
      </div>)}</div>
    </section></div>
    {page.preview && <SchoolPreview id="live-previews" portalUrl={portal} includeAttendance initialTab={page.preview} />}
  </>;
}

function Interior({ page, api, portal }) {
  const { slug } = page;
  if (modules.includes(page)) return <Detail key={slug} page={page} portal={portal} />;
  if (slug === 'faq') return <FAQs />;
  if (slug === 'features') return <>
    <section className="site-wrap site-block"><h2>Find a workflow</h2><Cards items={modules} /></section>
    <SchoolPreview id="live-previews" includeAttendance portalUrl={portal} />
  </>;
  if (slug === 'solutions') return <section className="site-wrap site-block site-article">{audiences.map(([name, text, to]) =>
    <div key={to}><h2>{name}</h2><p>{text}</p><PageLink className="site-text" slug={to}>{bySlug[to].name}<FiArrowRight /></PageLink></div>)}</section>;
  if (slug === 'resources') return <section className="site-wrap site-block"><h2>Guides and checklists</h2><Cards items={guides} /></section>;
  if (slug === 'pricing') return <section className="site-wrap site-block site-pricing"><Pricing api={api} /></section>;
  if (slug === 'contact') return <div className="site-wrap site-block site-narrow"><Contact api={api} /></div>;
  if (slug === 'login') return <section className="site-wrap site-block site-narrow"><div className="site-box">
    <h2>Already have an account?</h2><p>Use your school’s address if you received one. Otherwise, open the shared portal and sign in with your registered email or mobile number.</p>
    <div className="site-actions"><a href={portal} className="site-btn">Open school portal <FiArrowUpRight /></a>
      <a href={new URL('/forgot-password',portal).href} className="site-text">Forgot password?</a></div>
    <p>Need a family account or an additional child linked? Ask the school office to verify the relationship.</p>
  </div></section>;
  if (page.sections) return <article className="site-wrap site-block site-article">{page.sections.map(([title,text]) =>
    <div key={title}><h2>{title}</h2><p>{text}</p></div>)}
    {slug === 'mobile-apps' && <a className="site-btn" href={portal}>Open mobile web portal <FiArrowUpRight /></a>}
    {['security','privacy','terms'].includes(slug) && <Enquiry from={slug} type="contact">Contact ArionexTech</Enquiry>}
  </article>;
  return <div className="site-wrap site-block site-actions"><a className="site-btn" href="/">Return home</a><a className="site-text" href={portal}>Open school portal</a></div>;
}

export default function Site({ slug, api, portal, email, phone }) {
  const page = bySlug[slug];
  const group = modules.includes(page) ? 'features' : guides.includes(page) ? 'resources' : '';
  const showDemo = !['login','contact','404','500','privacy','terms','security'].includes(slug);
  useEffect(() => {
    rememberCampaign();
    const previous = { '#subdomains': '/contact/#subdomains', '#pricing': '/pricing/' };
    if (!slug && previous[location.hash]) location.replace(previous[location.hash]);
    if (slug === 'contact' && location.hash === '#subdomains') {
      const details = document.getElementById('subdomains');
      details.open = true;
      details.scrollIntoView();
    }
  }, [slug]);
  return <div className="marketing">
    <a href="#main" className="jump">Skip to content</a>
    <Header slug={slug} />
    <main id="main">
      {!slug ? <Home portal={portal} /> : <>
        <div className="site-band"><div className="site-wrap site-title">
          <nav aria-label="Breadcrumb"><a href="/">Home</a> / {group && <><PageLink slug={group} /> / </>}{page.name}</nav>
          <h1>{page.title}</h1><p>{page.description}</p>
          {group === 'features' && <Enquiry from={slug} />}
        </div></div>
        <Interior page={page} api={api} portal={portal} />
      </>}
      {page.related && <section className="site-wrap site-block site-related"><h2>Explore next</h2>
        <Cards items={page.related.map(key => bySlug[key])} /></section>}
      {showDemo && <section className="site-wrap site-block"><div className="site-cta">
        <h2>What would you like to see in a demo?</h2><Enquiry from={slug} />
      </div></section>}
    </main>
    <footer className="site-footer"><div className="site-wrap"><div><Logo /><p>School software for staff and families.</p>
        {email && <a href={'mailto:' + email}>{email}</a>}
        {phone && <a href={'tel:' + phone}>{phone}</a>}
      </div>
      {[
        ['Product','features','solutions','pricing','mobile-apps','integrations'],
        ['Company','about','contact','resources','faq','login'],
        ['Trust','security','privacy','terms']
      ].map(([heading,...links]) => <div key={heading}><strong>{heading}</strong>{links.map(key => <PageLink key={key} slug={key} />)}</div>)}
    </div></footer>
  </div>;
}
