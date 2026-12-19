const nodemailer = require('nodemailer');

// Owner-initiated invites only. No invitation token is written to delivery
// records or logs. Acceptance by SMTP is not proof of inbox delivery.
async function send(email, token) {
  if (process.env.COMPANY_INVITE_EMAIL_ENABLED !== 'true') return 'off';
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from, PLATFORM_ADMIN_URL } = process.env;
  const port = Number(process.env.SMTP_PORT || 587);
  if (!host || !user || !pass || !from || !PLATFORM_ADMIN_URL || !Number.isInteger(port) || port < 1 || port > 65535) return 'unconfigured';
  let origin;
  try {
    const url = new URL(PLATFORM_ADMIN_URL);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname !== '/') return 'unconfigured';
    origin = url.origin;
  } catch { return 'unconfigured'; }
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+$/.test(email)) return 'unconfigured';
  try {
    const client = nodemailer.createTransport({ host, port, secure: port === 465, requireTLS: true,
      auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000 });
    const result = await client.sendMail({ to: email, from, subject: 'Activate your SES Educare company account',
      text: 'Your company administrator invited you to SES Educare. Use this private link within 48 hours to set your password.\n\n' +
        origin + '/activate#' + token + '\n\nIf you did not expect this invitation, contact your administrator.' });
    return result.accepted?.some(recipient => String(recipient).toLowerCase() === email.toLowerCase()) ? 'accepted' : 'unconfirmed';
  } catch { return 'unconfirmed'; }
}
module.exports = send;
