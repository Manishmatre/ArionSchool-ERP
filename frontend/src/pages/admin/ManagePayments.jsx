import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import SchoolFeeReceiptModal from '../../components/payments/SchoolFeeReceiptModal';
import ShareFeePaymentLinkModal from '../../components/payments/ShareFeePaymentLinkModal';
import {
  FiDollarSign, FiCreditCard, FiList, FiAlertTriangle, FiCalendar,
  FiPrinter, FiSearch, FiCheck, FiFilter, FiUser, FiCheckCircle,
  FiArrowRight, FiDownload, FiPlus, FiClock, FiFileText, FiShare2
} from 'react-icons/fi';
import { TbCurrencyRupee } from 'react-icons/tb';
import schoolFeeApi from '../../api/schoolFeeApi';
import academicApi from '../../api/academicApi';
import { getAllStudents } from '../../api/studentApi';
import { useAuth } from '../../context/AuthContext';
import { useBranding } from '../../context/BrandingContext';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader,
  TableCell, TableEmpty, Badge, Card, StatCard, SearchInput, SelectField,
  TextField, PageLoading
} from '../../components/ui';
import { formatCurrency } from '../../utils/dashboard';
import useAutoRefresh from '../../hooks/useAutoRefresh';

const ManagePayments = ({ isFranchise = false }) => {
  const { user } = useAuth();
  const { schoolName, shortName } = useBranding();
  const navigate = useNavigate();

  // Active view tab: 'counter' | 'ledger' | 'defaulters' | 'daily'
  const [navParams, setNavParams] = useSearchParams();
  const activeTab = ["counter","ledger","defaulters","daily"].includes(navParams.get('tab')) ? navParams.get('tab') : 'counter';
  const setActiveTab = tab => setNavParams(previous => {
    const next = new URLSearchParams(previous);
    next.set('tab', tab);
    return next;
  });
  const [loading, setLoading] = useState(false);
  const [showDayBookModal, setShowDayBookModal] = useState(false);

  // Masters
  const [classes, setClasses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [allStudents, setAllStudents] = useState([]);

  // --- TAB 1: Fast Collection Counter State ---
  const [counterSearch, setCounterSearch] = useState('');
  const [counterClassFilter, setCounterClassFilter] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [studentFeeDetails, setStudentFeeDetails] = useState(null);
  const [counterLoading, setCounterLoading] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [paymentForm, setPaymentForm] = useState({
    amount: '',
    paymentMethod: 'cash',
    transactionRef: '',
    remarks: '',
    applyLateFine: 0,
    selectedComponents: []
  });

  // --- TAB 2: Fee Receipts Ledger State ---
  const [receipts, setReceipts] = useState([]);
  const [receiptsLoading, setReceiptsLoading] = useState(false);
  const [receiptsSummary, setReceiptsSummary] = useState(null);
  const [receiptSearch, setReceiptSearch] = useState('');
  const [receiptClassFilter, setReceiptClassFilter] = useState('');
  const [receiptMethodFilter, setReceiptMethodFilter] = useState('all');
  const [receiptPage, setReceiptPage] = useState(1);
  const [receiptTotalPages, setReceiptTotalPages] = useState(1);

  // --- TAB 3: Defaulters State ---
  const [defaulters, setDefaulters] = useState([]);
  const [defaultersLoading, setDefaultersLoading] = useState(false);
  const [defaulterClassFilter, setDefaulterClassFilter] = useState('');
  const [defaulterSearch, setDefaulterSearch] = useState('');

  // --- TAB 4: Daily Collection State ---
  const [dailyData, setDailyData] = useState(null);
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyLoading, setDailyLoading] = useState(false);

  // Receipt Modal State
  const [activeReceiptForModal, setActiveReceiptForModal] = useState(null);
  const [receiptModalOpen, setReceiptModalOpen] = useState(false);

  // Razorpay Payment Link Share Modal
  const [targetStudentForShareModal, setTargetStudentForShareModal] = useState(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  // Initial load
  useEffect(() => {
    loadMasters();
  }, []);

  // Tab switch effect
  useEffect(() => {
    if (activeTab === 'ledger') fetchReceipts();
    if (activeTab === 'defaulters') fetchDefaulters();
    if (activeTab === 'daily') fetchDailyReport();
  }, [activeTab]);

  useAutoRefresh(
    () => {
      if (activeTab === 'ledger') fetchReceipts({ silent: true });
      if (activeTab === 'daily') fetchDailyReport({ silent: true });
    },
    { interval: 30000, events: ['payment-verified', 'new-enrollment'] }
  );

  const loadMasters = async () => {
    try {
      const [clsRes, sessRes, stuRes] = await Promise.all([
        academicApi.getClasses(),
        academicApi.getSessions(),
        getAllStudents({ limit: 300 })
      ]);
      setClasses(clsRes?.data?.data || []);
      setSessions(sessRes?.data?.data || []);
      setAllStudents(stuRes?.data || []);
    } catch (err) {
      console.error('Error loading fee masters:', err);
    }
  };

  // --- Fast Counter Actions ---
  const filteredStudentList = useMemo(() => {
    return allStudents.filter(s => {
      if (counterClassFilter) {
        const sClassId = s.schoolClass?._id || s.schoolClass;
        if (sClassId !== counterClassFilter) return false;
      }
      if (counterSearch.trim()) {
        const q = counterSearch.toLowerCase();
        const name = `${s.personalInfo?.firstName || ''} ${s.personalInfo?.lastName || ''}`.toLowerCase();
        const roll = String(s.rollNumber || '').toLowerCase();
        const adm = String(s.admissionNumber || s.studentId || '').toLowerCase();
        return name.includes(q) || roll.includes(q) || adm.includes(q);
      }
      return true;
    });
  }, [allStudents, counterClassFilter, counterSearch]);

  const handleSelectStudentForCounter = async (student) => {
    setSelectedStudent(student);
    setCounterLoading(true);
    try {
      const res = await schoolFeeApi.getStudentFees(student._id);
      const data = res?.data?.data || null;
      setStudentFeeDetails(data);
      const pendingTotal = data?.summary?.totalPending || (student.fees?.pendingAmount ?? 0);
      setPaymentForm(prev => ({
        ...prev,
        amount: pendingTotal > 0 ? String(pendingTotal) : '',
        transactionRef: '',
        remarks: `Quarterly / Academic Term Fee for ${student.personalInfo?.firstName}`
      }));
    } catch (err) {
      toast.error('Could not fetch student fee details');
      setStudentFeeDetails(null);
    } finally {
      setCounterLoading(false);
    }
  };

  const handleProcessFeePayment = async (e) => {
    e.preventDefault();
    if (!selectedStudent?._id) {
      toast.error('Please select a student first');
      return;
    }
    const payAmount = Number(paymentForm.amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }

    setCollecting(true);
    try {
      const payload = {
        studentId: selectedStudent._id,
        amount: payAmount,
        paymentMethod: paymentForm.paymentMethod,
        gatewayPaymentId: paymentForm.transactionRef || undefined,
        remarks: paymentForm.remarks || undefined,
        applyLateFine: Number(paymentForm.applyLateFine || 0),
        breakdown: [
          { component: 'Tuition & Academic Term Fee', amount: payAmount }
        ]
      };

      const res = await schoolFeeApi.collectFee(payload);
      const receiptData = res?.data?.data?.receipt;

      toast.success(res?.data?.message || 'Payment recorded successfully!');

      // Populate fresh student data
      await handleSelectStudentForCounter(selectedStudent);

      // Open official 3-copy receipt modal
      if (receiptData) {
        // Hydrate receipt with current student info
        const hydrated = {
          ...receiptData,
          student: {
            ...selectedStudent,
            schoolClass: classes.find(c => c._id === (selectedStudent.schoolClass?._id || selectedStudent.schoolClass))
          },
          schoolClass: classes.find(c => c._id === (selectedStudent.schoolClass?._id || selectedStudent.schoolClass)),
          franchise: {
            name: user.franchiseName || 'ArionSchool ERP',
            address: 'Institutional Campus, Knowledge Park, Jabalpur, M.P.',
            affiliationNumber: '24108',
            schoolCode: '1042'
          }
        };
        setActiveReceiptForModal(hydrated);
        setReceiptModalOpen(true);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to record fee payment');
    } finally {
      setCollecting(false);
    }
  };

  // --- Fee Receipts Ledger Actions ---
  const fetchReceipts = async ({ page = 1, silent = false } = {}) => {
    if (!silent) setReceiptsLoading(true);
    try {
      const params = {
        page,
        limit: 15,
        search: receiptSearch || undefined,
        schoolClass: receiptClassFilter || undefined,
        paymentMethod: receiptMethodFilter !== 'all' ? receiptMethodFilter : undefined
      };
      const res = await schoolFeeApi.getReceipts(params);
      setReceipts(res?.data?.data || []);
      setReceiptsSummary(res?.data?.summary || null);
      setReceiptTotalPages(res?.data?.pagination?.totalPages || 1);
      setReceiptPage(page);
    } catch (err) {
      if (!silent) toast.error('Failed to load fee receipts ledger');
    } finally {
      if (!silent) setReceiptsLoading(false);
    }
  };

  // Open Receipt in 3-part modal from ledger
  const handleOpenReceiptFromLedger = async (receiptId) => {
    try {
      const res = await schoolFeeApi.getReceiptById(receiptId);
      if (res?.data?.data) {
        setActiveReceiptForModal(res.data.data);
        setReceiptModalOpen(true);
      }
    } catch (err) {
      toast.error('Could not load fee receipt details');
    }
  };

  // --- Defaulters Register Actions ---
  const fetchDefaulters = async () => {
    setDefaultersLoading(true);
    try {
      const params = { schoolClass: defaulterClassFilter || undefined };
      const res = await schoolFeeApi.getDefaulters(params);
      setDefaulters(res?.data?.data || []);
    } catch (err) {
      toast.error('Failed to load fee defaulters register');
    } finally {
      setDefaultersLoading(false);
    }
  };

  const filteredDefaulters = useMemo(() => {
    if (!defaulterSearch.trim()) return defaulters;
    const q = defaulterSearch.toLowerCase();
    return defaulters.filter(d => {
      const s = d.student || {};
      const name = `${s.personalInfo?.firstName || ''} ${s.personalInfo?.lastName || ''}`.toLowerCase();
      const roll = String(s.rollNumber || '').toLowerCase();
      const adm = String(s.admissionNumber || s.studentId || '').toLowerCase();
      return name.includes(q) || roll.includes(q) || adm.includes(q);
    });
  }, [defaulters, defaulterSearch]);

  // Quick switch from Defaulters to Counter tab
  const handleCollectForDefaulter = (student) => {
    setActiveTab('counter');
    handleSelectStudentForCounter(student);
  };

  // --- Daily Register Actions ---
  const fetchDailyReport = async ({ silent = false } = {}) => {
    if (!silent) setDailyLoading(true);
    try {
      const res = await schoolFeeApi.getDailyReport({ date: dailyDate });
      setDailyData(res?.data || null);
    } catch (err) {
      if (!silent) toast.error('Failed to load daily collection report');
    } finally {
      if (!silent) setDailyLoading(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-5 pb-12">
        <PageHeader
          title="School Fee Collection & Receipts Desk"
          subtitle="Manage class fee collections, issue 3-copy printed receipts, track fee balances, and monitor defaulters."
          icon={TbCurrencyRupee}
        />

        {/* Global Overview KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            title="Today's Collection"
            tone="success"
            icon={TbCurrencyRupee}
            value={formatCurrency(receiptsSummary?.todayCollected || dailyData?.totalCollected || 0)}
          />
          <StatCard
            title="Total Collection"
            tone="primary"
            icon={FiDollarSign}
            value={formatCurrency(receiptsSummary?.totalCollected || 0, { compact: true })}
          />
          <StatCard
            title="Total Receipts Issued"
            tone="info"
            icon={FiFileText}
            value={receiptsSummary?.totalReceipts || receipts.length || 0}
          />
          <StatCard
            title="Active Defaulters"
            tone="amber"
            icon={FiAlertTriangle}
            value={defaulters.length || 'Audit Active'}
          />
        </div>

        {/* Core Navigation Tabs */}
        <SubNavTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'counter', label: 'Fast Collection Counter', icon: TbCurrencyRupee },
            { id: 'ledger', label: 'Fee Receipts & Ledger', icon: FiList, badge: receipts.length },
            { id: 'defaulters', label: 'Class Defaulters Register', icon: FiAlertTriangle, badge: defaulters.length },
            { id: 'daily', label: 'Daily Cash Drawer Register', icon: FiCalendar }
          ]}
        />

        {/* ========================================================= */}
        {/* TAB 1: FAST COLLECTION COUNTER                            */}
        {/* ========================================================= */}
        {activeTab === 'counter' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 5 Cols: Student Selector Roster */}
            <div className="lg:col-span-5 space-y-3">
              <Card className="p-4 border-slate-200 bg-white space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <FiUser className="w-3.5 h-3.5 text-primary-600" />
                    Select Student to Collect Fee
                  </h3>
                  <Badge variant="outline" size="xs">
                    {filteredStudentList.length} Students
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <SelectField
                    value={counterClassFilter}
                    onChange={(e) => setCounterClassFilter(e.target.value)}
                  >
                    <option value="">All Classes</option>
                    {classes.map(c => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </SelectField>
                  <SearchInput
                    placeholder="Search name, roll..."
                    value={counterSearch}
                    onChange={(e) => setCounterSearch(e.target.value)}
                  />
                </div>

                <div className="max-h-[500px] overflow-y-auto space-y-1.5 pr-1 divide-y divide-slate-100">
                  {filteredStudentList.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">
                      No students match search filter.
                    </p>
                  ) : (
                    filteredStudentList.slice(0, 50).map(s => {
                      const isSelected = selectedStudent?._id === s._id;
                      const sClass = s.schoolClass?.name || s.course?.title || 'Class 10';
                      const pending = s.fees?.pendingAmount != null ? s.fees.pendingAmount : null;

                      return (
                        <div
                          key={s._id}
                          onClick={() => handleSelectStudentForCounter(s)}
                          className={`p-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 ${
                            isSelected
                              ? 'bg-primary-50/80 border border-primary-400 shadow-2xs'
                              : 'hover:bg-slate-50 border border-transparent'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                              {s.personalInfo?.firstName?.[0] || 'S'}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-xs text-slate-900 truncate">
                                {s.personalInfo?.firstName} {s.personalInfo?.lastName}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {sClass} · Roll: {s.rollNumber || '—'} · {s.studentId}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            {pending != null && (
                              <p className={`text-xs font-black ${pending > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                                {formatCurrency(pending)}
                              </p>
                            )}
                            <Badge variant={isSelected ? 'primary' : 'outline'} size="xs">
                              {isSelected ? 'Selected' : 'Select'}
                            </Badge>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </Card>
            </div>

            {/* Right 7 Cols: Counter Collection Form & Snapshot */}
            <div className="lg:col-span-7 space-y-4">
              {!selectedStudent ? (
                <Card className="p-12 text-center border-dashed border-2 border-slate-300 bg-slate-50/50">
                  <TbCurrencyRupee className="w-12 h-12 text-slate-400 mx-auto mb-2 opacity-50" />
                  <h3 className="font-bold text-slate-800 text-sm">Fee Collection Desk Ready</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Select a student from the left panel to load their live fee ledger, pending heads, concessions, and issue a 3-copy printed receipt.
                  </p>
                </Card>
              ) : counterLoading ? (
                <Card className="p-12 text-center border-slate-200 bg-white">
                  <PageLoading message="Loading student fee obligations and ledger..." />
                </Card>
              ) : (
                <Card className="p-5 border-slate-200 bg-white space-y-5">
                  {/* Student Snapshot Card */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-primary-600 text-white flex items-center justify-center font-black text-base shadow-xs">
                        {selectedStudent.personalInfo?.firstName?.[0] || 'S'}
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-900">
                          {selectedStudent.personalInfo?.firstName} {selectedStudent.personalInfo?.lastName}
                        </h4>
                        <p className="text-xs text-slate-600">
                          {selectedStudent.schoolClass?.name || 'Class 10'} · Section {selectedStudent.section?.name || 'A'} · Roll #{selectedStudent.rollNumber || '—'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Admission ID: <span className="font-mono font-semibold">{selectedStudent.admissionNumber || selectedStudent.studentId}</span> · Father: {selectedStudent.parentInfo?.fatherName || '—'}
                        </p>
                      </div>
                    </div>

                    <div className="flex gap-4 border-l border-slate-200 pl-4">
                      <div>
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Total Fees</p>
                        <p className="text-sm font-bold text-slate-900">
                          {formatCurrency(studentFeeDetails?.summary?.totalFees || selectedStudent.fees?.totalFees || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-slate-500 uppercase">Paid So Far</p>
                        <p className="text-sm font-bold text-emerald-600">
                          {formatCurrency(studentFeeDetails?.summary?.totalPaid || selectedStudent.fees?.paidAmount || 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-rose-600 uppercase">Balance Due</p>
                        <p className="text-base font-black text-rose-600">
                          {formatCurrency(studentFeeDetails?.summary?.totalPending || selectedStudent.fees?.pendingAmount || 0)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Open Obligations / Installments Breakdown */}
                  {studentFeeDetails?.obligations?.length > 0 && (
                    <div className="space-y-2">
                      <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Pending Fee Obligations / Terms
                      </h5>
                      <div className="rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100 text-xs">
                        {studentFeeDetails.obligations.map((ob, idx) => (
                          <div key={idx} className="p-2.5 flex items-center justify-between bg-white hover:bg-slate-50">
                            <div>
                              <p className="font-bold text-slate-900">{ob.component}</p>
                              <p className="text-[11px] text-slate-500">
                                Due: {ob.dueDate ? new Date(ob.dueDate).toLocaleDateString() : 'Immediate'}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold text-slate-800">{formatCurrency(ob.amountPending)}</p>
                              <Badge variant={ob.status === 'overdue' ? 'danger' : 'warning'} size="xs">
                                {ob.status}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Payment Collection Form */}
                  <form onSubmit={handleProcessFeePayment} className="space-y-4 pt-2 border-t border-slate-100">
                    <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <TbCurrencyRupee className="w-4 h-4 text-emerald-600" />
                      Record Fee Collection &amp; Issue Receipt
                    </h5>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Amount Paying Now (₹) *
                        </label>
                        <TextField
                          type="number"
                          min="1"
                          required
                          value={paymentForm.amount}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: e.target.value }))}
                          placeholder="e.g. 5000"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Payment Mode *
                        </label>
                        <SelectField
                          value={paymentForm.paymentMethod}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
                        >
                          <option value="cash">Cash (Counter)</option>
                          <option value="upi">UPI / QR Code</option>
                          <option value="cheque">Cheque / Demand Draft</option>
                          <option value="bank_transfer">Direct Bank Transfer</option>
                          <option value="card">Debit / Credit Card</option>
                          <option value="online">Online Payment Gateway</option>
                        </SelectField>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Cheque / Txn / Ref No.
                        </label>
                        <TextField
                          type="text"
                          value={paymentForm.transactionRef}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, transactionRef: e.target.value }))}
                          placeholder="e.g. UPI-92819 / CHQ-10492"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Late Fine Surcharge (₹)
                        </label>
                        <TextField
                          type="number"
                          min="0"
                          value={paymentForm.applyLateFine}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, applyLateFine: e.target.value }))}
                          placeholder="0"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Remarks / Note
                        </label>
                        <TextField
                          type="text"
                          value={paymentForm.remarks}
                          onChange={(e) => setPaymentForm(prev => ({ ...prev, remarks: e.target.value }))}
                          placeholder="e.g. Term 1 Tuition Fee Paid"
                        />
                      </div>
                    </div>

                    <div className="pt-3 flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        icon={FiShare2}
                        onClick={() => {
                          setTargetStudentForShareModal(selectedStudent);
                          setShareModalOpen(true);
                        }}
                      >
                        Generate Razorpay Link &amp; Share
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        icon={TbCurrencyRupee}
                        loading={collecting}
                        disabled={collecting}
                      >
                        {collecting ? 'Processing & Generating Receipt...' : 'Collect Fee & Print Official 3-Copy Receipt'}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: FEE RECEIPTS & LEDGER                              */}
        {/* ========================================================= */}
        {activeTab === 'ledger' && (
          <div className="space-y-4">
            <Card className="p-4 border-slate-200 bg-white">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <SearchInput
                  placeholder="Search receipt no, student name, roll..."
                  value={receiptSearch}
                  onChange={(e) => setReceiptSearch(e.target.value)}
                />
                <SelectField
                  value={receiptClassFilter}
                  onChange={(e) => setReceiptClassFilter(e.target.value)}
                >
                  <option value="">All Classes</option>
                  {classes.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </SelectField>
                <SelectField
                  value={receiptMethodFilter}
                  onChange={(e) => setReceiptMethodFilter(e.target.value)}
                >
                  <option value="all">All Payment Modes</option>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="cheque">Cheque</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                </SelectField>
                <Button
                  variant="primary"
                  icon={FiFilter}
                  onClick={() => fetchReceipts({ page: 1 })}
                >
                  Apply Filters
                </Button>
              </div>
            </Card>

            <Card className="border-slate-200 overflow-hidden bg-white">
              <TableWrapper>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Receipt No.</TableHeader>
                      <TableHeader>Student Name</TableHeader>
                      <TableHeader>Class &amp; Section</TableHeader>
                      <TableHeader>Particulars / Heads</TableHeader>
                      <TableHeader className="text-right">Amount Paid</TableHeader>
                      <TableHeader>Mode</TableHeader>
                      <TableHeader>Date &amp; Time</TableHeader>
                      <TableHeader>Cashier</TableHeader>
                      <TableHeader className="text-right">Action</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {receiptsLoading ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-10 text-slate-500">
                          Loading fee receipts ledger...
                        </TableCell>
                      </TableRow>
                    ) : receipts.length === 0 ? (
                      <TableEmpty
                        colSpan={9}
                        title="No fee receipts found"
                        message="Try clearing filters or recording a fee payment at the counter."
                      />
                    ) : (
                      receipts.map(r => {
                        const s = r.student || {};
                        const p = s.personalInfo || {};
                        const clsName = r.schoolClass?.name || s.schoolClass?.name || 'Class 10';
                        const secName = s.section?.name || 'A';
                        const heads = r.breakdown?.map(b => b.component).join(', ') || 'Tuition Fee';

                        return (
                          <TableRow key={r._id} className="hover:bg-slate-50">
                            <TableCell className="font-mono font-bold text-xs text-primary-700">
                              {r.receiptNumber}
                            </TableCell>
                            <TableCell>
                              <p className="font-semibold text-xs text-slate-900">
                                {p.firstName} {p.lastName || ''}
                              </p>
                              <p className="text-[11px] text-slate-500 font-mono">
                                {s.admissionNumber || s.studentId || '—'}
                              </p>
                            </TableCell>
                            <TableCell className="text-xs text-slate-800">
                              <Badge variant="outline" size="xs">
                                {clsName} - {secName}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-600 max-w-[200px] truncate" title={heads}>
                              {heads}
                            </TableCell>
                            <TableCell className="text-right font-mono font-bold text-xs text-slate-900">
                              {formatCurrency(r.amount)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="primary" size="xs" className="uppercase">
                                {r.paymentMethod || 'cash'}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-[11px] text-slate-600">
                              {r.paidAt ? new Date(r.paidAt).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {r.collectedBy?.name || 'Counter'}
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                size="xs"
                                variant="outline"
                                icon={FiPrinter}
                                onClick={() => handleOpenReceiptFromLedger(r._id)}
                              >
                                View 3-Copy Receipt
                              </Button>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableWrapper>
            </Card>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: DEFAULTERS REGISTER                                */}
        {/* ========================================================= */}
        {activeTab === 'defaulters' && (
          <div className="space-y-4">
            <Card className="p-4 border-slate-200 bg-white">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <SearchInput
                  placeholder="Search student or roll no..."
                  value={defaulterSearch}
                  onChange={(e) => setDefaulterSearch(e.target.value)}
                />
                <SelectField
                  value={defaulterClassFilter}
                  onChange={(e) => setDefaulterClassFilter(e.target.value)}
                >
                  <option value="">All Classes</option>
                  {classes.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </SelectField>
                <Button
                  variant="primary"
                  icon={FiFilter}
                  onClick={fetchDefaulters}
                >
                  Refresh Defaulters
                </Button>
              </div>
            </Card>

            <Card className="border-slate-200 overflow-hidden bg-white">
              <TableWrapper>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Student Name</TableHeader>
                      <TableHeader>Class &amp; Section</TableHeader>
                      <TableHeader>Parent Contact</TableHeader>
                      <TableHeader>Pending Fee Components</TableHeader>
                      <TableHeader className="text-center">Days Overdue</TableHeader>
                      <TableHeader className="text-right">Total Balance Due</TableHeader>
                      <TableHeader className="text-right">Action</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {defaultersLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-10 text-slate-500">
                          Loading defaulters register...
                        </TableCell>
                      </TableRow>
                    ) : filteredDefaulters.length === 0 ? (
                      <TableEmpty
                        colSpan={7}
                        title="Zero fee defaulters"
                        message="All students are up-to-date with their fee payments!"
                      />
                    ) : (
                      filteredDefaulters.map((item, idx) => {
                        const s = item.student || {};
                        const p = s.personalInfo || {};
                        const clsName = s.schoolClass?.name || 'Class 10';
                        const secName = s.section?.name || 'A';
                        const phone = s.contactInfo?.phone || s.guardianInfo?.phone || s.parentInfo?.phone || '—';

                        return (
                          <TableRow key={idx} className="hover:bg-slate-50">
                            <TableCell>
                              <p className="font-bold text-xs text-slate-900">
                                {p.firstName} {p.lastName || ''}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Roll #{s.rollNumber || '—'} · {s.admissionNumber || s.studentId}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" size="xs">
                                {clsName} - {secName}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700">
                              {phone}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600 max-w-[220px]">
                              {item.pendingComponents?.map(c => c.component).join(', ') || 'Tuition Fee'}
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={item.daysOverdue > 30 ? 'danger' : 'warning'} size="xs">
                                {item.daysOverdue} Days Overdue
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right font-mono font-black text-sm text-rose-600">
                              {formatCurrency(item.totalPending)}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button
                                  size="xs"
                                  variant="outline"
                                  icon={FiShare2}
                                  onClick={() => {
                                    setTargetStudentForShareModal({
                                      ...s,
                                      fees: { pendingAmount: item.totalPending }
                                    });
                                    setShareModalOpen(true);
                                  }}
                                  title="Generate & Send Razorpay Payment Link to Parent via WhatsApp, Email, SMS"
                                >
                                  Send Link
                                </Button>
                                <Button
                                  size="xs"
                                  variant="primary"
                                  icon={TbCurrencyRupee}
                                  onClick={() => handleCollectForDefaulter(s)}
                                >
                                  Collect
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </TableWrapper>
            </Card>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: DAILY CASH DRAWER REGISTER                         */}
        {/* ========================================================= */}
        {activeTab === 'daily' && (
          <div className="space-y-4">
            <Card className="p-4 border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-bold text-slate-700">Audit Date:</label>
                <TextField
                  type="date"
                  value={dailyDate}
                  onChange={(e) => setDailyDate(e.target.value)}
                  className="w-44"
                />
                <Button size="sm" variant="primary" onClick={() => fetchDailyReport()}>
                  Load Cashier Register
                </Button>
              </div>

              {dailyData && (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-4 text-xs bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
                    <span>Transactions: <strong>{dailyData.count || 0}</strong></span>
                    <span className="text-emerald-700 font-bold">Total Inflow: <strong>{formatCurrency(dailyData.totalCollected || 0)}</strong></span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={FiPrinter}
                    disabled={!dailyData?.receipts?.length}
                    onClick={() => setShowDayBookModal(true)}
                  >
                    Export &amp; Print Day-Book
                  </Button>
                </div>
              )}
            </Card>

            {dailyData && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {Object.entries(dailyData.byPaymentMethod || {}).map(([mode, amt]) => (
                  <div key={mode} className="p-3.5 rounded-xl border border-slate-200 bg-white">
                    <p className="text-[10px] font-bold text-slate-500 uppercase">{mode.replace('_', ' ')}</p>
                    <p className="text-base font-black text-slate-900 mt-1">{formatCurrency(amt)}</p>
                  </div>
                ))}
              </div>
            )}

            <Card className="border-slate-200 overflow-hidden bg-white">
              <TableWrapper>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Receipt</TableHeader>
                      <TableHeader>Student</TableHeader>
                      <TableHeader>Class</TableHeader>
                      <TableHeader>Payment Mode</TableHeader>
                      <TableHeader className="text-right">Amount Collected</TableHeader>
                      <TableHeader>Collected By</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dailyLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-10 text-slate-500">
                          Loading daily cashier register...
                        </TableCell>
                      </TableRow>
                    ) : !dailyData?.receipts?.length ? (
                      <TableEmpty
                        colSpan={6}
                        title="No collections on this date"
                        message="Select a different date or record payments at the counter."
                      />
                    ) : (
                      dailyData.receipts.map(r => (
                        <TableRow key={r._id} className="hover:bg-slate-50">
                          <TableCell className="font-mono font-bold text-xs text-primary-700">{r.receiptNumber}</TableCell>
                          <TableCell className="text-xs font-semibold text-slate-900">
                            {r.student?.personalInfo?.firstName} {r.student?.personalInfo?.lastName || ''}
                          </TableCell>
                          <TableCell className="text-xs text-slate-700">{r.schoolClass?.name || 'Class 10'}</TableCell>
                          <TableCell>
                            <Badge variant="primary" size="xs" className="uppercase">{r.paymentMethod || 'cash'}</Badge>
                          </TableCell>
                          <TableCell className="text-right font-mono font-bold text-xs text-emerald-700">
                            {formatCurrency(r.amount)}
                          </TableCell>
                          <TableCell className="text-xs text-slate-600">{r.collectedBy?.name || 'Cashier'}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableWrapper>
            </Card>
          </div>
        )}

        {/* Official 3-Part School Fee Receipt Modal */}
        <SchoolFeeReceiptModal
          isOpen={receiptModalOpen}
          onClose={() => setReceiptModalOpen(false)}
          receipt={activeReceiptForModal}
        />

        {/* Razorpay Online Payment Link & Share Modal */}
        <ShareFeePaymentLinkModal
          isOpen={shareModalOpen}
          onClose={() => setShareModalOpen(false)}
          student={targetStudentForShareModal}
          defaultAmount={targetStudentForShareModal?.fees?.pendingAmount || 0}
        />

        {/* Official School Cash Drawer Day-Book Register Modal */}
        {showDayBookModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200">
              {/* Header / No-print toolbar */}
              <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 rounded-t-2xl flex items-center justify-between no-print">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Daily Cash Drawer &amp; Collection Register (Day-Book)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Audit Date: <strong>{dailyDate}</strong> • Total Collections: <strong>{dailyData?.count || 0} Receipts</strong>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowDayBookModal(false)}>
                    Close
                  </Button>
                  <Button size="sm" icon={FiPrinter} onClick={() => window.print()}>
                    Print Day-Book Report
                  </Button>
                </div>
              </div>

              {/* Printable Body */}
              <div className="p-6 overflow-y-auto flex-1 bg-slate-50/50">
                <style>{`
                  @media print {
                    body * {
                      visibility: hidden !important;
                    }
                    #printable-daybook, #printable-daybook * {
                      visibility: visible !important;
                    }
                    #printable-daybook {
                      position: absolute !important;
                      left: 0 !important;
                      top: 0 !important;
                      width: 100% !important;
                      margin: 0 !important;
                      padding: 8mm !important;
                      background: white !important;
                    }
                    .no-print {
                      display: none !important;
                    }
                  }
                `}</style>

                <div id="printable-daybook" className="bg-white p-6 rounded-xl border border-slate-200 print:border-none print:p-0">
                  {/* Header */}
                  <div className="text-center pb-4 border-b-2 border-slate-800 mb-4">
                    <h2 className="text-lg font-black uppercase tracking-wider text-slate-900">{schoolName}</h2>
                    <p className="text-xs font-bold text-slate-700 uppercase mt-0.5">
                      DAILY CASH REGISTER &amp; COLLECTION DAY-BOOK
                    </p>
                    <div className="flex items-center justify-between mt-3 text-xs text-slate-600 font-mono">
                      <span>Audit Date: <strong className="text-slate-900">{dailyDate}</strong></span>
                      <span>Printed: {new Date().toLocaleString('en-IN')}</span>
                      <span>Total Inflow: <strong className="text-emerald-700 text-sm">{formatCurrency(dailyData?.totalCollected || 0)}</strong></span>
                    </div>
                  </div>

                  {/* Payment Mode Breakdown */}
                  <div className="mb-4">
                    <p className="text-[11px] font-bold text-slate-700 uppercase mb-1.5">Collection Breakdown by Payment Instrument:</p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                      {Object.entries(dailyData?.byPaymentMethod || {}).map(([mode, amt]) => (
                        <div key={mode} className="p-2 border border-slate-200 rounded-lg bg-slate-50 text-center">
                          <span className="text-[10px] font-bold text-slate-500 uppercase block">{mode.replace('_', ' ')}</span>
                          <strong className="text-xs font-mono text-slate-900">{formatCurrency(amt)}</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Receipts Itemized Table */}
                  <table className="w-full text-left border border-slate-300 text-xs">
                    <thead className="bg-slate-100 font-bold border-b border-slate-300 text-slate-700">
                      <tr>
                        <th className="p-2 border-r border-slate-300 w-10 text-center">#</th>
                        <th className="p-2 border-r border-slate-300">Receipt No</th>
                        <th className="p-2 border-r border-slate-300">Student Name &amp; ID</th>
                        <th className="p-2 border-r border-slate-300">Class</th>
                        <th className="p-2 border-r border-slate-300">Mode</th>
                        <th className="p-2 border-r border-slate-300 text-right">Amount (₹)</th>
                        <th className="p-2">Cashier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailyData?.receipts?.map((r, idx) => (
                        <tr key={r._id || idx} className="border-b border-slate-200 hover:bg-slate-50/50">
                          <td className="p-2 text-center text-slate-400 font-mono border-r border-slate-200">{idx + 1}</td>
                          <td className="p-2 font-mono font-bold text-slate-900 border-r border-slate-200">{r.receiptNumber}</td>
                          <td className="p-2 border-r border-slate-200">
                            <span className="font-semibold text-slate-900 block">{r.student?.name || 'Student'}</span>
                            <span className="text-[10px] font-mono text-slate-500">{r.student?.studentId}</span>
                          </td>
                          <td className="p-2 border-r border-slate-200 text-slate-700">{r.student?.className || 'Class'}</td>
                          <td className="p-2 border-r border-slate-200">
                            <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200">
                              {r.paymentMethod || 'cash'}
                            </span>
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-emerald-800 border-r border-slate-200">
                            {formatCurrency(r.amount)}
                          </td>
                          <td className="p-2 text-slate-600 text-[11px]">{r.collectedBy?.name || 'Cashier'}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-800">
                      <tr>
                        <td colSpan={5} className="p-2 text-right uppercase">Net Total Daily Collection:</td>
                        <td className="p-2 text-right font-mono text-sm text-emerald-900">
                          {formatCurrency(dailyData?.totalCollected || 0)}
                        </td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>

                  {/* Signatures & Seal */}
                  <div className="grid grid-cols-3 gap-6 pt-10 mt-8 border-t border-slate-300 text-center text-xs text-slate-600">
                    <div className="border-t border-dotted border-slate-400 pt-2 font-medium">
                      Cashier's Signature
                    </div>
                    <div className="border-t border-dotted border-slate-400 pt-2 font-medium">
                      Accountant / Bursar
                    </div>
                    <div className="border-t border-dotted border-slate-400 pt-2 font-bold text-slate-900">
                      Principal / Head of Institution
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
};

export default ManagePayments;
