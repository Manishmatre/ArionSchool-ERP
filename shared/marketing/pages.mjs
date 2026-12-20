// Shared source for the website, navigation, pre-rendering and sitemap.
export const modules = [
  {
    slug: 'school-management-software', name: 'School management software',
    title: 'One school record, from admission to year close',
    description: 'Connect the school office, classrooms and fee desk. Carry each student’s enrolment into the next academic year while preserving the previous year.',
    problem: 'At rollover, staff need to know which class a pupil left, where they are going and which balances still belong to the old year.',
    steps: [
      ['Prepare the year', 'Set term dates, class order, sections and capacity. Check the following academic year is open before moving a class.'],
      ['Run the term', 'Use the same enrolment for class registers, assessments and student charges. Record transfers separately from promotion.'],
      ['Close each record', 'Review decisions in batches. Check the destination register, final-year exits and historical report cards before closing the old year.']
    ],
    benefits: ['Reconcile intake, departures and progression by year.', 'Start the next term with the correct class list.', 'Keep earlier results associated with the year they were earned.'],
    related: ['admissions-management', 'examinations-results']
  },
  {
    slug: 'student-information-system', name: 'Student information system',
    title: 'Find the right record, even after a class change',
    description: 'Manage a student’s admission number, family connections, documents and class history in the school register.',
    problem: 'Two students can share a name. A change in section should never require a second admission record or a second family contact list.',
    steps: [
      ['Identify the student', 'Look up the admission number and compare the name, date of birth and current section before editing.'],
      ['Verify the household', 'Review guardian contact details and link the right account. Siblings retain separate enrolments.'],
      ['Follow the timeline', 'Check the history of class changes and exits. Use the historical year when looking up an older result.']
    ],
    benefits: ['Resolve duplicate entries before importing another list.', 'Work from the enrolment for the selected academic year.', 'Open the correct child’s information using a linked account.'],
    related: ['parent-student-portals', 'attendance-management']
  },
  {
    slug: 'admissions-management', name: 'Admissions management',
    title: 'From a family enquiry to a confirmed class seat',
    description: 'Track school admission enquiries, review applications and enrol accepted students in an academic year, class and section.',
    problem: 'A family can ask about a place well before documents or a section are confirmed. An enquiry should not occupy a seat.',
    steps: [
      ['Capture the enquiry', 'Record the family contact and class of interest. Leave a clear follow-up for the next person in the admissions office.'],
      ['Review the application', 'Check required documents, guardian details and available seats. For a batch intake, inspect the CSV preview before committing.'],
      ['Verify admission', 'Confirm the admission number and class assignment. Find the new student in the register and check their fee setup.']
    ],
    benefits: ['Separate pending applications from enrolled students.', 'Receive confirmed names in the correct section.', 'Resolve missing information through a single admissions contact.'],
    related: ['student-information-system', 'fee-management']
  },
  {
    slug: 'attendance-management', name: 'Attendance management',
    title: 'Take the register and resolve exceptions',
    description: 'Record daily student attendance by class and section, correct individual entries and review totals with the school office.',
    problem: 'A missing mark and an absence mean different things. Treating them as the same can give families an incorrect attendance picture.',
    steps: [
      ['Choose the register', 'Select the date, class and section. Match the roster to active enrolments and check for recent transfers.'],
      ['Mark and review', 'Record the status of each pupil. On campuses with QR equipment, reconcile scans with the classroom register.'],
      ['Correct an exception', 'Reopen the saved register for a late arrival, amend the entry and verify the updated totals.']
    ],
    benefits: ['Spot incomplete registers before preparing reports.', 'Correct a saved entry without retyping the class.', 'Review attendance for a linked child and raise questions with the school.'],
    related: ['teacher-management', 'parent-student-portals']
  },
  {
    slug: 'fee-management', name: 'Fee management',
    title: 'Explain every charge on a student’s account',
    description: 'Set class fees, apply concessions, record payments and reconcile receipts against outstanding student balances.',
    problem: 'When a family pays only part of a term bill, the office needs to distinguish what has been collected from what remains due.',
    steps: [
      ['Review the charges', 'Choose the student and year. Check class charges, due dates, approved concessions and earlier receipts.'],
      ['Record collection', 'Select the fee heads and payment mode. Check the amount and reference before confirming the receipt.'],
      ['Reconcile the ledger', 'Compare the receipt with the new outstanding balance. For online payments, confirm the provider outcome before treating money as received.']
    ],
    benefits: ['Trace a payment back to its fee heads.', 'Direct account queries to the fee desk without handling money.', 'See the charges covered by a receipt and the remaining dues.'],
    related: ['student-information-system', 'integrations']
  },
  {
    slug: 'examinations-results', name: 'Examinations and results',
    title: 'Publish the right report card for the right year',
    description: 'Prepare examination schedules, enter marks by subject, review results and publish year-specific report cards before promotion.',
    problem: 'A missing internal assessment or a mark above the maximum can distort a class result. Review the components before families see the report.',
    steps: [
      ['Define the assessment', 'Choose the session, class and subjects. Confirm the dates and the maximum marks for each component.'],
      ['Check marks', 'Have assigned staff enter marks, review missing scores and verify subject totals against the marking scheme.'],
      ['Publish and archive', 'Release approved results, open a report card for that year and retain the record when the student moves up.']
    ],
    benefits: ['Separate draft marks from published results.', 'Review subject scores before release.', 'Read a report for the selected year after promotion.'],
    related: ['school-management-software', 'timetable-management']
  },
  {
    slug: 'timetable-management', name: 'Timetable management',
    title: 'See a teaching week from both sides of the desk',
    description: 'Organise periods by class, subject and teacher. Review the planned teaching week with staff before sharing it with students.',
    problem: 'A class timetable may look complete while the same teacher is expected in two rooms. Check both views before using a new schedule.',
    steps: [
      ['Prepare assignments', 'Confirm the class, section and subject list against the staff responsible for teaching each subject.'],
      ['Arrange periods', 'Place classes against the days and time slots used on campus. Check breaks and shared spaces as part of the review.'],
      ['Review with staff', 'Compare the weekly class schedule with each teacher’s commitments. Resolve overlaps before announcing changes.']
    ],
    benefits: ['Use a repeatable scheduling checklist.', 'Check the day’s classes against assigned subjects.', 'Plan books and travel around the published day.'],
    note: 'Ask for a walkthrough of your scheduling rules. Automatic availability and conflict coverage are still under verification.',
    related: ['teacher-management', 'attendance-management']
  },
  {
    slug: 'teacher-management', name: 'Teacher management',
    title: 'Give teachers a clear class and subject list',
    description: 'Connect teacher profiles to classes and subjects so that attendance, homework and assessment work starts with the right roster.',
    problem: 'A change in teaching responsibility can affect registers and assessment work across several sections.',
    steps: [
      ['Confirm the profile', 'Verify the teacher’s school account and staff details before assigning classroom responsibilities.'],
      ['Map responsibilities', 'Review the class, subject and section together. Distinguish class teacher duties from subject teaching.'],
      ['Verify the handover', 'Check the incoming teacher’s class list, timetable and open work. Confirm the previous assignment has been reviewed.']
    ],
    benefits: ['Review teaching responsibilities during staffing changes.', 'Find the correct roster for the lesson.', 'Know which teacher handles a subject or class query.'],
    related: ['timetable-management', 'examinations-results']
  },
  {
    slug: 'parent-student-portals', name: 'Family access management',
    title: 'Manage family access to school records',
    description: 'Give families access to the attendance, homework and fee details of their linked children. Students use their own school account.',
    problem: 'A guardian managing two school schedules needs a reliable way to tell whose homework, attendance or payment is on screen.',
    steps: [
      ['Connect the account', 'The school checks the guardian relationship and connects each child’s record. Registration alone does not grant access to a student.'],
      ['Switch children', 'Select a linked child and confirm the displayed class before reviewing homework, attendance and charges.'],
      ['Resolve a question', 'Use the date, assignment name or receipt reference when asking the school about a discrepancy.']
    ],
    benefits: ['Control which family accounts are linked.', 'Share work through the class record.', 'Review each child’s tasks and charges in context.'],
    related: ['mobile-apps', 'student-information-system']
  }
];

