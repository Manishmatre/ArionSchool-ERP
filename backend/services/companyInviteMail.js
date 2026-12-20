const nodemailer = require('nodemailer');

// The server selects the notification type. Tokens never appear in delivery
// records or logs. Acceptance by SMTP is not proof of inbox delivery.
async function send(email, token, ticket) {
  const flag = ticket ? 'COMPANY_SUPPORT_EMAIL_ENABLED' : 'COMPANY_INVITE_EMAIL_ENABLED';
  if (process.env[flag] !== 'true') return 'off';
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
    const result = await client.sendMail(ticket ? {
      to: email, from, subject: 'ArionSchool ERP support escalation',
      text: 'An overdue support ticket was assigned to you. Sign in to review it.\n\n' + origin + '/support?ticket=' + ticket
    } : { to: email, from, subject: 'Activate your ArionSchool ERP company account',
      text: 'Your company administrator invited you to ArionSchool ERP. Use this private link within 48 hours to set your password.\n\n' +
        origin + '/activate#' + token + '\n\nIf you did not expect this invitation, contact your administrator.' });
    return result.accepted?.some(recipient => String(recipient).toLowerCase() === email.toLowerCase()) ? 'accepted' : 'unconfirmed';
  } catch { return 'unconfirmed'; }
}
module.exports = send;
module.exports.support = (email, id) => send(email, null, id);
