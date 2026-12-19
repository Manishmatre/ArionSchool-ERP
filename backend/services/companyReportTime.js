const { reportKeys, periodKeys } = require('./companyReports');
const { reject, text } = require('./companyAccess');
const dayMs = 86400000;
const offset = 330 * 60000;
const isoDay = t => new Date(t).toISOString().slice(0, 10);

function validate(input) {
  const { kind, period, frequency, time, day, search = '' } = input;
  if (!reportKeys.includes(kind)) reject(400, 'Choose a report.');
  if (typeof search !== 'string' || search.length > 100) reject(400, 'Limit the filter to 100 characters.');
  if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) reject(400, 'Choose an IST time.');
  if (!['daily','weekly','monthly'].includes(frequency) ||
      (frequency !== 'daily' && (!Number.isInteger(day) || day < 1 || day > (frequency === 'weekly' ? 7 : 31)))) {
    reject(400, 'Choose a valid frequency and day.');
  }
  const periods = periodKeys.includes(kind) ? ['today','yesterday','seven','thirty','month'] : ['snapshot'];
  if (!periods.includes(period)) reject(400, 'Choose a period for this report.');
  return { name: text(input.name, 90, 'schedule name'), kind, search: search.trim(), time, frequency, period,
    day: frequency === 'daily' ? null : day };
}

// UTC calendar operations on a shifted clock avoid dependence on the host time zone.
function nextDate({ frequency, time, day }, now) {
  const local = new Date(+now + offset);
  const [hour, minute] = time.split(':').map(Number);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const at = (m, d) => Date.UTC(year, m, d, hour, minute) - offset;
  if (frequency === 'monthly') {
    const slot = m => at(m, Math.min(day, new Date(Date.UTC(year, m + 1, 0)).getUTCDate()));
    return new Date(slot(month) > +now ? slot(month) : slot(month + 1));
  }
  const weekly = frequency === 'weekly';
  const days = weekly ? (day - (local.getUTCDay() || 7) + 7) % 7 : 0;
  const candidate = at(month, local.getUTCDate() + days);
  return new Date(candidate > +now ? candidate : candidate + (weekly ? 7 : 1) * dayMs);
}

function periodRange(period, dueAt) {
  if (period === 'snapshot') return {};
  const day = new Date(+dueAt + offset);
  if (period === 'today') return { from: isoDay(day), to: isoDay(day) };
  if (period === 'month') {
    const month = day.getUTCMonth();
    const year = day.getUTCFullYear();
    return { from: isoDay(Date.UTC(year, month - 1, 1)), to: isoDay(Date.UTC(year, month, 0)) };
  }
  const length = { yesterday: 1, seven: 7, thirty: 30 }[period];
  return { from: isoDay(day - length * dayMs), to: isoDay(day - dayMs) };
}

module.exports = { validate, nextDate, periodRange };
