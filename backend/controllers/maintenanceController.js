const MaintenanceTicket = require('../models/MaintenanceTicket');

const getTenantFranchise = (req) => {
  if (['super_admin', 'school_owner'].includes(req.user.role) && req.query.franchise) {
    return req.query.franchise;
  }
  return req.user.franchise || req.body.franchise;
};

exports.getTickets = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};

    if (req.query.status) query.status = req.query.status;
    if (req.query.category) query.category = req.query.category;
    if (req.query.priority) query.priority = req.query.priority;

    const tickets = await MaintenanceTicket.find(query)
      .populate('reportedBy', 'name email role')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: tickets.length, data: tickets });
  } catch (error) {
    next(error);
  }
};

exports.createTicket = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const ticket = await MaintenanceTicket.create({
      ...req.body,
      reportedBy: req.user?._id,
      reporterName: req.body.reporterName || req.user?.name,
      franchise: franchiseId
    });

    res.status(201).json({
      success: true,
      message: 'Maintenance work order created',
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

exports.updateTicket = async (req, res, next) => {
  try {
    const updates = { ...req.body };
    if (updates.status === 'completed' && !updates.completionDate) {
      updates.completionDate = new Date();
    }

    const ticket = await MaintenanceTicket.findByIdAndUpdate(req.params.id, updates, { new: true })
      .populate('reportedBy', 'name email');

    if (!ticket) return res.status(404).json({ success: false, message: 'Ticket not found' });

    res.status(200).json({
      success: true,
      message: 'Maintenance ticket updated',
      data: ticket
    });
  } catch (error) {
    next(error);
  }
};

exports.getFacilityStats = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const query = franchiseId ? { franchise: franchiseId } : {};

    const [total, reported, inProgress, completed, emergency] = await Promise.all([
      MaintenanceTicket.countDocuments(query),
      MaintenanceTicket.countDocuments({ ...query, status: 'reported' }),
      MaintenanceTicket.countDocuments({ ...query, status: 'in_progress' }),
      MaintenanceTicket.countDocuments({ ...query, status: 'completed' }),
      MaintenanceTicket.countDocuments({ ...query, priority: 'emergency', status: { $ne: 'completed' } })
    ]);

    res.status(200).json({
      success: true,
      data: { total, reported, inProgress, completed, emergency }
    });
  } catch (error) {
    next(error);
  }
};
