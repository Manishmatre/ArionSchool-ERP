import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiCheckSquare, FiCalendar, FiCreditCard, FiMail, FiFileText, FiCheck, FiX, FiClock, FiUser
} from 'react-icons/fi';
import { TbCurrencyRupee } from 'react-icons/tb';
import workflowApi from '../../api/workflowApi';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, StatCard
} from '../../components/ui';

const ApprovalWorkflows = () => {
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    leaves: [],
    concessions: [],
    admissions: [],
    certificates: []
  });
  const [stats, setStats] = useState({
    totalPending: 0,
    leavesPending: 0,
    concessionsPending: 0,
    admissionsPending: 0,
    tcCount: 0
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await workflowApi.getPendingApprovals();
      setData(res.data?.data || { leaves: [], concessions: [], admissions: [], certificates: [] });
      setStats(res.data?.stats || { totalPending: 0, leavesPending: 0, concessionsPending: 0, admissionsPending: 0, tcCount: 0 });
    } catch (err) {
      console.error(err);
      toast.error('Failed to load pending approvals');
    } finally {
      setLoading(false);
    }
  };

  const handleAction = async (moduleType, itemId, action) => {
    const actionLabel = action === 'approve' ? 'approve' : 'reject';
    if (!window.confirm(`Are you sure you want to ${actionLabel} this ${moduleType} request?`)) return;

    try {
      await workflowApi.actionApproval({ moduleType, itemId, action });
      toast.success(`Request successfully ${action === 'approve' ? 'approved' : 'rejected'}`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process approval action');
    }
  };

  return (
    <Layout>
      <PageHeader
        title="Multi-Level Approvals & Workflow Center"
        subtitle="Unified executive clearance center for Staff Leaves, Student Fee Concessions, Admission Clearances, and Transfer Certificates."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard title="Total Pending Clearances" tone="warning" icon={FiClock} value={stats.totalPending} />
        <StatCard title="Staff Leave Requests" tone="purple" icon={FiCalendar} value={stats.leavesPending} />
        <StatCard title="Fee Concessions" tone="info" icon={TbCurrencyRupee} value={stats.concessionsPending} />
        <StatCard title="Admission Applications" tone="success" icon={FiMail} value={stats.admissionsPending} />
      </div>

      <SubNavTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'all', label: 'All Pending Approvals', icon: FiCheckSquare, badge: stats.totalPending },
          { id: 'leaves', label: 'Staff Leaves', icon: FiCalendar, badge: stats.leavesPending },
          { id: 'concessions', label: 'Fee Concessions', icon: TbCurrencyRupee, badge: stats.concessionsPending },
          { id: 'admissions', label: 'Admissions & CRM', icon: FiMail, badge: stats.admissionsPending },
          { id: 'tc', label: 'Issued TC & Certificates', icon: FiFileText, badge: stats.tcCount }
        ]}
      />

      {/* Control info */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs mb-6 flex justify-between items-center gap-3">
        <p className="text-xs text-slate-500">
          Decisions taken here immediately update the ledger, attendance calendars, and send parent/employee notifications.
        </p>
        <Button variant="outline" onClick={loadData} className="text-xs">
          Refresh Queue
        </Button>
      </div>

      {/* VIEW: LEAVES */}
      {(activeTab === 'all' || activeTab === 'leaves') && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <FiCalendar className="text-primary-600" />
              <span>Pending Staff Leaves ({data.leaves?.length || 0})</span>
            </h3>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Staff Member</TableHeader>
                  <TableHeader>Leave Type</TableHeader>
                  <TableHeader>Dates & Duration</TableHeader>
                  <TableHeader>Reason</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.leaves?.length === 0 ? (
                  <TableEmpty colSpan={5} message="No pending staff leave applications." />
                ) : (
                  data.leaves?.map(leave => (
                    <TableRow key={leave._id}>
                      <TableCell>
                        <span className="font-semibold text-slate-900 block">
                          {(leave.student || leave.staff)?.personalInfo?.firstName} {(leave.student || leave.staff)?.personalInfo?.lastName}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          ID: {leave.student?.studentId || leave.staff?.staffId} • {leave.student ? 'Student' : leave.staff?.department || 'Staff'}
                        </span>
                      </TableCell>
                      <TableCell className="capitalize text-xs font-semibold text-slate-700">
                        {leave.leaveType?.replace('_', ' ')}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {new Date(leave.startDate).toLocaleDateString()} to {new Date(leave.endDate).toLocaleDateString()} ({leave.totalDays} days)
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 max-w-xs truncate">
                        {leave.reason}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleAction('leave', leave._id, 'approve')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleAction('leave', leave._id, 'reject')}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiX className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* VIEW: CONCESSIONS */}
      {(activeTab === 'all' || activeTab === 'concessions') && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <TbCurrencyRupee className="text-primary-600 text-base" />
              <span>Pending Fee Concession & Scholarship Requests ({data.concessions?.length || 0})</span>
            </h3>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Student</TableHeader>
                  <TableHeader>Category</TableHeader>
                  <TableHeader>Discount / Concession</TableHeader>
                  <TableHeader>Component</TableHeader>
                  <TableHeader>Reason</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.concessions?.length === 0 ? (
                  <TableEmpty colSpan={6} message="No pending fee concession requests." />
                ) : (
                  data.concessions?.map(c => (
                    <TableRow key={c._id}>
                      <TableCell>
                        <span className="font-semibold text-slate-900 block">
                          {c.student?.personalInfo?.firstName} {c.student?.personalInfo?.lastName}
                        </span>
                        <span className="text-xs font-mono text-slate-400">
                          ID: {c.student?.studentId} • Class {c.schoolClass?.name || 'Class'}
                        </span>
                      </TableCell>
                      <TableCell className="capitalize text-xs font-semibold text-slate-700">
                        {c.category?.replace(/_/g, ' ')}
                      </TableCell>
                      <TableCell className="font-bold text-xs text-primary-600 font-mono">
                        {c.concessionType === 'percentage' ? `${c.value}% OFF` : `₹${c.value} FLAT`}
                      </TableCell>
                      <TableCell className="capitalize text-xs text-slate-600">
                        {c.applicableComponent} Fees
                      </TableCell>
                      <TableCell className="text-xs text-slate-500 max-w-xs truncate">
                        {c.reason || 'Management quota / merit discount'}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleAction('concession', c._id, 'approve')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleAction('concession', c._id, 'reject')}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiX className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* VIEW: ADMISSIONS */}
      {(activeTab === 'all' || activeTab === 'admissions') && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <FiMail className="text-primary-600" />
              <span>Verified applications ({data.admissions?.length || 0})</span>
            </h3>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>Applicant / Student</TableHeader>
                  <TableHeader>Target Class</TableHeader>
                  <TableHeader>Parent Contact</TableHeader>
                  <TableHeader>Status</TableHeader>
                  <TableHeader>Actions</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.admissions?.length === 0 ? (
                  <TableEmpty colSpan={5} message="No verified applications awaiting approval." />
                ) : (
                  data.admissions?.map(adm => (
                    <TableRow key={adm._id}>
                      <TableCell className="font-semibold text-slate-900">
                        {adm.fullName}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-slate-700">
                        {adm.schoolClass?.name || adm.course}
                      </TableCell>
                      <TableCell className="text-xs font-mono text-slate-600">
                        {adm.phone || adm.email}
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={adm.status === 'confirmed' ? 'success' : 'warning'}
                          text={adm.status?.replace('_', ' ').toUpperCase()}
                        />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleAction('admission', adm._id, 'approve')}
                            className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiCheck className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            onClick={() => handleAction('admission', adm._id, 'reject')}
                            className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold rounded flex items-center space-x-1"
                          >
                            <FiX className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* VIEW: TC & CERTIFICATES */}
      {(activeTab === 'tc') && (
        <div className="mb-8">
          <div className="flex justify-between items-center mb-3">
            <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
              <FiFileText className="text-primary-600" />
              <span>Official Transfer Certificates ({data.certificates?.length || 0})</span>
            </h3>
          </div>

          <TableWrapper>
            <Table>
              <TableHead>
                <TableRow>
                  <TableHeader>TC Serial #</TableHeader>
                  <TableHeader>Student Name</TableHeader>
                  <TableHeader>Admission #</TableHeader>
                  <TableHeader>Class</TableHeader>
                  <TableHeader>Issue Date</TableHeader>
                  <TableHeader>Conduct</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.certificates?.length === 0 ? (
                  <TableEmpty colSpan={6} message="No transfer certificates recorded." />
                ) : (
                  data.certificates?.map(tc => (
                    <TableRow key={tc._id}>
                      <TableCell className="font-mono text-xs font-bold text-primary-600">
                        {tc.certificateNumber}
                      </TableCell>
                      <TableCell className="font-semibold text-slate-900">
                        {tc.student?.personalInfo?.firstName} {tc.student?.personalInfo?.lastName}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-500">
                        {tc.student?.admissionNumber || 'ADM'}
                      </TableCell>
                      <TableCell className="text-xs">
                        {tc.schoolClass?.name || 'Class'}
                      </TableCell>
                      <TableCell className="text-xs font-mono">
                        {new Date(tc.issueDate).toLocaleDateString()}
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-emerald-600">
                        {tc.conduct}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}
    </Layout>
  );
};

export default ApprovalWorkflows;
