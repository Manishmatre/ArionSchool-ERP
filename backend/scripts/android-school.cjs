/* Run via isolated-check.js only, on the disposable ArionQA188 AVD. */
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const mongoose = require('mongoose');
const test = require('node:test');
const serial = 'emulator-5568';
const adb = (...args) => {
  const call = () => execFileSync('adb', ['-s', serial, ...args], { encoding:'utf8', timeout:35000 });
  try { return call(); } catch (error) {
    // A failed connection means the command never reached the emulator.
    if (/cannot connect to daemon|daemon still not running/.test(error.stderr)) return call();
    throw error;
  }
};
const shell = (...args) => adb('shell', ...args);
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const app = 'com.seseducare.lms';
const shot = tag => fs.writeFileSync('logs/avd-' + tag + '.png', execFileSync('adb', ['-s',serial,'exec-out','screencap','-p'],{maxBuffer:8000000}));
const getNodes = () => {
  const xml = shell('uiautomator dump /sdcard/school-qa.xml >/dev/null && cat /sdcard/school-qa.xml');
  return [...xml.matchAll(/<node ([^>]+)/g)].map(m => Object.fromEntries([...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map(a => [a[1],a[2]])));
};
const label = row => row['content-desc'] || row.text || '';
const find = async (pattern, press = false, input = false) => {
  console.log(press ? 'Press' : 'Check', String(pattern));
  const until = Date.now() + 65000;
  let nodes;
  while (Date.now() < until) {
    try { nodes = getNodes(); } catch { nodes = []; }
    const matches = nodes.filter(row => (!input || row.class === 'android.widget.EditText')
      && (pattern.test(label(row)) || pattern.test(row.text || '')));
    const item = matches.find(row => row.clickable === 'true') || matches[0];
    if (item) {
      const [x,y,x2,y2] = item.bounds.match(/\d+/g).map(Number);
      if (press) shell('input','tap', String(Math.floor((x+x2)/2)),String(Math.floor((y+y2)/2)));
      return item;
    }
    if (nodes.some(row => row.scrollable === 'true') && !/Student ID|Enter your password|^.*Sign In/.test(pattern.source)
        && (press || pattern.source === 'pending') && Date.now() > until - 60000) swipe();
    await delay(450);
  }
  throw Error(String(pattern) + ' missing from ' + nodes.map(label).filter(Boolean).join(' | ').slice(0,600));
};
const tap = pattern => find(pattern, true);
async function enter(pattern, value) {
  await find(pattern, true, true);
  await delay(600);
  shell('input text ' + value.replaceAll(' ', '%s') +
    '; sleep 0.4; if dumpsys input_method | grep -E "mInputShown=true|isInputViewShown=true" >/dev/null; then input keyevent KEYCODE_BACK; fi');
  await delay(400);
}
const start = () => shell('am','start','-n',app + '/.MainActivity');
const back = () => shell('input keyevent KEYCODE_BACK');
const swipe = () => shell('input swipe 380 1080 380 340 350');

test('Android emulator UI on the isolated school AVD', { timeout: 1500000 }, async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  assert.match(adb('emu','avd','name'), /^ArionQA188\s/);
  await mongoose.connect(process.env.MONGODB_URI);
  const reverse = () => adb('reverse','tcp:5188','tcp:' + process.env.PORT);
  reverse();
  adb('reverse','tcp:8081','tcp:8188');
  t.after(async () => {
    await mongoose.disconnect();
    adb('reverse','--remove','tcp:5188');
  });
  const campus = await require('../models/SchoolCampus').create({ name: 'Mobile QA', code:'MOBQA',
    owner:{name:'Office',email:'office@example.org',mobile:'9000000011'},
    address:{street:'Street',city:'Test',state:'Test',pincode:'000000'} });
  const password = 'MobileQa1889';
  const admin = await require('../models/User').create({ name:'School Mobile', email:'mobile@example.org', password,
    franchise:campus._id, role:'school_admin' });
  const { faculty, guardian, learner, pupil, staff, admission, concession, grade, section, subject } = await require('./mobile-fixtures.cjs')(campus, {password});
  const login = async user => {
    console.log('Android login', user.role);
    shell('am','force-stop',app);
    shell('pm','clear',app);
    shell('pm','grant',app,'android.permission.POST_NOTIFICATIONS');
    start();
    await delay(4200);
    await enter(/Student ID, Roll No/i, user.email);
    await enter(/Enter your password/i,password);
    await tap(/^Sign In$/i);
    await find(new RegExp(user.name,'i'));
    shot(user.role);
  };
  const records = async (button, content, tag) => {
    await tap(button);
    await find(content);
    if (tag) shot(tag);
    back();
    await delay(500);
  };
  const logout = async () => {
    await tap(/^Profile$/i);
    await tap(/Sign out/i);
    await tap(/^Log Out$/i);
    await find(/Student ID, Roll No/i);
    shell('am','force-stop',app);
    start();
    await find(/Student ID, Roll No/i);
    console.log('Android signed out and restarted');
  };
  const post = async (actor, route, body) => {
    const url = 'http://127.0.0.1:' + process.env.PORT + '/api/';
    const headers = { 'Content-Type':'application/json' };
    const auth = await fetch(url + 'auth/login', { method:'POST', headers, body:JSON.stringify({identifier:actor.email,password}) });
    assert.equal(auth.status,200);
    headers.Authorization = 'Bearer ' + (await auth.json()).token;
    const response = await fetch(url + route, { method:'POST', headers, body:JSON.stringify(body) });
    const result = await response.json();
    assert.ok(response.ok && result.success, result.message);
    return result.data;
  };
  const tasks = {
    async grading() {
      const homework = await post(faculty,'homework',{title:'Angle sum', schoolClass:grade.id,
        section:section.id, subject:subject.id, maxMarks:10,
        dueDate:new Date(Date.now()+86400000).toISOString().slice(0,10)});
      await post(learner,'homework/submit',{homeworkId:homework._id,studentNotes:'180 degrees'});
      await login(faculty);
      await tap(/^Assignments$/i);
      await tap(/^Review submissions$/i);
      await find(/180 degrees/);
      await enter(/Marks out of 10/i,'9');
      await enter(/^Feedback$/i,'Correct now');
      await tap(/^Save grade$/i);
      await find(/9 \/ 10 marks/);
      shot('teacher-grade');
      const record = await require('../models/HomeworkSubmission').findOne({student:pupil.id});
      assert.equal(record.marksObtained,9);
      assert.equal(record.teacherFeedback,'Correct now');
      await login(learner);
      shell('am','force-stop',app);
      start();
      await find(/Learner/i);
      await tap(/^Homework$/i);
      await find(/Correct now/);
      await find(/9 \/ 10 marks/);
      shot('learner-grade');
      back();
      await logout();
    },
    async family() {
      await login(guardian);
      await tap(/First Child/i);
      await find(/M-First/i);
      await tap(/^Timetable$/i);
      await tap(/^Mon$/i);
      await find(/Geometry/i);
      shot('schedule');
      back();
      await records(/^Homework$/i, /No assignments for this section/i);
      await records(/^Report cards$/i, /No Marksheets Issued Yet/i);
      await records(/^Certificates$/i, /No Certificates Issued Yet/i);
      await records(/^School notices$/i, /No Announcements/i);
      await logout();
    },
    async study() {
      await login(learner);
      await records(/^Attendance$/i, /No attendance recorded/i);
      await records(/^Fees and receipts$/i, /900.00/);
      await records(/^Report cards$/i, /No Marksheets Issued Yet/i);
      await records(/^Online exams$/i, /No Official Exams Scheduled/i, 'exams');
      await records(/^Practice tests$/i, /No Enrolled Courses/i);
      await records(/^Online classes$/i, /No Live Classes Scheduled/i);
      await tap(/^Classes$/i);
      await find(/No Enrolled Courses Found/i);
      await logout();
    },
    async office() {
      await login(admin);
      await records(/School Fee Collections/i, /Collected today/i, 'fee-summary');
      await tap(/^Approvals$|Approvals Hub/i);
      for (const [tab, content, row] of [
        [/^Fee concessions$/i,/Review tuition/i,concession],
        [/^Admissions$/i,/Verified Applicant/i,admission]
      ]) {
        await tap(tab);
        await find(content);
        await tap(/^Approve$/i);
        await tap(/^Confirm approve$/i);
        await find(/No pending requests/i);
        const current = await row.constructor.findById(row.id);
        assert.equal(current.status,'approved');
        if (row === admission) {
          assert.equal(current.pipelineStage,'fee_payment');
          assert.ok(!current.convertedToStudent);
        }
        console.log('Approved',String(tab));
      }
      await logout();
    },
    async teaching() {
      await login(faculty);
      await tap(/^My schedule$/i);
      await tap(/^Mon$/i);
      await find(/Geometry/i);
      shot('teacher-schedule');
      await tap(/^Home$/i);
      await records(/^School notices$/i,/No Announcements/i);
      await tap(/^Staff leave$/i);
      await enter(/Reason/i, 'Personal appointment');
      await tap(/^Request leave$/i);
      await find(/pending/i);
      const leave = await require('../models/LeaveApplication').findOne({staff:staff.id});
      assert.equal(leave.status,'pending');
      back();
      await logout();
    }
  };
  try {
    if (process.env.ARION_DEVICE_CHECKS) {
      const checks = process.env.ARION_DEVICE_CHECKS.split(',');
      for (const key of checks) {
        await t.test(key, async () => {
          try { await tasks[key](); }
          catch (error) { shot(key + '-failure'); throw error; }
        });
      }
      return;
    }
    await login(faculty);
    await tap(/^Class register$/i);
    await find(/First Child/i);
    await tap(/^present$/i);
    await tap(/^Save attendance$/i);
    await find(/Attendance saved/i);
    assert.equal((await require('../models/Attendance').findOne({ student:pupil.id })).status,'present');
    await tap(/^Homework\b/i);
    await tap(/^Post homework$/i);
    await enter(/Assignment title/i,'Triangles');
    await tap(/^Publish homework$/i);
    await find(/Triangles/);
    shot('published');
    assert.equal(String((await require('../models/Homework').findOne()).teacher), staff.id);
    console.log('Android teacher published and marked');
    await login(learner);
    await tap(/^Homework$/i);
    await enter(/Your answer/i,'180 degrees');
    await tap(/^Submit answer$/i);
    await find(/Submitted/);
    shot('submitted');
    assert.equal((await require('../models/HomeworkSubmission').findOne({student:pupil.id})).studentNotes,'180 degrees');
    back();
    await find(/Learner/);
    shell('input keyevent KEYCODE_HOME');
    start();
    await find(/Learner/);
    console.log('Android student submitted and resumed');
    await login(guardian);
    await tap(/Second Child/i);
    await find(/M-Second/i);
    await tap(/First Child/i);
    await find(/M-First/i);
    await tap(/^Fees and receipts$/i);
    await find(/900.00/);
    back();
    await tap(/^Attendance$/i);
    await find(/present · full day/i);
    shot('family-register');
    adb('reverse','--remove','tcp:5188');
    await tap(/^Refresh$/i);
    await find(/^Retry$/i);
    shot('offline');
    reverse();
    await tap(/^Retry$/i);
    await find(/present · full day/i);
    console.log('Android offline refresh and reconnect');
    back();
    await tap(/^Leave requests$/i);
    await enter(/Reason/i,'Medical visit');
    await tap(/^Request leave$/i);
    await find(/pending/i);
    shot('parent-leave');
    const row = await require('../models/LeaveApplication').findOne({ student:pupil.id });
    assert.equal(row.status,'pending');
    console.log('Android guardian switched child and applied');
    await login(admin);
    await tap(/^Approvals$|Approvals Hub/i);
    await find(/Medical visit/);
    await tap(/^Reject$/i);
    await tap(/^Confirm reject$/i);
    await find(/No pending requests/);
    assert.equal((await row.constructor.findById(row.id)).status,'rejected');
    shot('office-review');
    console.log('Android office reviewed');
    await logout();
  } catch (error) {
    shot('failure');
    throw error;
  }
});
