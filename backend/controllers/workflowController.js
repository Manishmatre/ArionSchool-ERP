const Admission = require('../models/Admission');
const LeaveApplication = require('../models/LeaveApplication');
const FeeConcession = require('../models/FeeConcession');
const SchoolCertificate = require('../models/SchoolCertificate');
const { campus, check, handler, id } = require('../utils/schoolDesk');
const { reviewLeave } = require('./leaveController');

const { getRequestCampusId: getTenantFranchise } = require('../utils/tenantAccess');

exports.getPendingApprovals = async (req, res, next) => {
  try {
    const franchiseId = getTenantFranchise(req);
    const filter = franchiseId ? { franchise: franchiseId } : {};

    const [leaves, concessions, admissions, certificates] = await Promise.all([
      LeaveApplication.find({ ...filter, status: 'pending' })
        .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
        .populate('staff', 'personalInfo.firstName personalInfo.lastName staffId department')
        .sort({ createdAt: -1 })
        .limit(50),
      FeeConcession.find({ ...filter, status: 'pending' })
        .populate('student', 'personalInfo.firstName personalInfo.lastName studentId')
        .populate('schoolClass', 'name')
        .sort({ createdAt: -1 })
        .limit(50),
      Admission.find({ ...filter, status: 'verified', convertedToStudent: null })
        .select('fullName phone email schoolClass course status')
        .populate('schoolClass', 'name').sort({ createdAt: 1 }).limit(50),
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

exports.actionApproval = handler(async (req, res) => {
  const { moduleType, itemId, action, remarks = '' } = req.body;
  check(['approve', 'reject'].includes(action), 'Choose approve or reject.');
  const status = action === 'approve' ? 'approved' : 'rejected';
  const franchise = campus(req);
  if (moduleType === 'leave') {
    req.params.id = id(itemId);
    req.body = { status, reviewRemarks: remarks, franchise };
    return reviewLeave(req, res, error => { throw error; });
  }
  check(typeof remarks === 'string' && remarks.length <= 2000, 'Review notes are too long.');
  if (moduleType === 'admission') {
    // Approval advances verified applications to fee review. Enrolment still reserves a seat separately.
    const data = await Admission.findOneAndUpdate({
      franchise, _id: id(itemId), status: 'verified', convertedToStudent: null
    }, {
      $set: { status, pipelineStage: status === 'approved' ? 'fee_payment' : 'rejected', updatedAt: new Date() },
      $push: { notes: { addedBy: req.user._id, note: [status, remarks].filter(Boolean).join(' · ') } }
    }, { new: true, runValidators: true });
    check(data, 'Verified application not found.', 404);
    return res.json({ success: true, data });
  }
  check(moduleType === 'concession', 'Select a valid review type.');
  const data = await FeeConcession.findOneAndUpdate({ _id: id(itemId), franchise, status: 'pending' },
    { status, approvedBy: req.user._id, reviewRemarks: remarks }, { new: true, runValidators: true });
  check(data, 'Pending concession not found.', 404);
  res.json({ success: true, data });
});
