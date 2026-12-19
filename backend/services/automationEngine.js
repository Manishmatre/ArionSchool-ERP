const { dispatch } = require('./whatsappService');

// Use the same consent checks, tenant validation and delivery queue as notices.
module.exports = {
  triggerDailyAbsenteeAlerts: dispatch('absentee'),
  triggerFeeDueReminders: dispatch('fee'),
  triggerBirthdayGreetings: dispatch('birthday')
};
