const LeaveApplication = require('../models/LeaveApplication');
const FeeConcession = require('../models/FeeConcession');
const SchoolCertificate = require('../models/SchoolCertificate');
const Enquiry = require('../models/Enquiry');

const getTenantFranchise = (req) => {
  if (['super_admin', 'school_owner'].includes(req.user.role) && req.query.franchise) {
    return req.query.franchise;
  }
  return req.user.franchise || req.body.franchise;
};

exports.getPendingApprovals = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const filter = franchiseId ? { franchise: franchiseId } : {};

    const [leaves, concessions, admissions, certificates] = await Promise.all([
      LeaveApplication.find({ ...filter, status: 'pending' })
        .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId department')
        .sort({ createdAt: -1 })
        .limit(50),
      FeeConcession.find({ ...filter, status: 'pending' })
        .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
        .populate('schoolClass', 'name')
        .sort({ createdAt: -1 })
        .limit(50),
      Enquiry.find({ ...filter, status: { $in: ['pending', 'application_submitted'] } })
        .sort({ createdAt: -1 })
        .limit(50),
      SchoolCertificate.find({ ...filter, certificateType: 'transfer_certificate' })
        .populate('student', 'personalInfo.firstName personalInfo.lastName admissionNumber')
        .populate('schoolClass', 'name')
        .sort({ createdAt: -1 })
        .limit(50)
    ]);

    const stats = {
      totalPending: leaves.length + concessions.length + admissions.length,
      leavesPending: leaves.length,
      concessionsPending: concessions.length,
      admissionsPending: admissions.length,
      tcCount: certificates.length
    };

    res.status(200).json({
      success: true,
      stats,
      data: {
        leaves,
        concessions,
        admissions,
        certificates
      }
    });
  } catch (error) {
    next(error);
  }
};

exports.actionApproval = async (req, res, next) => {
  try {
    const { moduleType, itemId, action, remarks } = req.body;
    if (!moduleType || !itemId || !action) {
      return res.status(400).json({ success: false, message: 'moduleType, itemId, and action (approved/rejected) are required' });
    }

    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    let result = null;

    if (moduleType === 'leave') {
      result = await LeaveApplication.findByIdAndUpdate(
        itemId,
        {
          status: newStatus,
          approvedBy: req.user._id,
          rejectionReason: action === 'reject' ? remarks : undefined
        },
        { new: true }
      );
    } else if (moduleType === 'concession') {
      result = await FeeConcession.findByIdAndUpdate(
        itemId,
        {
          status: newStatus,
          approvedBy: req.user._id,
          reason: remarks || undefined
        },
        { new: true }
      );
    } else if (moduleType === 'admission') {
      result = await Enquiry.findByIdAndUpdate(
        itemId,
        {
          status: action === 'approve' ? 'confirmed' : 'rejected',
          remarks
        },
        { new: true }
      );
    } else {
      return res.status(400).json({ success: false, message: `Unsupported workflow module: ${moduleType}` });
    }

    if (!result) {
      return res.status(404).json({ success: false, message: 'Target approval item not found' });
    }

    res.status(200).json({
      success: true,
      message: `${moduleType.toUpperCase()} request successfully ${newStatus}`,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