export const questions = [
  ['How can we evaluate the ERP with our school’s workflow?', 'Request a demo with your school size and priorities. Ask to follow one example from admission through class attendance, fee collection and an annual report. Leave real student data out of the request.'],
  ['Can we move records from spreadsheets?', 'The admissions workflow includes CSV preview. Check duplicate admission numbers and class mappings first. Historical results, receipts and documents need a separate migration review.'],
  ['Who controls access to pupil records?', 'School administrators assign staff roles and verify family relationships before linking an account to specific children. Review these links during onboarding and when enrolment changes.'],
  ['Do online payments and messages work immediately?', 'They require the right modules, provider configuration and verification for your school. Confirm gateway charges and message delivery with the team before rollout.'],
  ['Can we use our own school identity?', 'The portal supports a school name, logo, sign-in message and accent colour. Domain availability is a preliminary check. Activation and DNS setup are separate.'],
  ['How is a plan priced?', 'The public catalogue shows the billing cycle and limits of each published plan. Ask for a quote if you need a different campus count, migration support, extra modules or provider services.']
];

export const guides = [
  {
    slug: 'resources/register-migration', name: 'A register migration checklist',
    title: 'Move a class register without losing its history',
    description: 'A practical sequence for an office team preparing admission records, checking a CSV preview and reconciling a new roster.',
    sections: [
      ['Agree on the source', 'Choose a dated register signed off by the office. Keep a read-only copy in school storage. Assign one person to log changes made during migration.'],
      ['Match by admission number', 'Separate a transfer between sections from a new admission. Check leading zeroes, spelling variants, dates and empty guardian fields. Reconcile siblings individually.'],
      ['Start with one section', 'Map the year, class and section before uploading a small batch. Inspect the CSV preview, resolve each rejected row and record the accepted count.'],
      ['Reconcile after import', 'Compare the source total with active enrolments and separately count transfers and departures. Check a family link and a fee obligation before admitting the next batch.']
    ], related: ['admissions-management', 'student-information-system']
  },
  {
    slug: 'resources/fee-reconciliation', name: 'A daily fee reconciliation guide',
    title: 'Close the fee desk with a traceable balance',
    description: 'Use receipts, bank references and student ledgers to investigate the difference between a school collection and a settlement.',
    sections: [
      ['Set the cut-off', 'Choose the school date and the counter or payment mode. Keep receipts from a later shift outside this comparison.'],
      ['Pair each collection', 'Compare cash against the cash sheet. Pair online receipts with gateway references and check pending payments separately from confirmed collections.'],
      ['Explain exceptions', 'A delayed settlement, concession and refund have different effects. Record the reason and reference for each difference before escalating a correction.'],
      ['Reopen the ledger', 'Review affected student accounts and confirm the balance still due. Ask another staff member to review unresolved items at handover.']
    ], related: ['fee-management', 'integrations']
  },
  {
    slug: 'resources/year-end', name: 'Year-end handover',
    title: 'What to check before promoting a class',
    description: 'Coordinate exam publication, promotion decisions, destination capacity and historical report checks before the office closes the year.',
    sections: [
      ['Freeze the source roster', 'Review transfers and withdrawals with the class teacher. Agree on the complete list of pupils for whom a decision is required.'],
      ['Check results in context', 'Open the exam in its original academic year. Review component totals, unresolved marks and publication status with the exam coordinator.'],
      ['Verify the receiving class', 'Check next-year dates, destination sections and available seats. Record repeat and exit decisions separately from promotions.'],
      ['Test a historical lookup', 'Find a promoted pupil in the destination register. Open the previous year’s report and compare the old class, marks and outstanding fee records before final closure.']
    ], related: ['examinations-results', 'school-management-software']
  },
  {
    slug: 'resources/erp-comparison', name: 'School ERP comparison',
    title: 'Compare school software with the same five tasks',
    description: 'A buying guide for principals comparing spreadsheets, separate school tools and a connected student information system.',
    sections: [
      ['Ask every team to show the same work', 'Admit one student, change a section, correct an absence, collect part of a fee and print last year’s report. Use synthetic records. Note where a second person must re-enter information.'],
      ['Compare the handovers', 'A spreadsheet can be adequate for a small single-office list. When several teams update the same record, check ownership, change history and what happens when two people make a correction.'],
      ['Check the exit path', 'Ask for a sample data export and a walkthrough of access removal. Include one parent with two children and one teacher changing classes.'],
      ['Compare total cost', 'Use the same enrolment and term length. List included modules, onboarding, support, storage and provider charges separately. Record unanswered questions before scoring.']
    ], related: ['features', 'pricing']
  }
];

