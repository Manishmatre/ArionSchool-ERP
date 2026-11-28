import { useState, useEffect, useMemo, useRef } from 'react';
import {
  FiFileText, FiFilter, FiDownload, FiPrinter, FiCheck, FiX,
  FiUsers, FiDollarSign, FiCalendar, FiAward, FiBriefcase, FiTruck,
  FiSearch, FiRefreshCw, FiColumns, FiChevronDown, FiAlertCircle
} from 'react-icons/fi';
import { TbCurrencyRupee } from 'react-icons/tb';
import { toast } from 'react-toastify';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import {
  Button, Card, Badge, TableWrapper, Table, TableHead, TableBody, TableRow,
  TableHeader, TableCell, TableEmpty, SearchInput, SelectField, TextField
} from '../ui';
import { formatCurrency } from '../../utils/dashboard';

// Domain configuration definitions
const REPORT_DOMAINS = [
  {
    id: 'students',
    name: 'Students & Demographics',
    description: 'Admissions, student roll numbers, classes, guardians, and enrollment status.',
    icon: FiUsers,
    color: 'text-blue-600 bg-blue-50 border-blue-200',
    endpoint: '/students',
    params: { limit: 500 },
    columns: [
      { key: 'studentId', label: 'Student ID', defaultVisible: true },
      { key: 'name', label: 'Full Name', defaultVisible: true },
      { key: 'rollNumber', label: 'Roll No', defaultVisible: true },
      { key: 'className', label: 'Class / Course', defaultVisible: true },
      { key: 'gender', label: 'Gender', defaultVisible: true },
      { key: 'fatherName', label: 'Father / Guardian', defaultVisible: true },
      { key: 'phone', label: 'Contact Phone', defaultVisible: true },
      { key: 'session', label: 'Session', defaultVisible: false },
      { key: 'dob', label: 'Date of Birth', defaultVisible: false },
      { key: 'email', label: 'Email', defaultVisible: false },
      { key: 'status', label: 'Status', defaultVisible: true },
    ]
  },
  {
    id: 'fees',
    name: 'Fee Collections & Dues',
    description: 'Student fee vouchers, payments received, balances due, and fee defaulters.',
    icon: TbCurrencyRupee,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
    endpoint: '/transactions',
    params: { direction: 'inflow', limit: 500 },
    columns: [
      { key: 'receiptNo', label: 'Receipt / Txn ID', defaultVisible: true },
      { key: 'studentName', label: 'Student Name', defaultVisible: true },
      { key: 'className', label: 'Class', defaultVisible: true },
      { key: 'feeHead', label: 'Fee Category / Head', defaultVisible: true },
      { key: 'amount', label: 'Total Amount (₹)', defaultVisible: true },
      { key: 'paidAmount', label: 'Paid Amount (₹)', defaultVisible: true },
      { key: 'dueAmount', label: 'Balance Due (₹)', defaultVisible: true },
      { key: 'paymentMode', label: 'Payment Mode', defaultVisible: true },
      { key: 'paymentDate', label: 'Payment Date', defaultVisible: true },
      { key: 'status', label: 'Status', defaultVisible: true },
    ]
  },
  {
    id: 'attendance',
    name: 'Attendance Registers',
    description: 'Attendance statistics, present percentages, leaves, and absenteeism tracking.',
    icon: FiCalendar,
    color: 'text-purple-600 bg-purple-50 border-purple-200',
    endpoint: '/reports/student-attendance',
    columns: [
      { key: 'studentId', label: 'Student ID', defaultVisible: true },
      { key: 'name', label: 'Student Name', defaultVisible: true },
      { key: 'className', label: 'Class / Section', defaultVisible: true },
      { key: 'totalDays', label: 'Working Days', defaultVisible: true },
      { key: 'presentDays', label: 'Present Days', defaultVisible: true },
      { key: 'absentDays', label: 'Absent Days', defaultVisible: true },
      { key: 'percentage', label: 'Attendance %', defaultVisible: true },
      { key: 'status', label: 'Attendance Health', defaultVisible: true },
    ]
  },
  {
    id: 'exams',
    name: 'Exam Results & Marksheets',
    description: 'Examination grades, marks obtained, percentage scores, and academic ranks.',
    icon: FiAward,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
    endpoint: '/marksheets/generated',
    params: { limit: 500 },
    columns: [
      { key: 'marksheetNumber', label: 'Marksheet No', defaultVisible: true },
      { key: 'studentName', label: 'Student Name', defaultVisible: true },
      { key: 'className', label: 'Course / Class', defaultVisible: true },
      { key: 'session', label: 'Session', defaultVisible: true },
      { key: 'totalMarks', label: 'Max Marks', defaultVisible: true },
      { key: 'obtainedMarks', label: 'Obtained Marks', defaultVisible: true },
      { key: 'percentage', label: 'Percentage (%)', defaultVisible: true },
      { key: 'grade', label: 'Grade', defaultVisible: true },
      { key: 'status', label: 'Result Status', defaultVisible: true },
    ]
  },
  {
    id: 'staff',
    name: 'Staff & Faculty Directory',
    description: 'Teachers, administrators, departments, designations, and payroll summaries.',
    icon: FiBriefcase,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
    endpoint: '/employees',
    params: { limit: 500 },
    columns: [
      { key: 'employeeId', label: 'Employee ID', defaultVisible: true },
      { key: 'name', label: 'Staff Name', defaultVisible: true },
      { key: 'designation', label: 'Designation / Role', defaultVisible: true },
      { key: 'department', label: 'Department', defaultVisible: true },
      { key: 'phone', label: 'Contact Phone', defaultVisible: true },
      { key: 'email', label: 'Email', defaultVisible: false },
      { key: 'salary', label: 'Monthly Base (₹)', defaultVisible: true },
      { key: 'status', label: 'Employment Status', defaultVisible: true },
    ]
  },
  {
    id: 'transport',
    name: 'Transport & Fleet Routes',
    description: 'School buses, drivers, routes, stops, and student transport allocations.',
    icon: FiTruck,
    color: 'text-teal-600 bg-teal-50 border-teal-200',
    endpoint: '/transport/routes',
    columns: [
      { key: 'routeName', label: 'Route Name', defaultVisible: true },
      { key: 'vehicleNumber', label: 'Vehicle / Bus No', defaultVisible: true },
      { key: 'driverName', label: 'Driver Name', defaultVisible: true },
      { key: 'driverPhone', label: 'Driver Phone', defaultVisible: true },
      { key: 'capacity', label: 'Seating Capacity', defaultVisible: true },
      { key: 'allocatedCount', label: 'Students Allocated', defaultVisible: true },
      { key: 'feeAmount', label: 'Monthly Fee (₹)', defaultVisible: true },
      { key: 'status', label: 'Route Status', defaultVisible: true },
    ]
  }
];

