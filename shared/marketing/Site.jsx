import React, { useState, useEffect, useRef } from 'react';
import { FiArrowRight, FiArrowUpRight, FiBookOpen, FiCalendar, FiCheckSquare, FiClipboard, FiCreditCard,
  FiFileText, FiGrid, FiMenu, FiSmartphone, FiUsers, FiX } from 'react-icons/fi';
import { bySlug, pathFor, modules, questions, guides } from './pages.mjs';
import { Contact, Pricing, Enquiry, rememberCampaign } from './Enquiries';
import Overview from './Overview';
import './site.css';

const icons = [FiGrid, FiUsers, FiClipboard, FiCheckSquare, FiCreditCard, FiFileText, FiCalendar, FiBookOpen, FiSmartphone];
const audiences = [
  ['Principals and administrators', 'Follow a pupil from an initial enquiry to promotion. Check class capacity, pending decisions and year-end handovers.', 'school-management-software'],
  ['Admissions teams', 'Track a family’s application, confirm documents and verify the new class list before the first day.', 'admissions-management'],
  ['Teachers', 'Start with assignments, check the weekly timetable and open the right section for attendance and marks.', 'teacher-management'],
  ['Accounts teams', 'Match charges to receipts, check concessions and investigate unpaid balances with the family.', 'fee-management'],
  ['School groups', 'Plan the first campus rollout, assign local responsibilities and review data access before extending it across branches.', 'security']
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

function Detail({ page }) {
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

  </>;
}

function Interior({ page, api, portal }) {
  const { slug } = page;
  if (modules.includes(page)) return <Detail key={slug} page={page} />;
  if (slug === 'faq') return <section className="site-wrap site-block site-faq"><h2>Planning a rollout</h2>
    <div>{questions.map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></section>;
  if (slug === 'features') return <>
    <section className="site-wrap site-block"><h2>Find a workflow</h2><Cards items={modules} /></section>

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
    <p>Evaluating ArionSchool for your organisation? Use the demo request to speak with the team.</p>
  </div></section>;
  if (page.sections) return <article className="site-wrap site-block site-article">{page.sections.map(([title,text]) =>
    <div key={title}><h2>{title}</h2><p>{text}</p></div>)}
    {slug === 'mobile-apps' && <a className="site-btn" href={portal}>Open school sign-in <FiArrowUpRight /></a>}
    {['security','privacy','terms'].includes(slug) && <Enquiry from={slug} type="contact">Contact ArionexTech</Enquiry>}
  </article>;
  return <div className="site-wrap site-block site-actions"><a className="site-btn" href="/">Return home</a><a className="site-text" href={portal}>Open school portal</a></div>;
}

export default function Site({ slug, api, portal, email, phone }) {
  const page = bySlug[slug];
  const group = modules.includes(page) ? 'features' : guides.includes(page) ? 'resources' : '';
  const showDemo = slug && !['login','contact','404','500','privacy','terms','security'].includes(slug);
  useEffect(() => {
    rememberCampaign();
    const previous = { '#live-previews': '/features/', '#subdomains': '/contact/#subdomains', '#pricing': '/pricing/' };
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
      {!slug ? <Overview /> : <>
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
    <footer className="site-footer"><div className="site-wrap"><div><Logo /><p>School management software for schools and groups.</p>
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