const page = (slug, name, title, description, sections) => ({ slug, name, title, description, sections });
export const pages = [
  page('', 'Home', 'School management software for Indian schools', 'Evaluate ArionSchool ERP for your school or multi-campus group. Connect admissions, teaching, fees and results, and request a demonstration with ArionexTech.'),
  page('features', 'Features', 'School ERP features for every team', 'Explore 30 workflows, from admissions and attendance to fee collection and year-end reporting. Choose the tasks your school wants to test.'),
  page('solutions', 'Solutions', 'Choose a starting point for your team', 'Compare how principals, administrators, teachers, accounts teams and families use the same school records.'),
  ...modules,
  page('mobile-apps', 'Mobile applications', 'One school management app for four roles', 'Review the parent, teacher, student and administrator mobile experiences and the installation checks required for a school pilot.', [
    ['For families', 'The parent experience includes child selection, fees and notices. The student workspace includes course access, a digital ID and QR attendance on supported campuses.'],
    ['For staff', 'Teacher screens cover class attendance, homework and timetable access. The administrator experience includes approvals and gate-pass records. Ask to verify your exact permissions on a pilot device.'],
    ['Before installing', 'Android and iOS release signing and store availability are pending. Use the mobile web portal in the meantime. Push delivery, offline sync and camera behaviour require device acceptance.']
  ]),
  page('integrations', 'Integrations', 'Connect the services your school uses', 'Check what a school needs for online fee payments, Google sign-in, email, messaging and QR attendance before enabling each integration.', [
    ['Payments', 'The fee desk supports recording payments and has a Razorpay connection. Live collection needs merchant onboarding, valid keys and verification of payment and settlement events.'],
    ['Identity and email', 'Google sign-in depends on the authorised portal domain. Password reset messages need working outgoing email and a link to the correct school portal. Email and password sign-in is separate.'],
    ['School communication', 'Verify sender accounts, consent and delivery callbacks before using SMS or WhatsApp. A saved notice is distinct from confirmation that a provider delivered a message.'],
    ['Attendance equipment', 'Test a real scan on site, including a repeated scan and a pupil from another campus. Keep a manual register available during the pilot.']
  ]),
  page('pricing', 'Pricing', 'School ERP pricing', 'Estimate your first year at ₹1 per student per month with the launch offer. Compare published plans and ask for a renewal quote.'),
  page('about', 'About', 'ArionSchool ERP by ArionexTech', 'Meet the product behind the school portal and learn how ArionexTech approaches a school rollout, from the first register to year-end review.', [
    ['Why we start with the register', 'An admission creates a record that teachers, the office and families will use for years. We build around that continuity so a class move does not erase the history of a pupil.'],
    ['How a pilot works', 'Choose one section, agree on staff responsibilities and check the roster, attendance and fee ledger together. Confirm a family can see the right child before inviting the wider community.'],
    ['What to bring to a demo', 'Tell us your approximate student count, number of campuses and the workflow that consumes the most staff time. Use examples without names or other student identifiers.']
  ]),
  page('contact', 'Contact', 'Book a school demo', 'Speak with ArionexTech about a walkthrough, a school-specific quotation or a product question. Tell us which workflow you want to see.'),
  page('blog', 'Blog', 'How to run a parent and teacher app pilot', 'A field guide for school leaders preparing a pilot with one class, a teacher, a school administrator and two family accounts.', [
    ['Start with a decision', 'Pick one handover that tends to fail. For example, the office may get calls from families who cannot see revised homework. Agree who owns each correction before opening the app.'],
    ['Run a short lesson', 'Ask the teacher to set an assignment for one section. Sign in with a student from that section, submit an answer and request a revision. Check that the family can distinguish the new feedback from the original instructions.'],
    ['Test the wrong account', 'Switch to a sibling in another section. The assignment must disappear. Repeat after closing and reopening the app, then sign out before handing the device to the next person. Use test records throughout.'],
    ['Decide whether to expand', 'List any missing work, unexpected access and calls to the office. Assign an owner to each problem and repeat the same lesson after the fixes. Expand to another class only when the school can explain every handover.']
  ]),
  page('book-a-demo', 'Book a demo', 'Plan a school ERP walkthrough', 'Choose a process to test with ArionexTech. Bring your class structure, fee rules and reporting needs. Please leave student records out of the request.'),
  page('resources', 'Resources', 'Practical guides for school teams', 'Use these office checklists to compare ERP products, migrate records, reconcile daily collections and prepare for the next year.'),
  ...guides,
  page('faq', 'FAQs', 'Questions schools ask before a pilot', 'Find answers on spreadsheet migration, parent access, school branding, pricing and the provider checks needed for launch.'),
  page('privacy', 'Privacy policy', 'How this website uses information', 'Read what the public site collects when you request a demo, how to ask about a record and where to take school account questions.', [
    ['Enquiry information', 'When you submit a request we record the school, your contact details, the request type and any optional details you supply in the company CRM. We use them to respond, organise follow-up and prepare a proposal. Please do not send pupil information.'],
    ['Attribution and access', 'The request can include the referring page, selected plan and campaign labels from the link you followed. These labels may be kept in the browser tab for this visit. Authorised company staff use the CRM to handle enquiries. Hosting and communications providers may process request data.'],
    ['School accounts', 'Portal records are managed separately by the school. Contact your school for corrections to academic records, access requests or family links.'],
    ['Questions or removal requests', 'Use the contact form and choose General question. Give the contact email used for your enquiry and describe the request without attaching sensitive records. The team may need to verify your identity before making changes.']
  ]),
  page('terms', 'Terms and conditions', 'Using the ArionSchool website', 'Review the terms for requesting a school demonstration, evaluating the software and discussing a proposal with ArionexTech.', [
    ['Website use', 'Use this website to evaluate ArionSchool ERP or to reach your existing school portal. Provide accurate contact information and submit enquiries only on your own behalf or for a school you represent.'],
    ['Examples and requests', 'A portal name check does not reserve the address. An enquiry does not by itself create a subscription or confirm a meeting time.'],
    ['Commercial scope', 'Review the written offer for the billing period, limits, applicable charges and provider requirements. The agreement with the school sets the terms of service, support and cancellation.'],
    ['Acceptable use', 'Do not submit misleading requests, interfere with service operation or attempt to access another person’s records. Report a problem using the contact form without sending passwords or personal student data.']
  ]),
  page('security', 'Data protection', 'Protect access to school records', 'Review account boundaries, school separation, backup testing and the questions to ask before moving school information into a pilot.', [
    ['Access by responsibility', 'The school assigns staff accounts and connects family records. Before launch, review which classes each teacher can access and which children each parent sees. Remove access when responsibilities change.'],
    ['Separation and recovery', 'The API checks school and role context for protected workflows. Ask for evidence covering the modules you plan to enable. Recovery testing uses encrypted database archives and a separate restore target. Production recovery schedules require operator verification.'],
    ['Report a concern', 'Tell your school immediately if you see an unexpected record. For a platform concern, send the page name and time through General question. Leave out passwords, authentication links and student data.']
  ]),
  page('login', 'Portal access', 'Open your school portal', 'Sign in with an existing school account or request a reset link. Staff, parents and students use the school portal assigned to them.'),
  page('404', 'Page not found', 'We couldn’t find that page', 'Check the address or return to the school software directory.'),
  page('500', 'Service unavailable', 'This page is temporarily unavailable', 'Try again later or use the school portal if you already have access.')
];
export const pathFor = slug => slug ? '/' + slug + '/' : '/';
export const bySlug = Object.fromEntries(pages.map(item => [item.slug, item]));
export const slugFor = path => {
  const slug = path.replace(/^\/|\/$/g, '').replace(/^(404|500)\.html$/, '$1');
  return Object.hasOwn(bySlug, slug) ? slug : '404';
};