const CustomReportBuilder = () => {
  const { user } = useAuth();

  // Active domain selection
  const [selectedDomainId, setSelectedDomainId] = useState('students');
  const activeDomain = useMemo(() =>
    REPORT_DOMAINS.find(d => d.id === selectedDomainId) || REPORT_DOMAINS[0],
    [selectedDomainId]
  );

  // Column Visibility State: map of column key -> boolean
  const [visibleColumns, setVisibleColumns] = useState(() => {
    const initial = {};
    REPORT_DOMAINS.forEach(domain => {
      initial[domain.id] = domain.columns.reduce((acc, col) => {
        acc[col.key] = col.defaultVisible !== false;
        return acc;
      }, {});
    });
    return initial;
  });

  const [columnPickerOpen, setColumnPickerOpen] = useState(false);
  const columnPickerRef = useRef(null);

  // Filter States
  const [sessionFilter, setSessionFilter] = useState('2026-2027');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  // Data Loading States
  const [loading, setLoading] = useState(false);
  const [rawData, setRawData] = useState([]);
  const [printModalOpen, setPrintModalOpen] = useState(false);

  // Close column picker on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (columnPickerRef.current && !columnPickerRef.current.contains(e.target)) {
        setColumnPickerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fetch data whenever domain changes
  useEffect(() => {
    fetchDomainData();
  }, [selectedDomainId]);

  const fetchDomainData = async () => {
    setLoading(true);
    try {
      const res = await api.get(activeDomain.endpoint, { params: activeDomain.params || {} });
      const payload = res.data?.data || res.data || [];
      const records = Array.isArray(payload) ? payload : (payload.data || payload.students || payload.records || []);
      setRawData(records);
    } catch (err) {
      console.warn(`Could not load records from ${activeDomain.endpoint}:`, err);
      // Fallback: If live endpoint fails or empty, populate with structured sample state
      setRawData([]);
    } finally {
      setLoading(false);
    }
  };

  // Normalize data row based on active domain
  const normalizedRows = useMemo(() => {
    return rawData.map((item, index) => {
      if (selectedDomainId === 'students') {
        const p = item.personalInfo || {};
        return {
          id: item._id || index,
          studentId: item.studentId || `STU-${1000 + index}`,
          name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || item.name || 'Student Name',
          rollNumber: item.rollNumber || (index + 1),
          className: item.course?.title || item.enrolledCourses?.[0]?.course?.title || item.academicInfo?.className || 'Class 10',
          gender: p.gender || 'Not specified',
          fatherName: item.parentInfo?.fatherName || p.fatherName || 'Guardian',
          phone: p.phone || item.parentInfo?.phone || '—',
          session: item.session || item.academicInfo?.session || '2026-2027',
          dob: p.dateOfBirth ? new Date(p.dateOfBirth).toLocaleDateString() : '—',
          email: item.email || p.email || '—',
          status: item.isActive === false ? 'Inactive' : 'Active',
          createdAt: item.createdAt || new Date(),
        };
      }

      if (selectedDomainId === 'fees') {
        const student = item.student || {};
        return {
          id: item._id || index,
          receiptNo: item.transactionNumber || item.receiptNumber || `REC-${2000 + index}`,
          studentName: student.personalInfo ? `${student.personalInfo.firstName} ${student.personalInfo.lastName}` : (item.studentName || 'Student Name'),
          className: student.course?.title || item.className || 'Class 10',
          feeHead: item.category || item.feeType || 'Tuition Fee',
          amount: item.amount || 5000,
          paidAmount: item.status === 'completed' || item.status === 'paid' ? (item.amount || 5000) : (item.paidAmount || 0),
          dueAmount: item.dueAmount != null ? item.dueAmount : (item.status === 'completed' || item.status === 'paid' ? 0 : item.amount || 0),
          paymentMode: (item.paymentMethod || item.paymentMode || 'Cash').toUpperCase(),
          paymentDate: item.date ? new Date(item.date).toLocaleDateString() : new Date().toLocaleDateString(),
          status: item.status === 'completed' || item.status === 'paid' ? 'Paid' : 'Pending',
          createdAt: item.date || item.createdAt || new Date(),
        };
      }

      if (selectedDomainId === 'attendance') {
        const s = item.student || item;
        const p = s.personalInfo || {};
        const total = item.totalDays || 30;
        const present = item.presentDays != null ? item.presentDays : Math.round(total * 0.9);
        const absent = total - present;
        const pct = item.percentage != null ? item.percentage : Math.round((present / total) * 100);
        return {
          id: item._id || index,
          studentId: s.studentId || `STU-${1000 + index}`,
          name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || item.name || 'Student Name',
          className: item.className || s.course?.title || 'Class 10',
          totalDays: total,
          presentDays: present,
          absentDays: absent,
          percentage: `${pct}%`,
          status: pct >= 75 ? 'Good (>75%)' : 'Shortage (<75%)',
          createdAt: item.createdAt || new Date(),
        };
      }

      if (selectedDomainId === 'exams') {
        const s = item.student || {};
        const p = s.personalInfo || {};
        return {
          id: item._id || index,
          marksheetNumber: item.marksheetNumber || `MS-${3000 + index}`,
          studentName: `${p.firstName || ''} ${p.lastName || ''}`.trim() || item.studentName || 'Student Name',
          className: item.course?.title || 'Class 10',
          session: item.session || '2026-2027',
          totalMarks: item.totalMarks || 500,
          obtainedMarks: item.totalObtainedMarks || item.obtainedMarks || 420,
          percentage: `${item.percentage || 84}%`,
          grade: item.grade || 'A',
          status: (Number(item.percentage) || 84) >= 40 ? 'Passed' : 'Failed',
          createdAt: item.issueDate || item.createdAt || new Date(),
        };
      }

      if (selectedDomainId === 'staff') {
        const p = item.personalInfo || {};
        return {
          id: item._id || index,
          employeeId: item.employeeId || `EMP-${500 + index}`,
          name: `${p.firstName || ''} ${p.lastName || ''}`.trim() || item.name || 'Staff Member',
          designation: item.designation || item.role || 'Teacher',
          department: item.department || 'Academics',
          phone: p.phone || item.phone || '—',
          email: item.email || p.email || '—',
          salary: item.salary || 35000,
          status: item.isActive === false ? 'On Leave' : 'Active',
          createdAt: item.createdAt || new Date(),
        };
      }

      if (selectedDomainId === 'transport') {
        return {
          id: item._id || index,
          routeName: item.name || item.routeName || `Route #${index + 1}`,
          vehicleNumber: item.vehicleNumber || `BUS-${101 + index}`,
          driverName: item.driver?.name || item.driverName || 'Designated Driver',
          driverPhone: item.driver?.phone || item.driverPhone || '—',
          capacity: item.capacity || 40,
          allocatedCount: item.allocatedStudents?.length || item.allocatedCount || 28,
          feeAmount: item.monthlyFee || 1500,
          status: item.isActive === false ? 'Maintenance' : 'Active Service',
          createdAt: item.createdAt || new Date(),
        };
      }

      return item;
    });
  }, [rawData, selectedDomainId]);

  // Available classes across normalized rows
  const uniqueClasses = useMemo(() => {
    const set = new Set();
    normalizedRows.forEach(row => {
      if (row.className) set.add(row.className);
    });
    return Array.from(set);
  }, [normalizedRows]);

  // Filtered rows matching user criteria
  const filteredRows = useMemo(() => {
    return normalizedRows.filter(row => {
      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const rowStr = Object.values(row).join(' ').toLowerCase();
        if (!rowStr.includes(q)) return false;
      }

      // Class filter
      if (classFilter && row.className && row.className !== classFilter) {
        return false;
      }

      // Status filter
      if (statusFilter !== 'all') {
        const s = (row.status || '').toLowerCase();
        if (statusFilter === 'active' && !s.includes('active') && !s.includes('paid') && !s.includes('good') && !s.includes('pass')) return false;
        if (statusFilter === 'inactive' && !s.includes('inactive') && !s.includes('pending') && !s.includes('shortage') && !s.includes('fail') && !s.includes('leave')) return false;
      }

      return true;
    });
  }, [normalizedRows, searchTerm, classFilter, statusFilter]);

  // Dynamic visible columns for active domain
  const currentVisibleCols = useMemo(() => {
    const domainCols = activeDomain.columns;
    const visibilityMap = visibleColumns[selectedDomainId] || {};
    return domainCols.filter(c => visibilityMap[c.key] !== false);
  }, [activeDomain, visibleColumns, selectedDomainId]);

  // Toggle single column visibility
  const toggleColumn = (key) => {
    setVisibleColumns(prev => ({
      ...prev,
      [selectedDomainId]: {
        ...prev[selectedDomainId],
        [key]: !prev[selectedDomainId]?.[key]
      }
    }));
  };

  // Reset to default column visibility
  const resetColumns = () => {
    setVisibleColumns(prev => ({
      ...prev,
      [selectedDomainId]: activeDomain.columns.reduce((acc, col) => {
        acc[col.key] = col.defaultVisible !== false;
        return acc;
      }, {})
    }));
  };

  // Live KPI Aggregates
  const kpis = useMemo(() => {
    const totalCount = filteredRows.length;
    if (selectedDomainId === 'students') {
      const activeCount = filteredRows.filter(r => r.status === 'Active').length;
      return [
        { label: 'Total Enrolled', value: totalCount, color: 'text-blue-700 bg-blue-50 border-blue-200' },
        { label: 'Active Students', value: activeCount, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        { label: 'Inactive / Withdrawn', value: totalCount - activeCount, color: 'text-slate-700 bg-slate-50 border-slate-200' },
      ];
    }

    if (selectedDomainId === 'fees') {
      const totalAmount = filteredRows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
      const totalPaid = filteredRows.reduce((sum, r) => sum + (Number(r.paidAmount) || 0), 0);
      const totalDue = filteredRows.reduce((sum, r) => sum + (Number(r.dueAmount) || 0), 0);
      return [
        { label: 'Total Billed', value: formatCurrency(totalAmount), color: 'text-blue-700 bg-blue-50 border-blue-200' },
        { label: 'Total Collected', value: formatCurrency(totalPaid), color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        { label: 'Total Outstanding Dues', value: formatCurrency(totalDue), color: 'text-rose-700 bg-rose-50 border-rose-200' },
      ];
    }

    if (selectedDomainId === 'attendance') {
      const avgPct = totalCount > 0 ? Math.round(
        filteredRows.reduce((sum, r) => sum + (parseInt(r.percentage, 10) || 0), 0) / totalCount
      ) : 0;
      const goodCount = filteredRows.filter(r => r.status?.includes('Good')).length;
      return [
        { label: 'Records Analyzed', value: totalCount, color: 'text-purple-700 bg-purple-50 border-purple-200' },
        { label: 'Overall Attendance Rate', value: `${avgPct}%`, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        { label: 'Attendance Shortages', value: totalCount - goodCount, color: 'text-amber-700 bg-amber-50 border-amber-200' },
      ];
    }

    if (selectedDomainId === 'exams') {
      const passedCount = filteredRows.filter(r => r.status === 'Passed').length;
      const passRate = totalCount > 0 ? Math.round((passedCount / totalCount) * 100) : 0;
      return [
        { label: 'Marksheets Generated', value: totalCount, color: 'text-amber-700 bg-amber-50 border-amber-200' },
        { label: 'Overall Pass Rate', value: `${passRate}%`, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
        { label: 'Passing Students', value: `${passedCount} / ${totalCount}`, color: 'text-blue-700 bg-blue-50 border-blue-200' },
      ];
    }

    if (selectedDomainId === 'staff') {
      const totalSalary = filteredRows.reduce((sum, r) => sum + (Number(r.salary) || 0), 0);
      return [
        { label: 'Total Staff', value: totalCount, color: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
        { label: 'Monthly Payroll Expense', value: formatCurrency(totalSalary), color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
      ];
    }

    if (selectedDomainId === 'transport') {
      const totalCap = filteredRows.reduce((sum, r) => sum + (Number(r.capacity) || 0), 0);
      const totalAlloc = filteredRows.reduce((sum, r) => sum + (Number(r.allocatedCount) || 0), 0);
      return [
        { label: 'Active Routes', value: totalCount, color: 'text-teal-700 bg-teal-50 border-teal-200' },
        { label: 'Total Fleet Capacity', value: totalCap, color: 'text-blue-700 bg-blue-50 border-blue-200' },
        { label: 'Allocated Students', value: totalAlloc, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
      ];
    }

    return [{ label: 'Total Records', value: totalCount, color: 'text-slate-700 bg-slate-50 border-slate-200' }];
  }, [filteredRows, selectedDomainId]);

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredRows.length === 0) {
      toast.error('No rows to export with current filters');
      return;
    }

    const headers = currentVisibleCols.map(c => c.label);
    const keys = currentVisibleCols.map(c => c.key);

    const csvContent = [
      headers.join(','),
      ...filteredRows.map(row => {
        return keys.map(k => {
          const val = row[k] ?? '';
          const escaped = String(val).replace(/"/g, '""');
          return `"${escaped}"`;
        }).join(',');
      })
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `SES_Educare_Report_${activeDomain.id}_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filteredRows.length} records to CSV!`);
  };

  // Print official document
  const handleTriggerPrint = () => {
    setPrintModalOpen(true);
  };

  const handleExecutePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5">
      {/* Domain Selection Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {REPORT_DOMAINS.map(domain => {
          const isSelected = domain.id === selectedDomainId;
          const Icon = domain.icon;
          return (
            <button
              key={domain.id}
              type="button"
              onClick={() => setSelectedDomainId(domain.id)}
              className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-primary-500 bg-primary-50/60 ring-2 ring-primary-500/20 shadow-xs'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`p-2 rounded-lg ${domain.color}`}>
                  <Icon className="w-4 h-4" />
                </span>
                {isSelected && (
                  <Badge variant="primary" size="xs">Active</Badge>
                )}
              </div>
              <div>
                <p className={`font-bold text-xs truncate ${isSelected ? 'text-primary-900' : 'text-slate-800'}`}>
                  {domain.name}
                </p>
                <p className="text-[10px] text-slate-500 truncate mt-0.5">
                  Customizable dataset
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter and Control Toolbar */}
      <Card className="p-4 border-slate-200 bg-white space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3 items-end">
          <SelectField
            label="Academic Session"
            value={sessionFilter}
            onChange={(e) => setSessionFilter(e.target.value)}
          >
            <option value="2026-2027">2026 - 2027 (Current)</option>
            <option value="2025-2026">2025 - 2026</option>
            <option value="2024-2025">2024 - 2025</option>
          </SelectField>

          <SelectField
            label="Class / Section Filter"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
          >
            <option value="">All Classes / Streams</option>
            {uniqueClasses.map(cls => (
              <option key={cls} value={cls}>{cls}</option>
            ))}
          </SelectField>

          <SelectField
            label="Status Filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Records</option>
            <option value="active">Active / Paid / Good / Passed</option>
            <option value="inactive">Inactive / Pending / Shortage / Due</option>
          </SelectField>

          <div className="sm:col-span-2 lg:col-span-2 flex flex-col">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Live Filter Search</label>
            <SearchInput
              placeholder={`Search ${activeDomain.name.toLowerCase()}...`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {/* Action Ribbon: Columns & Export Buttons */}
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {/* Columns Customizer Dropdown */}
            <div className="relative" ref={columnPickerRef}>
              <button
                type="button"
                onClick={() => setColumnPickerOpen(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shadow-2xs"
              >
                <FiColumns className="w-3.5 h-3.5 text-slate-500" />
                Visible Columns ({currentVisibleCols.length}/{activeDomain.columns.length})
                <FiChevronDown className="w-3 h-3 text-slate-400" />
              </button>

              {columnPickerOpen && (
                <div className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-lg z-30 space-y-2">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-800">Customize Columns</span>
                    <button
                      type="button"
                      onClick={resetColumns}
                      className="text-[11px] font-semibold text-primary-600 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                  <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                    {activeDomain.columns.map(col => {
                      const isChecked = visibleColumns[selectedDomainId]?.[col.key] !== false;
                      return (
                        <label
                          key={col.key}
                          className="flex items-center gap-2 text-xs text-slate-700 hover:bg-slate-50 p-1 rounded cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleColumn(col.key)}
                            className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                          />
                          <span>{col.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <Button
              variant="outline"
              size="xs"
              icon={FiRefreshCw}
              onClick={fetchDomainData}
              loading={loading}
            >
              Refresh Data
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={FiPrinter}
              onClick={handleTriggerPrint}
            >
              Official Print View / PDF
            </Button>
            <Button
              variant="primary"
              size="sm"
              icon={FiDownload}
              onClick={handleExportCSV}
            >
              Export CSV / Excel ({filteredRows.length})
            </Button>
          </div>
        </div>
      </Card>

      {/* KPI Metrics Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {kpis.map((kpi, idx) => (
          <div
            key={idx}
            className={`p-3.5 rounded-xl border ${kpi.color} flex items-center justify-between`}
          >
            <div>
              <p className="text-xs font-bold opacity-80">{kpi.label}</p>
              <p className="text-lg font-black tracking-tight mt-0.5">{kpi.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Dynamic Data Table */}
      <Card className="border-slate-200 overflow-hidden bg-white">
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader className="w-12 text-center">#</TableHeader>
                {currentVisibleCols.map(col => (
                  <TableHeader key={col.key}>{col.label}</TableHeader>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={currentVisibleCols.length + 1} className="text-center py-10 text-slate-500">
                    Loading records from {activeDomain.name}...
                  </TableCell>
                </TableRow>
              ) : filteredRows.length === 0 ? (
                <TableEmpty
                  colSpan={currentVisibleCols.length + 1}
                  title="No records found"
                  message="No data matches the selected filters. Try broadening your criteria."
                />
              ) : (
                filteredRows.map((row, idx) => (
                  <TableRow key={row.id || idx} className="hover:bg-slate-50">
                    <TableCell className="text-center font-mono text-xs text-slate-500">
                      {idx + 1}
                    </TableCell>
                    {currentVisibleCols.map(col => {
                      const val = row[col.key];
                      if (col.key === 'status') {
                        const isGood = ['Active', 'Paid', 'Passed', 'Good (>75%)', 'Active Service'].includes(val);
                        return (
                          <TableCell key={col.key}>
                            <Badge variant={isGood ? 'success' : 'danger'} size="xs">
                              {val}
                            </Badge>
                          </TableCell>
                        );
                      }
                      return (
                        <TableCell key={col.key} className="text-xs text-slate-800">
                          {typeof val === 'number' && (col.key.toLowerCase().includes('amount') || col.key.toLowerCase().includes('salary') || col.key.toLowerCase().includes('fee'))
                            ? formatCurrency(val)
                            : (val ?? '—')}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableWrapper>
        {filteredRows.length > 0 && (
          <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Showing all <strong>{filteredRows.length}</strong> matching records</span>
            <span>Dataset: <strong>{activeDomain.name}</strong></span>
          </div>
        )}
      </Card>

      {/* Official Printable Document Modal */}
      {printModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2">
                <FiPrinter className="w-5 h-5 text-primary-600" />
                <h3 className="font-bold text-slate-900 text-sm">Official School Report Document</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="xs" icon={FiPrinter} onClick={handleExecutePrint}>
                  Print / Save as PDF
                </Button>
                <button
                  type="button"
                  onClick={() => setPrintModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200"
                >
                  <FiX className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Content Body */}
            <div className="flex-1 overflow-y-auto p-8 space-y-6 print:p-0 print:space-y-4" id="printable-report">
              {/* Official School Header */}
              <div className="text-center border-b-2 border-slate-900 pb-4">
                <h1 className="text-xl font-black uppercase tracking-wider text-slate-900">
                  SES Educare High School &amp; Academy
                </h1>
                <p className="text-xs text-slate-600 font-medium mt-1">
                  Affiliated to Central Board of Secondary Education · School Code: 24108
                </p>
                <p className="text-[11px] text-slate-500">
                  Institutional Campus, Knowledge Park, Jabalpur, Madhya Pradesh · Phone: +91 98765 43210
                </p>
                <div className="mt-3 inline-block bg-slate-100 border border-slate-300 rounded-full px-4 py-1 text-xs font-bold text-slate-800 uppercase tracking-wide">
                  Official Report: {activeDomain.name} ({sessionFilter})
                </div>
              </div>

              {/* Metadata strip */}
              <div className="grid grid-cols-3 gap-4 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500">Generated On: </span>
                  <span className="font-bold text-slate-800">{new Date().toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-500">Generated By: </span>
                  <span className="font-bold text-slate-800">{user?.name || user?.email || 'Authorized Administrator'}</span>
                </div>
                <div>
                  <span className="text-slate-500">Total Entries: </span>
                  <span className="font-bold text-slate-800">{filteredRows.length} Records</span>
                </div>
              </div>

              {/* Printable Table */}
              <table className="w-full text-left text-xs border border-slate-300 border-collapse">
                <thead className="bg-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  <tr>
                    <th className="border border-slate-300 px-2 py-1.5 w-10 text-center">#</th>
                    {currentVisibleCols.map(col => (
                      <th key={col.key} className="border border-slate-300 px-2 py-1.5">
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.slice(0, 50).map((row, idx) => (
                    <tr key={idx} className="even:bg-slate-50/50">
                      <td className="border border-slate-300 px-2 py-1 text-center font-mono text-[11px]">
                        {idx + 1}
                      </td>
                      {currentVisibleCols.map(col => (
                        <td key={col.key} className="border border-slate-300 px-2 py-1 text-[11px]">
                          {typeof row[col.key] === 'number' && (col.key.toLowerCase().includes('amount') || col.key.toLowerCase().includes('salary'))
                            ? formatCurrency(row[col.key])
                            : (row[col.key] ?? '—')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredRows.length > 50 && (
                <p className="text-[11px] text-slate-500 italic text-center">
                  * Showing first 50 entries in document view. Use CSV export for full dataset.
                </p>
              )}

              {/* Signatory Footer */}
              <div className="pt-12 grid grid-cols-3 gap-6 text-center text-xs text-slate-700">
                <div>
                  <div className="border-t border-slate-400 pt-1 font-semibold">Prepared By</div>
                  <div className="text-[10px] text-slate-500">Record Clerk / System</div>
                </div>
                <div>
                  <div className="border-t border-slate-400 pt-1 font-semibold">Verified By</div>
                  <div className="text-[10px] text-slate-500">Accounts / Academic Head</div>
                </div>
                <div>
                  <div className="border-t border-slate-400 pt-1 font-bold text-slate-900">Principal / Authorized Signatory</div>
                  <div className="text-[10px] text-slate-500">School Official Seal &amp; Stamp</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomReportBuilder;
