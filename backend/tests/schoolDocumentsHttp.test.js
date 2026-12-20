const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Campus = require('../models/SchoolCampus');
const Student = require('../models/Student');
const User = require('../models/User');
const { createCanvas } = require('canvas');

test('family documents follow the linked pupil, school and revocation state', {
  skip: process.env.ARION_ISOLATED_TEST !== '1'
}, async t => {
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(() => mongoose.disconnect());
  const base = 'http://127.0.0.1:' + process.env.PORT + '/api';
  async function campus(code) {
    return Campus.create({ name: 'Document checks ' + code, code,
      owner: { name: 'School Office', email: code + '@example.org', mobile: '9999999999' },
      address: { street: 'Test Road', city: 'Test City', state: 'Test State', pincode: '000000' } });
  }
  const a = await campus('DOC01'), b = await campus('DOC02');
  async function actor(role, school, label) {
    const password = 'Documents!Isolated123';
    const user = await User.create({ role, name: 'Document ' + label, email: 'doc-' + label + '@example.org',
      password, franchise: school._id });
    const response = await fetch(base + '/auth/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ identifier:user.email,password })
    });
    assert.equal(response.status,200);
    return { user, token: (await response.json()).token };
  }
  const parent = await actor('parent',a,'guardian');
  const pupil = await actor('student',a,'student');
  const other = await actor('student',a,'classmate');
  const admin = await actor('school_admin',a,'local');
  const remote = await actor('school_admin',b,'remote');
  async function enroll(actor, code) {
    return Student.create({ studentId: code, enrollmentNumber:'ENR-' + code, franchise:a._id,
      user:actor.user._id, personalInfo:{ firstName:'Test', lastName:code },
      contactInfo:{ email:actor.user.email } });
  }
  const first = await enroll(pupil,'DOC01A'), second = await enroll(other,'DOC01B');
  await User.updateOne({ _id:parent.user._id }, { $set:{linkedStudents:[first._id]} });
  const png = createCanvas(20,20).toBuffer('image/png');
  async function call(who, path, status, method = 'GET') {
    const r = await fetch(base + path, { method, headers:who ? {Authorization:'Bearer ' + who.token} : {} });
    assert.equal(r.status,status,method + ' ' + path + ' as ' + who?.user.name);
    if (status !== 200) { await r.text(); return; }
    if (method === 'GET') assert.match(r.headers.get('cache-control'),/no-store/);
    if (r.headers.get('content-type').includes('image/png')) {
      assert.deepEqual(Buffer.from(await r.arrayBuffer()), png);
      return;
    }
    return (await r.json()).data;
  }
  for (const [prefix, Model] of [
    ['/id-cards',require('../models/IdCard')], ['/marksheets',require('../models/Marksheet')],
    ['/student-certificates',require('../models/StudentCertificate')]
  ]) {
    await t.test(prefix, async () => {
      const insert = async student => (await Model.create({
        totalMarks: 20, totalObtainedMarks: 16, percentage: 80, grade: 'B',
        student:student._id, franchise:a._id, file:png, status:'active', issueDate:new Date()
      }))._id;
      const id = await insert(first), otherId = await insert(second);
      const items = await call(parent,prefix + '/my?student=' + first._id,200);
      const list = Array.isArray(items) ? items : [items];
      assert.deepEqual(list.map(x => x._id), [String(id)]);
      assert.equal(list[0].file,undefined);
      await call(parent,prefix + '/my?student=' + second._id,404);
      await call(parent,prefix + '/my?student=invalid',400);
      for (const kind of ['/download/','/preview/']) {
        const route = prefix + kind;
        await call(null,route + id,401);
        for (const authorized of [pupil,parent,admin]) await call(authorized,route + id,200);
        for (const unrelated of [other,remote]) await call(unrelated,route + id,404);
        await call(parent,route + otherId,404);
        await call(pupil,route + otherId,404);
      }
      if (prefix === '/marksheets') {
        await call(remote,prefix + '/' + id,404,'DELETE');
        await call(admin,prefix + '/' + id,200,'DELETE');
        assert.equal(await Model.exists({_id:id}),null);
      } else {
        await Model.updateOne({_id:id},{$set:{status:'revoked'}});
        await call(parent,prefix + '/download/' + id,404);
        await call(parent,prefix + '/preview/' + id,404);
      }
      await Model.deleteMany({_id:{$in:[id,otherId]}});
    });
  }
});
