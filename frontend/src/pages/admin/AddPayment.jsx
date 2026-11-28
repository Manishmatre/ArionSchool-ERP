import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import { FiArrowLeft, FiUser, FiCheckCircle } from 'react-icons/fi';
import { TbCurrencyRupee } from 'react-icons/tb';
import schoolFeeApi from '../../api/schoolFeeApi';
import academicApi from '../../api/academicApi';
import { getAllStudents } from '../../api/studentApi';
import {
  FormPageLayout, FormSection, FormGrid, Button, SelectField, TextField, Card, Badge
} from '../../components/ui';
import { formatCurrency } from '../../utils/dashboard';
import SchoolFeeReceiptModal from '../../components/payments/SchoolFeeReceiptModal';

const AddPayment = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [feeDetails, setFeeDetails] = useState(null);

  const [formData, setFormData] = useState({
    amount: '',
    paymentMethod: 'cash',
    transactionRef: '',
    applyLateFine: 0,
    remarks: ''
  });

  // Receipt Modal
  const [createdReceipt, setCreatedReceipt] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    loadMasters();
  }, []);

  const loadMasters = async () => {
    try {
      const [clsRes, stuRes] = await Promise.all([
        academicApi.getClasses(),
        getAllStudents({ limit: 300 })
      ]);
      setClasses(clsRes?.data?.data || []);
      setStudents(stuRes?.data || []);
    } catch (err) {
      console.error(err);
    }
  };

  const filteredStudents = selectedClassId
    ? students.filter(s => (s.schoolClass?._id || s.schoolClass) === selectedClassId)
    : students;

  const handleStudentChange = async (studentId) => {
    setSelectedStudentId(studentId);
    const stu = students.find(s => s._id === studentId);
    setSelectedStudent(stu || null);

    if (studentId) {
      try {
        const res = await schoolFeeApi.getStudentFees(studentId);
        const data = res?.data?.data || null;
        setFeeDetails(data);
        const pending = data?.summary?.totalPending || (stu?.fees?.pendingAmount ?? 0);
        setFormData(prev => ({
          ...prev,
          amount: pending > 0 ? String(pending) : '',
          remarks: `School Fee Collection for ${stu?.personalInfo?.firstName || ''}`
        }));
      } catch (err) {
        console.warn('Could not load student fee dues:', err);
      }
    } else {
      setFeeDetails(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStudentId) {
      toast.error('Please select a student');
      return;
    }
    const amt = Number(formData.amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    setLoading(true);
    try {
      const res = await schoolFeeApi.collectFee({
        studentId: selectedStudentId,
        amount: amt,
        paymentMethod: formData.paymentMethod,
        gatewayPaymentId: formData.transactionRef || undefined,
        applyLateFine: Number(formData.applyLateFine || 0),
        remarks: formData.remarks || undefined,
        breakdown: [
          { component: 'Tuition & Academic Term Fee', amount: amt }
        ]
      });

      toast.success(res?.data?.message || 'Payment recorded successfully!');
      const receipt = res?.data?.data?.receipt;

      if (receipt) {
        setCreatedReceipt({
          ...receipt,
          student: selectedStudent,
          schoolClass: classes.find(c => c._id === (selectedStudent?.schoolClass?._id || selectedStudent?.schoolClass)),
          franchise: {
            name: 'SES Educare High School & Academy',
            address: 'Institutional Campus, Knowledge Park, Jabalpur, M.P.',
            affiliationNumber: '24108',
            schoolCode: '1042'
          }
        });
        setModalOpen(true);
      } else {
        navigate('/admin/payments');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to record fee payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Collect School Fee"
          subtitle="Record counter fee payment and generate 3-copy printed school receipt."
          icon={TbCurrencyRupee}
          actions={(
            <Button variant="secondary" icon={FiArrowLeft} onClick={() => navigate('/admin/payments')}>
              Back to Fee Ledger
            </Button>
          )}
        />

        <form onSubmit={handleSubmit}>
          <FormPageLayout
            footer={(
              <Button type="submit" variant="primary" icon={TbCurrencyRupee} loading={loading} disabled={loading}>
                {loading ? 'Recording Payment...' : 'Collect Fee & Issue 3-Copy Receipt'}
              </Button>
            )}
          >
            <FormSection title="Student Selection" icon={FiUser}>
              <FormGrid cols={2}>
                <SelectField
                  label="Filter by Class"
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    setSelectedStudentId('');
                    setSelectedStudent(null);
                    setFeeDetails(null);
                  }}
                >
                  <option value="">All Classes</option>
                  {classes.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </SelectField>

                <SelectField
                  label="Target Student *"
                  required
                  value={selectedStudentId}
                  onChange={(e) => handleStudentChange(e.target.value)}
                >
                  <option value="">Select Student</option>
                  {filteredStudents.map(s => (
                    <option key={s._id} value={s._id}>
                      {s.personalInfo?.firstName} {s.personalInfo?.lastName} ({s.studentId} · Roll: {s.rollNumber || '—'})
                    </option>
                  ))}
                </SelectField>
              </FormGrid>

              {selectedStudent && (
                <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Total Annual Fees</span>
                    <span className="font-bold text-slate-900 text-sm">
                      {formatCurrency(feeDetails?.summary?.totalFees || selectedStudent.fees?.totalFees || 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Paid to Date</span>
                    <span className="font-bold text-emerald-600 text-sm">
                      {formatCurrency(feeDetails?.summary?.totalPaid || selectedStudent.fees?.paidAmount || 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block uppercase text-[10px] font-bold">Pending Balance Due</span>
                    <span className="font-black text-rose-600 text-base">
                      {formatCurrency(feeDetails?.summary?.totalPending || selectedStudent.fees?.pendingAmount || 0)}
                    </span>
                  </div>
                </div>
              )}
            </FormSection>

            <FormSection title="Payment Details" icon={TbCurrencyRupee}>
              <FormGrid cols={3}>
                <TextField
                  label="Amount Paying Now (₹) *"
                  type="number"
                  min="1"
                  required
                  value={formData.amount}
                  onChange={(e) => setFormData(prev => ({ ...prev, amount: e.target.value }))}
                  placeholder="e.g. 5000"
                />

                <SelectField
                  label="Payment Mode *"
                  value={formData.paymentMethod}
                  onChange={(e) => setFormData(prev => ({ ...prev, paymentMethod: e.target.value }))}
                >
                  <option value="cash">Cash (Counter)</option>
                  <option value="upi">UPI / QR Code</option>
                  <option value="cheque">Cheque / Demand Draft</option>
                  <option value="bank_transfer">Direct Bank Transfer</option>
                  <option value="card">Debit / Credit Card</option>
                </SelectField>

                <TextField
                  label="Cheque / Txn / Ref No."
                  value={formData.transactionRef}
                  onChange={(e) => setFormData(prev => ({ ...prev, transactionRef: e.target.value }))}
                  placeholder="e.g. UPI-82910 / CHQ-10492"
                />

                <TextField
                  label="Late Fine Surcharge (₹)"
                  type="number"
                  min="0"
                  value={formData.applyLateFine}
                  onChange={(e) => setFormData(prev => ({ ...prev, applyLateFine: e.target.value }))}
                  placeholder="0"
                />

                <div className="sm:col-span-2">
                  <TextField
                    label="Remarks / Particulars"
                    value={formData.remarks}
                    onChange={(e) => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                    placeholder="e.g. Term 1 Tuition & Annual Charges"
                  />
                </div>
              </FormGrid>
            </FormSection>
          </FormPageLayout>
        </form>

        <SchoolFeeReceiptModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            navigate('/admin/payments');
          }}
          receipt={createdReceipt}
        />
      </div>
    </Layout>
  );
};

export default AddPayment;
