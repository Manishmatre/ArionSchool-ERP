const Notification = require('../models/Notification');
const { emitToCampus, emitToUser } = require('./socket');

const emitExamSubmitted = (payload) => emitToCampus(payload.franchiseId, 'exam-submitted', payload);
const emitExamResultReady = (userId, payload) => emitToUser(userId, 'exam-result-ready', payload);

const createExamResultNotifications = async ({
  studentUserId,
  studentName,
  examTitle,
  examId,
  resultId,
  isPassed,
  percentage,
  certificateId,
  marksheetId,
  franchiseId,
  createdBy
}) => {
  const creatorId = createdBy || studentUserId;
  const resultLink = `/student/result/${resultId}`;

  const studentMessage = isPassed
    ? `You passed "${examTitle}" with ${percentage}%.${certificateId ? ' Your certificate is ready to download.' : ''}`
    : `Your result for "${examTitle}" is ${percentage}%. Review your answers and keep practicing.`;

  await Notification.create({
    title: isPassed ? 'Exam Passed!' : 'Exam Result Available',
    message: studentMessage,
    type: isPassed ? 'success' : 'info',
    category: 'exam',
    ...(franchiseId && { origin: 'system', school: franchiseId }),
    recipients: 'specific_users',
    specificUsers: [studentUserId],
    link: resultLink,
    priority: isPassed ? 'high' : 'medium',
    status: 'sent',
    sentAt: new Date(),
    createdBy: creatorId
  });

  if (certificateId) {
    await Notification.create({
      title: 'Certificate Generated',
      message: `Your certificate for "${examTitle}" has been generated after passing the exam.`,
      type: 'success',
      category: 'certificate',
      ...(franchiseId && { origin: 'system', school: franchiseId }),
      recipients: 'specific_users',
      specificUsers: [studentUserId],
      link: '/student/certificates',
      priority: 'high',
      status: 'sent',
      sentAt: new Date(),
      createdBy: creatorId
    });
  }

  const adminMessage = `${studentName || 'A student'} ${isPassed ? 'passed' : 'attempted'} "${examTitle}" (${percentage}%).`;

  if (franchiseId) await Notification.create({
    title: 'New Exam Submission',
    message: adminMessage,
    type: 'info',
    category: 'exam',
    origin: 'system', school: franchiseId, recipients: 'school_admins',
    link: `/admin/exams/${examId}`,
    priority: 'medium',
    status: 'sent',
    sentAt: new Date(),
    createdBy: creatorId
  });

  const socketPayload = {
    examId,
    resultId,
    studentUserId,
    studentName,
    examTitle,
    isPassed,
    percentage,
    certificateId: certificateId || null,
    marksheetId: marksheetId || null,
    franchiseId: franchiseId || null
  };

  emitExamSubmitted(socketPayload);
  emitExamResultReady(studentUserId, socketPayload);
};

module.exports = {
  createExamResultNotifications,
  emitExamSubmitted,
  emitExamResultReady
};
