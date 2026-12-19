// Separate operator process. No dotenv, application credentials or default URI.
const cron = require('node-cron');
const { backup, restore } = require('../services/databaseRecovery');

async function run(action, env = process.env) {
  const key = env.ARION_BACKUP_KEY;
  if (!/^[a-f\d]{64}$/i.test(key || '')) throw new Error('Invalid backup key');
  if (action === 'restore') {
    return restore({ key, uri: env.ARION_RESTORE_MONGODB_URI, file: env.ARION_RESTORE_FILE });
  }
  if (!['backup', 'schedule'].includes(action)) throw new Error('Unknown operation');
  const options = { key, uri: env.ARION_BACKUP_MONGODB_URI, directory: env.ARION_BACKUP_DIR };
  if (action === 'backup') return backup(options);
  const expression = env.ARION_BACKUP_CRON || '0 2 * * *';
  if (!cron.validate(expression)) throw new Error('Invalid schedule');
  // Verify configuration and storage at startup. Run exactly one scheduler.
  const first = await backup(options);
  cron.schedule(expression, async () => {
    try {
      const result = await backup(options);
      console.log(new Date().toISOString(), 'Backup published', result);
    } catch {
      console.error(new Date().toISOString(), 'Backup failed. Check storage, snapshot history and operator configuration.');
    }
  }, { timezone: 'UTC', noOverlap: true });
  return { ...first, scheduleUTC: expression };
}

if (require.main === module) {
  run(process.argv[2]).then(result => console.log(JSON.stringify(result))).catch(() => {
    // Driver exceptions can contain URIs, schema details or customer data.
    console.error('Recovery operation failed. Check the key, operator configuration, archive and destination. Do not use a partial restore.');
    process.exitCode = 1;
  });
}

module.exports = { run };
