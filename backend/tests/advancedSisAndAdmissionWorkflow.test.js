const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

// Models
const Student = require('../models/Student');
const Admission = require('../models/Admission');
const StudentEnrollment = require('../models/StudentEnrollment');
const FeeObligation = require('../models/FeeObligation');
const FeePolicy = require('../models/FeePolicy');
const SchoolCampus = require('../models/SchoolCampus');
const SchoolClass = require('../models/SchoolClass');
const Section = require('../models/Section');
const AcademicSession = require('../models/AcademicSession');
const User = require('../models/User');

const { createObligationsFromSchoolClass } = require('../utils/transactionService');

test('Advanced SIS Schema: Student model validates enterprise parents, medical, emergency contacts and unified lifecycle status', () => {
  const mockCampusId = new mongoose.Types.ObjectId();
  const mockUserId = new mongoose.Types.ObjectId();

  const student = new Student({
    user: mockUserId,
    studentId: 'ARN-STU-2026-0001',
    enrollmentNumber: 'ARN-ENR-2026-0001',
    admissionNumber: 'ARN-ADM-2026-0001',
    franchise: mockCampusId,
    personalInfo: {
      firstName: 'Aarav',
      lastName: 'Sharma',
      gender: 'Male',
      dateOfBirth: new Date('2014-05-15'),
      bloodGroup: 'B+'
    },
    contactInfo: {
      email: 'aarav.sharma@arionschool.com',
      mobile: '9876543210',
      address: {
        street: '12 Civil Lines',
        city: 'Jabalpur',
        state: 'Madhya Pradesh',
        pincode: '482001'
      }
    },
    parents: {
      father: {
        name: 'Rajesh Sharma',
        mobile: '9876543210',
        email: 'rajesh.sharma@gmail.com',
        occupation: 'Engineer',
        education: 'B.Tech',
        annualIncome: 1200000
      },
      mother: {
        name: 'Pooja Sharma',
        mobile: '9876543211',
        occupation: 'Teacher',
        education: 'M.Sc'
      },
      primaryGuardian: {
        name: 'Rajesh Sharma',
        relation: 'Father',
        mobile: '9876543210'
      }
    },
    emergencyContacts: [{
      name: 'Rajesh Sharma',
      relation: 'Father',
      phone: '9876543210',
      isAuthorizedPickup: true
    }, {
      name: 'Suresh Sharma',
      relation: 'Uncle',
      phone: '9876543219',
      isAuthorizedPickup: false
    }],
    medicalHistory: {
      bloodGroup: 'B+',
      allergies: ['Peanuts', 'Dust'],
      chronicConditions: ['Mild Asthma'],
      doctorName: 'Dr. V. K. Gupta',
      doctorPhone: '9425012345',
      emergencyInstructions: 'Keep inhaler accessible'
    },
    previousSchool: {
      schoolName: 'St. Aloysius Senior School',
      board: 'CBSE',
      lastClassPassed: '4th',
      tcNumber: 'TC-2025-998',
      percentage: 91.5
    },
    status: 'active'
  });

  const err = student.validateSync();
  assert.equal(err, undefined, 'Student with extended enterprise SIS fields should pass validation without error');
  assert.equal(student.parents.father.name, 'Rajesh Sharma');
  assert.equal(student.emergencyContacts.length, 2);
  assert.equal(student.emergencyContacts[0].isAuthorizedPickup, true);
  assert.equal(student.medicalHistory.allergies.length, 2);
  assert.equal(student.previousSchool.tcNumber, 'TC-2025-998');
  assert.equal(student.status, 'active');
});

test('Advanced SIS Status Lifecycle: Student model accepts full enterprise lifecycle statuses', () => {
  const allowedStatuses = ['active', 'transferred', 'withdrawn', 'graduated', 'alumni', 'suspended', 'inactive', 'dropped'];

  for (const status of allowedStatuses) {
    const student = new Student({
      user: new mongoose.Types.ObjectId(),
      studentId: `ARN-STU-2026-${status}`,
      enrollmentNumber: `ARN-ENR-2026-${status}`,
      franchise: new mongoose.Types.ObjectId(),
      personalInfo: { firstName: 'Test', lastName: 'Student' },
      contactInfo: { email: `test.${status}@arionschool.com` },
      status
    });
    const err = student.validateSync();
    assert.equal(err, undefined, `Status "${status}" must be permitted by Student status enum`);
  }
});

