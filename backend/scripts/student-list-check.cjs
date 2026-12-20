// Isolated HTTP benchmark. Test records exist only in the disposable test database.
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const Student = require('../models/Student');

test('roster paging, school search and dashboard with a shared import timestamp', async t => {
  assert.equal(process.env.ARION_ISOLATED_TEST, '1');
  const db = new URL(process.env.MONGODB_URI);
  assert.equal(db.hostname, '127.0.0.1');
  assert.match(db.pathname, /^\/arion_staging_[a-f0-9]{16}$/);
  await mongoose.connect(process.env.MONGODB_URI);
  t.after(() => mongoose.disconnect());
  const campus = await require('../models/SchoolCampus').create({ name: 'Paging QA', code: 'PAGEQA',
    owner:{name:'Office',email:'office@example.org',mobile:'9000000011'},
    address:{street:'Street',city:'Test',state:'Test',pincode:'000000'} });
  const login = { identifier:'page@example.org', password:'PagingTests189' };
  await require('../models/User').create({ franchise:campus.id, role:'school_admin',
    email:login.identifier, name:'Paging QA', password:login.password });
  const createdAt = new Date();
  const rows = Array.from({length:1251}, (_,i) => ({
    user: new mongoose.Types.ObjectId(), franchise:i < 1250 ? campus._id : new mongoose.Types.ObjectId(),
    studentId:'P-' + i, enrollmentNumber:'EN-' + i, createdAt,
    contactInfo:{ email:'case' + i + '@example.org' },
    personalInfo:{firstName:i >= 1249 ? 'UniqueQuery' : 'Test', lastName:'Pupil'}
  }));
  await Student.insertMany(rows);
  const base = 'http://127.0.0.1:' + process.env.PORT + '/api/';
  const auth = await fetch(base + 'auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(login) });
  assert.equal(auth.status,200);
  const { token } = await auth.json();
  const get = async (route, status = 200) => {
    const start = performance.now();
    const response = await fetch(base + route, {headers:{authorization:'Bearer ' + token}});
    const body = await response.json();
    assert.equal(response.status, status, route + ' ' + body.message);
    console.log(route, response.status, Math.round(performance.now() - start) + 'ms');
    return body;
  };
  for (const mode of ['','picker=true&']) {
    const one = await get('students?' + mode + 'page=1&limit=500');
    const two = await get('students?' + mode + 'page=2&limit=100');
    const last = await get('students?' + mode + 'page=13&limit=100');
    assert.equal(one.total,1250);
    assert.equal(one.totalPages,13);
    assert.equal(last.count,50);
    assert.equal(new Set([...one.data,...two.data].map(s => s._id)).size,200);
    const search = await get('students?' + mode + 'search=UniqueQuery');
    assert.equal(search.total,1);
    assert.equal(search.data[0].studentId,'P-1249');
  }
  for (const bad of ['page=-1','limit=0','page=2.5','limit=2x','search=a&search=b']) await get('students?' + bad,400);
  await get('reports/dashboard-stats');
  await get('attendance/stats');
});
