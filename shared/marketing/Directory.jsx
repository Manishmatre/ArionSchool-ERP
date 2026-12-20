import React, { useState } from 'react';
import { FiArrowRight, FiBook, FiBriefcase, FiCalendar, FiCamera, FiCheckSquare, FiClipboard,
  FiClock, FiCreditCard, FiDollarSign, FiEdit, FiFileText, FiGrid, FiHome, FiLayers, FiMap,
  FiMessageSquare, FiPackage, FiPieChart, FiPrinter, FiRepeat, FiSettings, FiShield,
  FiSmartphone, FiUser, FiUserCheck, FiUsers, FiWatch, FiBookOpen, FiPenTool, FiAward } from 'react-icons/fi';
import { bySlug, pathFor } from './pages.mjs';
import { Enquiry } from './Enquiries';

const office = 'school-management-software', people = 'teacher-management', money = 'fee-management';
const family = 'parent-student-portals', register = 'attendance-management', exams = 'examinations-results';
const groups = [
  ['Enrolment', [
    ['Admissions management', FiClipboard, 'Move an enquiry through document checks and place the applicant on a class register.', 'admissions-management', 'Check the final seat in a section before approving two applications.'],
    ['Student information system', FiUser, 'Keep enrolment numbers, family contacts and academic records together so staff can find the right pupil.', 'student-information-system', 'Find a student by admission number and check the linked guardian.'],
    ['Classes and sections', FiGrid, 'Set section capacity and review placement before the next intake.', office, 'Compare available places with the incoming student list.'],
    ['Promotion and year rollover', FiRepeat, 'Review promotion, repeat and exit decisions while preserving the original academic year.', 'resources/year-end', 'Open last year’s report after a pupil moves up.'],
    ['Certificates and ID cards', FiPrinter, 'Choose printed fields and a school background for consistent student documents.', 'student-information-system', 'Preview a document and check names, photo and spelling before printing.']
  ]],
  ['Teaching', [
    ['Teacher and staff management', FiBriefcase, 'Keep appointments and staff records together so the office can review responsibilities.', people, 'Open a teacher record and compare it with their allocation.'],
    ['Teacher allocation', FiUserCheck, 'Link teachers to subjects and sections to scope their class registers.', people, 'Switch between assigned sections and check that another section stays private.'],
    ['Timetable management', FiCalendar, 'Arrange periods by class and teacher before distributing the weekly schedule.', 'timetable-management', 'Check a change of period from both teacher and class views.'],
    ['Homework and assignments', FiEdit, 'Publish classwork, review a submission and request a revision before grading.', people, 'Follow the same assignment through feedback and resubmission.'],
    ['Examinations and marks entry', FiPenTool, 'Plan assessments and record subject marks for review by the exam team.', exams, 'Try a score above the maximum and check how corrections are handled.'],
    ['Results and report cards', FiAward, 'Review totals and publish results before issuing school-branded reports.', exams, 'Compare a published grade with its underlying subject marks.']
  ]],
  ['Attendance & fees', [
    ['Student attendance', FiCheckSquare, 'Record daily attendance by class and review absences against approved leave.', register, 'Compare a pupil’s daily status with the family view.'],
    ['Staff attendance', FiClock, 'Review staff presence and leave together before finalising the work month.', register, 'Trace a staff absence to its leave request.'],
    ['QR attendance', FiCamera, 'Use a supported camera to record a scan at a configured attendance point.', register, 'Ask the team to verify a repeat scan on your intended device.'],
    ['Fee management', FiCreditCard, 'Assign charges and concessions to bring each student’s balance into the fee desk.', money, 'Check a concession against the charge it changes.'],
    ['Receipts and outstanding dues', FiFileText, 'Issue a receipt and trace the unpaid balance after a part payment.', 'resources/fee-reconciliation', 'Reconcile a day’s cash receipts with the collection register.'],
    ['Finance and accounting', FiDollarSign, 'Review transactions and ledger entries before the accounts team closes the day.', money, 'Match one receipt to its entry and compare the closing balance.']
  ]],
  ['School access', [
    ['Parent portal', FiUsers, 'Let a guardian switch between linked children without mixing up attendance or dues.', family, 'Compare two children with different fee balances.'],
    ['Teacher portal', FiBookOpen, 'Bring a teacher’s class schedule, assignments and registers into the same workspace.', people, 'Open an assigned class and publish homework for its section.'],
    ['Student portal', FiBook, 'Give pupils access to their lessons, submissions and published academic records.', family, 'Follow a homework submission through a teacher’s reply.'],
    ['School admin portal', FiShield, 'Review admissions, approvals and campus reports with role-based access.', office, 'Compare the actions available to an administrator and an accounts user.'],
    ['Mobile applications', FiSmartphone, 'Use one app with separate experiences for families, students, teachers and administrators.', 'mobile-apps', 'Ask which builds and device features are available for your pilot.'],
    ['Notifications and communication', FiMessageSquare, 'Send school notices and check the intended audience before sharing updates.', 'integrations', 'Check an in-app notice separately from provider delivery.']
  ]],
  ['Operations', [
    ['Transport', FiMap, 'Organise routes, stops and vehicle allocations to answer travel enquiries.', office, 'Check a route change for a pupil and confirm the stop.'],
    ['Library', FiLayers, 'Track issue and return records so staff can locate borrowed books.', office, 'Issue an available title and check its return.'],
    ['Inventory', FiPackage, 'Review school supplies and movements before ordering new stock.', office, 'Check the quantity available after an issue.'],
    ['HR and payroll', FiWatch, 'Bring staff leave and salary records into the monthly payroll review.', people, 'Review the effect of an approved absence before salary processing.'],
    ['Reports and analytics', FiPieChart, 'Use enrolment, attendance and fee reports to investigate changes across a term.', office, 'Check a report total against the underlying register.'],
    ['School branding and settings', FiSettings, 'Apply the school’s identity to the portal and printed documents.', 'security', 'Review permissions for a branding change and preview the result.'],
    ['Multi-campus management', FiHome, 'Separate campus records and review group responsibilities where the plan supports multiple schools.', 'security', 'Verify that a local administrator can access only their own campus.']
  ]]
];

export default function Directory() {
  const [filter, select] = useState('All');
  return <section className="site-wrap site-block directory">
    <h2>Find a workflow</h2>
    <p>Choose an area, then open a card for a task to try during your demo. Access depends on your school’s plan and permissions.</p>
    <div className="site-options" role="group" aria-label="Filter features">
      {['All', ...groups.map(([name]) => name)].map(name =>
        <button key={name} type="button" onClick={() => select(name)} aria-pressed={name === filter}>{name}</button>)}
    </div>
    {groups.filter(([name]) => filter === 'All' || filter === name).map(([name, rows]) =>
      <section className="directory-group" key={name}>
        <h3>{name}</h3><div className="site-cards">{rows.map(([title, Icon, text, slug, task]) =>
          <article className="site-card" key={title}>
            <Icon aria-hidden="true" /><h4>{title}</h4><p>{text}</p>
            <details><summary>Try in a demo</summary><p>{task}</p><Enquiry className="site-text" from="features" /></details>
            <a className="site-text" href={pathFor(slug)}>{bySlug[slug].name} <FiArrowRight /></a>
          </article>)}</div>
      </section>)}
  </section>;
}