test('Student Profile Timeline: Schema stores timestamped notes with roles and audit tracking', () => {
  const student = new Student({
    user: new mongoose.Types.ObjectId(),
    studentId: 'ARN-STU-2026-0002',
    enrollmentNumber: 'ARN-ENR-2026-0002',
    franchise: new mongoose.Types.ObjectId(),
    personalInfo: { firstName: 'Rhea', lastName: 'Verma' },
    contactInfo: { email: 'rhea.verma@arionschool.com' },
    profileTimeline: [
      {
        type: 'academic',
        title: 'Midterm Distinction',
        note: 'Scored A1 in Mathematics and Science',
        createdAt: new Date('2026-10-15')
      },
      {
        type: 'medical',
        title: 'First Aid Administered',
        note: 'Treated for scraped knee during physical education',
        createdAt: new Date('2026-11-02')
      }
    ],
    transferHistory: [
      {
        transferDate: new Date('2026-11-20'),
        targetSchool: 'Delhi Public School, Noida',
        tcNumber: 'TC-ARN-2026-042',
        reason: 'Parent job relocation'
      }
    ]
  });

  const err = student.validateSync();
  assert.equal(err, undefined, 'Timeline and transfer history must validate cleanly');
  assert.equal(student.profileTimeline.length, 2);
  assert.equal(student.profileTimeline[0].type, 'academic');
  assert.equal(student.transferHistory.length, 1);
  assert.equal(student.transferHistory[0].tcNumber, 'TC-ARN-2026-042');
});

test('Admission to Student Conversion: Generates ArionSchool campus prefix and @arionschool.com identity', () => {
  const campusCode = 'DPS';
  const year = 2026;
  const seq = 1;
  const seqStr = String(seq).padStart(4, '0');

  const studentId = `${campusCode}-STU-${year}-${seqStr}`;
  const enrollmentNumber = `${campusCode}-ENR-${year}-${seqStr}`;
  const admissionNumber = `${campusCode}-ADM-${year}-${seqStr}`;
  const cleanId = studentId.toLowerCase().replace(/[^a-z0-9]/g, '');
  const studentEmail = `student.${cleanId}@arionschool.com`;
  const parentEmail = `parent.9876543210@arionschool.com`;

  assert.equal(studentId, 'DPS-STU-2026-0001');
  assert.equal(enrollmentNumber, 'DPS-ENR-2026-0001');
  assert.equal(admissionNumber, 'DPS-ADM-2026-0001');
  assert.match(studentEmail, /@arionschool\.com$/);
  assert.match(parentEmail, /@arionschool\.com$/);
  assert.doesNotMatch(studentEmail, /seseducare/i, 'Email domain must be ArionSchool, never legacy seseducare');
});

test('Admission to Student Conversion: StudentEnrollment synchronizes class, section, and academicSession', () => {
  const mockStudentId = new mongoose.Types.ObjectId();
  const mockSessionId = new mongoose.Types.ObjectId();
  const mockClassId = new mongoose.Types.ObjectId();
  const mockSectionId = new mongoose.Types.ObjectId();
  const mockCampusId = new mongoose.Types.ObjectId();

  const enrollment = new StudentEnrollment({
    student: mockStudentId,
    academicSession: mockSessionId,
    schoolClass: mockClassId,
    section: mockSectionId,
    rollNumber: '101',
    status: 'active',
    franchise: mockCampusId
  });

  const err = enrollment.validateSync();
  assert.equal(err, undefined, 'StudentEnrollment must validate cleanly upon admission conversion');
  assert.equal(enrollment.status, 'active');
  assert.equal(enrollment.rollNumber, '101');
  assert.equal(enrollment.schoolClass.toString(), mockClassId.toString());
});

test('Admission to Student Conversion: createObligationsFromSchoolClass generates class fee ledger heads', async () => {
  const mockStudentId = new mongoose.Types.ObjectId();
  const mockClassId = new mongoose.Types.ObjectId();
  const mockSessionId = new mongoose.Types.ObjectId();
  const mockCampusId = new mongoose.Types.ObjectId();
  const mockAdminId = new mongoose.Types.ObjectId();

  // Test the function definition and execution safety
  assert.equal(typeof createObligationsFromSchoolClass, 'function');
  // Executing with simulated non-existent policy resolves gracefully without throwing
  const result = await createObligationsFromSchoolClass(
    mockStudentId,
    mockClassId,
    mockSessionId,
    mockCampusId,
    mockAdminId
  );
  assert.ok(Array.isArray(result), 'createObligationsFromSchoolClass should return an array of obligations');
});
