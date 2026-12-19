const automationEngine = require('../services/automationEngine');

exports.runAbsenteeTrigger = automationEngine.triggerDailyAbsenteeAlerts;
exports.runFeeReminderTrigger = automationEngine.triggerFeeDueReminders;
exports.runBirthdayTrigger = automationEngine.triggerBirthdayGreetings;
