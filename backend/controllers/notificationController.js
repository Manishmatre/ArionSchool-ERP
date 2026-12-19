const Notification = require('../models/Notification');
const User = require('../models/User');
const { route, manager, visible, present, inboxSelect, inbox, draft, reject, scopedId } = require('../services/inAppNotices');

const id = req => {
  if (!scopedId(req.params.id)) reject('Invalid notice ID');
  return req.params.id;
};
const output = (res, data) => res.json({ success: true, data, ...(Array.isArray(data) && { count: data.length }) });
const owned = req => ({ ...manager(req.user), archivedAt: null });
const redact = item => {
  const { readBy, specificUsers, ...notice } = item;
  return { ...notice, readCount: readBy?.length || 0 };
};
const list = company => route(async (req, res) => {
  const filter = company ? manager(req.user) : owned(req);
  for (const field of ['status','type','category']) {
    if (req.query[field] === undefined) continue;
    if (!Notification.schema.path(field).enumValues.includes(req.query[field])) reject('Invalid filter');
    filter[field] = req.query[field];
  }
  const rows = await Notification.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
  output(res, rows.map(redact));
});
exports.getAllNotifications = list(false);
exports.getBroadcasts = list(true);
exports.getMyNotifications = route(async (req, res) => {
  const data = await inbox(req.user);
  res.json({ success: true, count: data.length, data, mutePlatformAnnouncements: !!req.user.mutePlatformAnnouncements });
});
exports.preferences = route(async (req, res) => {
  const { mutePlatformAnnouncements } = req.body;
  if (typeof mutePlatformAnnouncements !== 'boolean') reject('Choose a valid notification preference');
  await User.updateOne({ _id: req.user._id }, { $set: { mutePlatformAnnouncements } });
  output(res, { mutePlatformAnnouncements });
});
exports.getNotification = route(async (req, res) => {
  const _id = id(req);
  const row = await Notification.findOne({ _id, ...visible(req.user) }).select(inboxSelect(req.user)).lean();
  if (row) return output(res, present(row));
  if (['super_admin','school_owner','school_admin','franchise_admin','principal','vice_principal'].includes(req.user.role)) {
    const managed = await Notification.findOne({ _id, ...owned(req) }).lean();
    if (managed) return output(res, redact(managed));
  }
  reject('Notice unavailable', 404);
});
const create = company => route(async (req, res) => {
  const values = await draft(req.user, req.body, company);
  const item = await Notification.create({ ...values, createdBy: req.user._id });
  output(res.status(201), redact(item.toObject()));
});
exports.broadcastAnnouncement = create(true);
exports.createNotification = create(false);

const edit = company => route(async (req, res) => {
  const values = await draft(req.user, req.body, company);
  const expected = req.body.version;
  if (!Number.isSafeInteger(expected) || expected < 0) reject('Refresh before editing the notice');
  const updated = await Notification.findOneAndUpdate({ _id: id(req), ...owned(req), version: expected,
    status: { $in: ['draft','scheduled','failed','template'] } }, { $set: values, $inc: { version: 1 } }, { new: true }).lean();
  if (!updated) reject('Notice unavailable or changed. Refresh the list.', 409);
  output(res, redact(updated));
});
exports.updateNotification = edit(false);
exports.updateBroadcast = edit(true);
exports.sendNotification = route(async (req, res) => {
  const row = await Notification.findOneAndUpdate({ _id: id(req), ...owned(req),
    status: { $in: ['draft','scheduled','failed'] } },
  { $set: { status: 'sent', author: req.user._id, sentAt: new Date(), updatedAt: new Date(), failure: null },
    $inc: { version: 1 } }, { new: true }).lean();
  if (!row) reject('Notice unavailable or already published', 409);
  output(res, redact(row));
});
exports.deleteNotification = route(async (req, res) => {
  const result = await Notification.updateOne({ _id: id(req), ...owned(req) },
    { $set: { archivedAt: new Date(), archivedBy: req.user._id }, $inc: { version: 1 } });
  if (!result.modifiedCount) reject('Notice unavailable', 404);
  output(res, { archived: true });
});
exports.deleteBroadcast = exports.deleteNotification;

const acknowledge = all => route(async (req, res) => {
  const actor = req.user;
  const filter = { ...visible(actor), ...(!all && { _id: id(req) }) };
  if (!all && !await Notification.exists(filter)) reject('Notice unavailable', 404);
  const result = await Notification.updateMany({ ...filter, 'readBy.user': { $ne: actor._id } },
    { $push: { readBy: { user: actor._id, readAt: new Date() } } });
  output(res, { marked: result.modifiedCount });
});
exports.markAsRead = acknowledge(false);
exports.markAllAsRead = acknowledge(true);
exports.getUnreadCount = route(async (req, res) => output(res, {
  unreadCount: await Notification.countDocuments({ ...visible(req.user), 'readBy.user': { $ne: req.user._id } })
}));
exports.getNotificationStats = route(async (req, res) => {
  const query = owned(req);
  if (query.school) query.school = new (require('mongoose').Types.ObjectId)(String(query.school));
  const group = key => [{ $group: { _id: '$' + key, count: { $sum: 1 } } }];
  const [{ byStatus, byType, byCategory }] = await Notification.aggregate([
    { $match: query }, { $facet: { byStatus: group('status'), byType: group('type'), byCategory: group('category') } }
  ]);
  const stats = { total: 0, sent: 0, scheduled: 0, draft: 0, failed: 0, byType, byCategory };
  for (const row of byStatus) { stats[row._id] = row.count; stats.total += row.count; }
  output(res, stats);
});
