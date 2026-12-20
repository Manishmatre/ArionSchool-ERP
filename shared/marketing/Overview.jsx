import React, { useState } from 'react';
import { FiArrowRight, FiBookOpen, FiBriefcase, FiCalendar, FiCheckCircle, FiCreditCard, FiLayers, FiUsers } from 'react-icons/fi';
import { Enquiry } from './Enquiries';
import { questions } from './pages.mjs';
import './site.css';

const workflows = [
  ['Leadership', FiBriefcase, 'Plan the year across campuses', 'Give each office access to its own school records. Review enrolment, fee balances and academic progress before opening the next year.', ['Set up campuses, sessions and staff roles', 'Check class capacity and review promotion decisions'], 'school-management-software'],
  ['Admissions', FiUsers, 'Follow an enquiry through enrolment', 'Bring applications, documents and class placement into one process so the admissions office can hand over an accurate register.', ['Review applications and duplicate records', 'Confirm class, section and first fee obligations'], 'admissions-management'],
  ['Academics', FiBookOpen, 'Keep academic work connected', 'Coordinate subject assignments, class registers and exams around the same academic year. Teachers can follow each section from daily attendance to results.', ['Plan teacher assignments and lesson periods', 'Enter subject marks and publish report cards'], 'examinations-results'],
  ['Finance', FiCreditCard, 'Follow every fee from charge to receipt', 'Let the accounts team check collections, review concessions and trace unpaid balances back to the original charges.', ['Set fee schedules for each class', 'Reconcile receipts and follow up on dues'], 'fee-management']
];

export default function Overview({ onDemo, site = '' }) {
  const [active, choose] = useState(0);
  const [, , title, summary, tasks, slug] = workflows[active];
  const demo = onDemo ? <button type="button" className="site-btn" onClick={onDemo}>Book a demo <FiArrowRight /></button> : <Enquiry from="" />;
  return <>
    <section className="site-wrap site-hero">
      <div>
        <span className="eyebrow"><FiLayers /> School management software</span>
        <h1>One ERP for<br /><em>every campus.</em></h1>
        <p>Run admissions, academics and finance together with ArionSchool ERP. Give every school in your group the tools to manage its own day.</p>
        <div className="site-actions">{demo}<a className="site-outline" href="#features">Explore features</a></div>
      </div>
      <div className="site-scene">
        <img fetchPriority="high" src="/arion-campuses.webp" width="1402" height="1122" alt="School leaders connecting two campuses" />
      </div>
    </section>
    <div className="site-band"><nav className="site-wrap product-strip" aria-label="School ERP modules">
      {[
        ['Admissions', FiUsers, 'admissions-management'], ['Timetables', FiCalendar, 'timetable-management'],
        ['Attendance', FiCheckCircle, 'attendance-management'], ['Fee collection', FiCreditCard, 'fee-management'],
        ['Examinations', FiBookOpen, 'examinations-results']
      ].map(([label, Icon, link]) => <a key={link} href={site + '/' + link + '/'}><Icon />{label}</a>)}
    </nav></div>
    <section id="features" className="site-block site-wrap product-teams">
      <div className="team-art"><img loading="lazy" src="/arion-team.webp" width="1254" height="1254" alt="School administrators planning their academic year together" /></div>
      <div>
        <span className="eyebrow">Built for school teams</span>
        <h2>How each department uses ArionSchool</h2>
        <div className="site-options" role="group" aria-label="School departments">
          {workflows.map(([name,Icon],i) => <button key={name} type="button" onClick={() => choose(i)} aria-pressed={i===active}>
            <Icon />{name}</button>)}
        </div>
        <div className="department" key={slug} aria-live="polite">
          <h3>{title}</h3><p>{summary}</p>
          <ul>{tasks.map(item => <li key={item}><FiCheckCircle />{item}</li>)}</ul>
          <a className="site-text" href={site + '/' + slug + '/'}>Explore {workflows[active][0].toLowerCase()} <FiArrowRight /></a>
        </div>
      </div>
    </section>
    <section className="site-band night" id="rollout"><div className="site-wrap site-block site-links">
      <div><span className="eyebrow">Implementation</span><h2>Start with one campus or roll out across a group</h2>
        <p>Bring your current registers, reporting requirements and fee structure to a walkthrough. Agree on a migration plan before the first term begins.</p></div>
      <div>{[
        ['resources/register-migration', 'Plan a register migration'],
        ['security', 'Review data access and recovery'],
        ['integrations', 'Check payment and messaging integrations'],
        ['pricing', 'Compare plans and request a quote']
      ].map(([path, text]) => <a key={path} href={site + '/' + path + '/'}>{text}<FiArrowRight /></a>)}</div>
    </div></section>
    <section className="site-wrap site-block school-trail">
      <span className="eyebrow">The academic year</span>
      <h2>Follow a student record</h2>
      <div className="site-flow">{[
        ['Admit', 'Check documents', 'admissions-management', FiUsers],
        ['Place', 'Assign a section', 'student-information-system', FiLayers],
        ['Teach', 'Record attendance', 'attendance-management', FiCalendar],
        ['Assess', 'Publish results', 'examinations-results', FiBookOpen],
        ['Promote', 'Review the next class', 'resources/year-end', FiCheckCircle]
      ].map(([title, text, path, Icon]) =>
        <a key={path} href={site + '/' + path + '/'}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></a>)}</div>
    </section>
    <section className="site-wrap site-block site-faq" id="faq">
      <div><span className="eyebrow">Questions</span><h2>Before you get started</h2>
        <a className="site-text" href={site + '/faq/'}>All questions <FiArrowRight /></a></div>
      <div>{questions.slice(0,4).map(([q,a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
    </section>
    <section className="site-wrap site-block"><div className="site-cta"><h2>See how ArionSchool fits your school</h2>{demo}</div></section>
  </>;
}
