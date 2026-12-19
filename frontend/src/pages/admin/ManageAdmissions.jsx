import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { useAuth } from '../../context/AuthContext';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import Pagination from '../../components/Pagination';
import api from '../../api/axios';
import {
  FiTrash2, FiEye, FiUserCheck, FiClock, FiCheckCircle, FiXCircle,
  FiUserPlus, FiArrowRight, FiFileText, FiAward, FiMail, FiPhone,
  FiCalendar, FiKey, FiExternalLink, FiUsers, FiLayers
} from 'react-icons/fi';
import {
  getAllAdmissions,
  deleteAdmission,
  updateAdmission,
  addNote,
  getAdmissionStats,
  convertToStudent
} from '../../api/admissionApi';
import {
  StatCard, PageLoading, FilterBar, FilterBarActions, SearchInput, SelectField,
  Button, Modal, TextArea, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  Badge, IconButton, FormField, FormGrid, TextField
} from '../../components/ui';

const STATUS_VARIANT = {
  pending: 'warning',
  contacted: 'primary',
  verified: 'primary',
  approved: 'success',
  rejected: 'danger',
  enrolled: 'success',
};

const PRIORITY_VARIANT = { low: 'neutral', medium: 'warning', high: 'danger' };

const ManageAdmissions = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const profileBase = user?.role === 'super_admin' ? '/admin/students' : '/school/students';
  const studentCreatePath = user?.role === 'super_admin' ? '/admin/students/add' : '/school/students/add';

  // Data state
  const [admissions, setAdmissions] = useState([]);
  const [stats, setStats] = useState(null);
  const [classes, setClasses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Tabs
  const [activeTab, setActiveTab] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');

  // Modals
  const [selectedAdmission, setSelectedAdmission] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [noteText, setNoteText] = useState('');

  // Convert to Student State
  const [convertingAdmission, setConvertingAdmission] = useState(null);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [submittingConvert, setSubmittingConvert] = useState(false);
  const [convertForm, setConvertForm] = useState({
    academicSessionId: '',
    schoolClassId: '',
    sectionId: '',
    rollNumber: '',
    firstName: '',
    lastName: '',
    gender: 'Other',
    dateOfBirth: '',
    bloodGroup: '',
    fatherName: '',
    motherName: '',
    guardianPhone: ''
  });

  // Success Credentials Modal
  const [enrolledResult, setEnrolledResult] = useState(null);
  const [showResultModal, setShowResultModal] = useState(false);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [admissionsRes, statsRes, classesRes, sessionsRes] = await Promise.all([
        getAllAdmissions({ limit: 200 }).catch(() => ({ data: [] })),
        getAdmissionStats().catch(() => ({ data: {} })),
        api.get('/academics/classes').catch(() => ({ data: { data: [] } })),
        api.get('/academics/sessions').catch(() => ({ data: { data: [] } }))
      ]);

      setAdmissions(admissionsRes.data || []);
      setStats(statsRes.data || null);
      setClasses((classesRes.data?.data || []).filter(item => item.isActive !== false));
      setSessions(sessionsRes.data?.data || []);
    } catch (error) {
      toast.error('Failed to fetch admissions data');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdmissions = async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const data = await getAllAdmissions({ limit: 200 });
      setAdmissions(data.data || []);
    } catch (error) {
      if (!silent) toast.error('Failed to refresh admissions');
      console.error(error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const data = await getAdmissionStats();
      setStats(data.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this admission application?')) return;
    try {
      await deleteAdmission(id);
      toast.success('Admission deleted successfully');
      setAdmissions((prev) => prev.filter((a) => a._id !== id));
      fetchStats();
    } catch (error) {
      toast.error('Failed to delete admission');
      console.error(error);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await updateAdmission(id, { status: newStatus });
      toast.success(`Application status updated to ${newStatus}`);
      setAdmissions((prev) =>
        prev.map((a) => (a._id === id ? { ...a, status: newStatus } : a))
      );
      fetchStats();
    } catch (error) {
      toast.error('Failed to update status');
      console.error(error);
    }
  };

  const handlePriorityChange = async (id, newPriority) => {
    try {
      await updateAdmission(id, { priority: newPriority });
      toast.success('Priority updated successfully');
      setAdmissions((prev) =>
        prev.map((a) => (a._id === id ? { ...a, priority: newPriority } : a))
      );
      fetchStats();
    } catch (error) {
      toast.error('Failed to update priority');
      console.error(error);
    }
  };

  const handleAddNote = async (id) => {
    if (!noteText.trim()) {
      toast.error('Please enter a note');
      return;
    }
    try {
      await addNote(id, { note: noteText });
      toast.success('Note added successfully');
      setNoteText('');
      fetchAdmissions({ silent: true });
      if (selectedAdmission?._id === id) {
        setSelectedAdmission((prev) => ({
          ...prev,
          notes: [
            ...(prev.notes || []),
            { note: noteText, date: new Date(), addedBy: { name: user?.name || 'Staff' } }
          ]
        }));
      }
    } catch (error) {
      toast.error('Failed to add note');
      console.error(error);
    }
  };

  const sameSchool = (record, admission) =>
    (record.franchise?._id || record.franchise) === (admission?.franchise?._id || admission?.franchise);
  const closeEnrollment = () => {
    setShowResultModal(false);
    setEnrolledResult(null);
  };

  // Convert to Student Open Handler
  const handleOpenConvertModal = (admission) => {
    setConvertingAdmission(admission);
    const rawName = (admission.fullName || '').trim();
    const nameParts = rawName.split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    const currentSession = sessions.find(item => sameSchool(item, admission) && item.isCurrent);
    const matchedClass = classes.find(item => sameSchool(item, admission) &&
      (item._id === admission.schoolClass || item.name?.toLowerCase() === admission.course?.toLowerCase()));

    setConvertForm({
      parentEmail: '',
      academicSessionId: admission.academicSession || currentSession?._id || '',
      schoolClassId: matchedClass?._id || admission.schoolClass || '',
      sectionId: admission.section || '',
      rollNumber: '',
      firstName,
      lastName,
      gender: admission.gender || 'Other',
      dateOfBirth: admission.dob ? new Date(admission.dob).toISOString().split('T')[0] : '',
      bloodGroup: admission.bloodGroup || '',
      fatherName: admission.fatherName || '',
      motherName: admission.motherName || '',
      guardianPhone: admission.fatherMobile || admission.phone || ''
    });

    setShowConvertModal(true);
  };

  // Sections for selected class
  const availableSections = useMemo(() => {
    if (!convertForm.schoolClassId) return [];
    const cls = classes.find((c) => c._id === convertForm.schoolClassId);
    return cls?.sections || [];
  }, [classes, convertForm.schoolClassId]);

  // Handle Convert Submission
  const handleConvertSubmit = async (e) => {
    e.preventDefault();
    if (!convertingAdmission) return;

    if (!convertForm.firstName.trim()) {
      toast.error('Student first name is required');
      return;
    }

    try {
      setSubmittingConvert(true);
      const payload = {
        parentEmail: convertForm.parentEmail?.trim() || undefined,
        academicSessionId: convertForm.academicSessionId || undefined,
        schoolClassId: convertForm.schoolClassId || undefined,
        sectionId: convertForm.sectionId || undefined,
        rollNumber: convertForm.rollNumber || undefined,
        personalInfo: {
          firstName: convertForm.firstName.trim(),
          lastName: convertForm.lastName.trim(),
          gender: convertForm.gender,
          dateOfBirth: convertForm.dateOfBirth || undefined,
          bloodGroup: convertForm.bloodGroup || undefined,
          fatherName: convertForm.fatherName || undefined,
          motherName: convertForm.motherName || undefined,
          fatherMobile: convertForm.guardianPhone || undefined
        }
      };

      const res = await convertToStudent(convertingAdmission._id, payload);
      toast.success('Student successfully enrolled into School ERP!');
      setShowConvertModal(false);

      if (res.data) {
        setEnrolledResult(res.data);
        setShowResultModal(true);
      }

      fetchAdmissions({ silent: true });
      fetchStats();
      if (showDetailsModal && selectedAdmission?._id === convertingAdmission._id) {
        setShowDetailsModal(false);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to convert admission to student');
      console.error(error);
    } finally {
      setSubmittingConvert(false);
    }
  };

  const openDetailsModal = (admission) => {
    setSelectedAdmission(admission);
    setShowDetailsModal(true);
  };

  const closeDetailsModal = () => {
    setShowDetailsModal(false);
    setSelectedAdmission(null);
    setNoteText('');
  };

  // SubNavTabs Definitions
  const navTabs = useMemo(() => {
    const total = admissions.length;
    const pending = admissions.filter((a) => a.status === 'pending').length;
    const contacted = admissions.filter((a) => a.status === 'contacted').length;
    const verified = admissions.filter((a) => a.status === 'verified').length;
    const approved = admissions.filter((a) => a.status === 'approved').length;
    const enrolled = admissions.filter((a) => a.status === 'enrolled' || a.convertedToStudent).length;
    const rejected = admissions.filter((a) => a.status === 'rejected').length;

    return [
      { id: 'all', label: 'All Applications', icon: FiLayers, badge: total },
      { id: 'pending', label: 'Pending Review', icon: FiClock, badge: pending },
      { id: 'contacted', label: 'Contacted', icon: FiPhone, badge: contacted },
      { id: 'verified', label: 'Document Verified', icon: FiFileText, badge: verified },
      { id: 'approved', label: 'Approved & Ready', icon: FiCheckCircle, badge: approved },
      { id: 'enrolled', label: 'Enrolled Students', icon: FiAward, badge: enrolled },
      { id: 'rejected', label: 'Rejected', icon: FiXCircle, badge: rejected },
    ];
  }, [admissions]);

  // Client-side filtering
  const filteredAdmissions = useMemo(() => {
    return admissions.filter((admission) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !searchTerm ||
        admission.fullName?.toLowerCase().includes(q) ||
        admission.email?.toLowerCase().includes(q) ||
        admission.phone?.includes(searchTerm) ||
        admission.course?.toLowerCase().includes(q) ||
        admission.admissionNumber?.toLowerCase().includes(q);

      const matchesTab =
        activeTab === 'all' ||
        (activeTab === 'enrolled' ? (admission.status === 'enrolled' || admission.convertedToStudent) : admission.status === activeTab);

      const matchesPriority = priorityFilter === 'all' || admission.priority === priorityFilter;

      return matchesSearch && matchesTab && matchesPriority;
    });
  }, [admissions, searchTerm, activeTab, priorityFilter]);

  const totalPages = Math.ceil(filteredAdmissions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedAdmissions = filteredAdmissions.slice(startIndex, startIndex + itemsPerPage);

  const handlePageChange = (page) => setCurrentPage(page);
  const handleItemsPerPageChange = (n) => {
    setItemsPerPage(n);
    setCurrentPage(1);
  };

  if (loading) {
    return (
      <Layout>
        <PageHeader title="Admissions & Lead CRM" subtitle="Manage student admission applications and enrollment pipeline" icon={FiUserCheck} />
        <PageLoading message="Loading admissions and pipeline records..." />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-4">
        <PageHeader
          title="Admissions & Lead CRM"
          subtitle="Enterprise admissions pipeline: enquiry, document verification, approval, and 1-click active enrollment"
          icon={FiUserCheck}
          actions={
            <div className="flex items-center gap-2">
              <Button icon={FiUserPlus} onClick={() => navigate(studentCreatePath)}>
                Direct Student Entry
              </Button>
            </div>
          }
        />

        {/* Global Statistics Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <StatCard title="Total Applications" tone="info" icon={FiUserCheck} value={stats?.total || admissions.length} />
          <StatCard title="Today's Leads" tone="success" icon={FiClock} value={stats?.today || 0} />
          <StatCard title="This Week" tone="purple" icon={FiCheckCircle} value={stats?.thisWeek || 0} />
          <StatCard title="Enrolled Students" tone="amber" icon={FiAward} value={admissions.filter(a => a.status === 'enrolled' || a.convertedToStudent).length} />
        </div>

        {/* Compact, Theme-Aware Sub-Navigation Tab Bar */}
        <SubNavTabs tabs={navTabs} activeTab={activeTab} onChange={(id) => { setActiveTab(id); setCurrentPage(1); }} />

        {/* Filters Bar */}
        <FilterBar>
          <SearchInput
            className="flex-1 max-w-md"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder="Search by student name, email, phone, application ID..."
          />
          <FilterBarActions>
            <SelectField
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setCurrentPage(1); }}
              className="min-w-[130px]"
            >
              <option value="all">All Priorities</option>
              <option value="high">High Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="low">Low Priority</option>
            </SelectField>
          </FilterBarActions>
        </FilterBar>

        {/* Applications Data Table */}
        <TableWrapper>
          <Table>
            <TableHead>
              <tr>
                <TableHeader>Applicant & Contact</TableHeader>
                <TableHeader>Applied Class / Course</TableHeader>
                <TableHeader>Campus / Location</TableHeader>
                <TableHeader>Status & Pipeline</TableHeader>
                <TableHeader>Priority</TableHeader>
                <TableHeader>Applied On</TableHeader>
                <TableHeader>Actions</TableHeader>
              </tr>
            </TableHead>
            <TableBody>
              {paginatedAdmissions.length === 0 ? (
                <TableEmpty colSpan={7} title="No admission applications found in this view" />
              ) : (
                paginatedAdmissions.map((admission) => {
                  const isEnrolled = admission.status === 'enrolled' || admission.convertedToStudent;
                  return (
                    <TableRow key={admission._id}>
                      <TableCell className="font-medium text-slate-900">
                        <div>
                          <div className="font-semibold text-slate-900">{admission.fullName}</div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span>{admission.email || 'No email'}</span>
                            {admission.phone && <span>• {admission.phone}</span>}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="!whitespace-normal">
                        <span className="font-medium text-slate-800">{admission.course || 'General Admission'}</span>
                        {admission.academicSession?.sessionName && (
                          <div className="text-[11px] text-slate-500">Session: {admission.academicSession.sessionName}</div>
                        )}
                      </TableCell>
                      <TableCell className="!whitespace-normal">
                        <div className="text-slate-800">{admission.city || 'Local'}{admission.state ? `, ${admission.state}` : ''}</div>
                        <div className="text-[11px] text-slate-500">{admission.center || 'Main Campus'}</div>
                      </TableCell>
                      <TableCell>
                        {isEnrolled ? (
                          <Badge variant="success" className="gap-1 font-bold">
                            <FiCheckCircle className="w-3 h-3" /> Enrolled
                          </Badge>
                        ) : (
                          <select
                            value={admission.status}
                            onChange={(e) => handleStatusChange(admission._id, e.target.value)}
                            className="text-xs font-semibold border border-slate-200 rounded-lg px-2 py-1 focus:ring-2 focus:ring-primary-500 cursor-pointer capitalize bg-white text-slate-800"
                          >
                            <option value="pending">Pending</option>
                            <option value="contacted">Contacted</option>
                            <option value="verified">Verified</option>
                            <option value="approved">Approved</option>
                            <option value="rejected">Rejected</option>
                          </select>
                        )}
                      </TableCell>
                      <TableCell>
                        <select
                          value={admission.priority || 'medium'}
                          onChange={(e) => handlePriorityChange(admission._id, e.target.value)}
                          className="text-xs font-semibold border border-slate-200 rounded-lg px-2 py-1 focus:ring-2 focus:ring-primary-500 cursor-pointer capitalize bg-white text-slate-800"
                        >
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </TableCell>
                      <TableCell className="text-slate-500 text-xs">
                        {new Date(admission.createdAt).toLocaleDateString()}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          {isEnrolled ? (
                            <Button
                              size="xs"
                              variant="secondary"
                              onClick={() => {
                                const targetId = admission.convertedToStudent?._id || admission.convertedToStudent;
                                if (targetId) navigate(`${profileBase}/${targetId}`);
                                else navigate(profileBase);
                              }}
                              className="text-[11px] font-semibold text-primary-700 bg-primary-50 border-primary-200"
                            >
                              <FiUsers className="w-3.5 h-3.5 mr-1" /> Profile
                            </Button>
                          ) : (
                            <Button
                              size="xs"
                              variant="primary"
                              onClick={() => handleOpenConvertModal(admission)}
                              className="text-[11px] font-semibold"
                            >
                              <FiUserCheck className="w-3.5 h-3.5 mr-1" /> Enroll
                            </Button>
                          )}
                          <IconButton
                            icon={FiEye}
                            variant="secondary"
                            title="View Full Application"
                            onClick={() => openDetailsModal(admission)}
                          />
                          {!isEnrolled && user?.role !== 'admission_officer' && <IconButton
                            icon={FiTrash2}
                            variant="danger"
                            title="Delete"
                            onClick={() => handleDelete(admission._id)}
                          />}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
            itemsPerPage={itemsPerPage}
            totalItems={filteredAdmissions.length}
            onItemsPerPageChange={handleItemsPerPageChange}
          />
        </TableWrapper>
      </div>

      {/* MODAL 1: CONVERT ADMISSION TO ENROLLED ACTIVE STUDENT */}
      <Modal
        open={showConvertModal && !!convertingAdmission}
        onClose={() => setShowConvertModal(false)}
        title="Confirm Admission & Enroll as Student"
        size="lg"
      >
        {convertingAdmission && (
          <form onSubmit={handleConvertSubmit} className="space-y-5">
            {/* Applicant Summary Header */}
            <div className="p-3.5 bg-primary-50/70 border border-primary-200/80 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-primary-700 uppercase tracking-wider">Applicant</span>
                <h4 className="font-bold text-slate-900 text-sm">{convertingAdmission.fullName}</h4>
                <p className="text-xs text-slate-600">
                  Applied for: <span className="font-semibold text-slate-800">{convertingAdmission.course || 'Standard Admission'}</span>
                  {convertingAdmission.phone && ` • Phone: ${convertingAdmission.phone}`}
                </p>
              </div>
              <Badge variant={convertingAdmission.status === 'approved' ? 'success' : 'primary'} className="capitalize">
                {convertingAdmission.status}
              </Badge>
            </div>

            {/* Academic Assignment */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                1. Academic Session, Class & Section Allocation
              </h4>
              <FormGrid columns={3}>
                <FormField label="Academic Session" required>
                  <select
                    name="academicSessionId" value={convertForm.academicSessionId}
                    onChange={(e) => setConvertForm({ ...convertForm, academicSessionId: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 font-medium"
                    required
                  >
                    <option value="">Select Academic Session</option>
                    {sessions.filter(item => sameSchool(item, convertingAdmission) && !['archived', 'completed'].includes(item.status)).map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.sessionName} {s.isCurrent ? '(Current Active)' : ''}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Assign Class" required>
                  <select
                    name="schoolClassId" value={convertForm.schoolClassId}
                    onChange={(e) => setConvertForm({ ...convertForm, schoolClassId: e.target.value, sectionId: '' })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 font-medium"
                    required
                  >
                    <option value="">Select School Class</option>
                    {classes.filter(item => sameSchool(item, convertingAdmission)).map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                </FormField>

                <FormField label="Assign Section" required={availableSections.length > 0}>
                  <select
                    name="sectionId" required={availableSections.length > 0} value={convertForm.sectionId}
                    onChange={(e) => setConvertForm({ ...convertForm, sectionId: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2 font-medium"
                  >
                    <option value="">Select Section</option>
                    {availableSections.map((s) => (
                      <option key={s._id} value={s._id}>
                        Section {s.name}
                      </option>
                    ))}
                  </select>
                </FormField>
              </FormGrid>
            </div>

            {/* Student Personal Info */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                2. Student Profile Details
              </h4>
              <FormGrid columns={3}>
                <FormField label="First Name" required>
                  <TextField
                    value={convertForm.firstName}
                    onChange={(e) => setConvertForm({ ...convertForm, firstName: e.target.value })}
                    required
                  />
                </FormField>
                <FormField label="Last Name">
                  <TextField
                    value={convertForm.lastName}
                    onChange={(e) => setConvertForm({ ...convertForm, lastName: e.target.value })}
                  />
                </FormField>
                <FormField label="Roll Number">
                  <TextField
                    placeholder="e.g. 101"
                    name="rollNumber" value={convertForm.rollNumber}
                    onChange={(e) => setConvertForm({ ...convertForm, rollNumber: e.target.value })}
                  />
                </FormField>

                <FormField label="Date of Birth">
                  <input
                    type="date"
                    value={convertForm.dateOfBirth}
                    onChange={(e) => setConvertForm({ ...convertForm, dateOfBirth: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2"
                  />
                </FormField>

                <FormField label="Gender">
                  <select
                    value={convertForm.gender}
                    onChange={(e) => setConvertForm({ ...convertForm, gender: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </FormField>

                <FormField label="Blood Group">
                  <select
                    value={convertForm.bloodGroup}
                    onChange={(e) => setConvertForm({ ...convertForm, bloodGroup: e.target.value })}
                    className="w-full text-xs border border-slate-300 rounded-lg p-2"
                  >
                    <option value="">Select Blood Group</option>
                    <option value="A+">A+</option>
                    <option value="A-">A-</option>
                    <option value="B+">B+</option>
                    <option value="B-">B-</option>
                    <option value="O+">O+</option>
                    <option value="O-">O-</option>
                    <option value="AB+">AB+</option>
                    <option value="AB-">AB-</option>
                  </select>
                </FormField>
              </FormGrid>
            </div>

            {/* Parent & Guardian Info */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                3. Parent & Guardian Contact
              </h4>
              <FormGrid columns={3}>
                <FormField label="Father Name">
                  <TextField
                    name="fatherName" value={convertForm.fatherName}
                    onChange={(e) => setConvertForm({ ...convertForm, fatherName: e.target.value })}
                  />
                </FormField>
                <FormField label="Mother Name">
                  <TextField
                    value={convertForm.motherName}
                    onChange={(e) => setConvertForm({ ...convertForm, motherName: e.target.value })}
                  />
                </FormField>
                <FormField label="Parent portal email (optional)">
                  <input type="email" name="parentEmail" value={convertForm.parentEmail || ''}
                    autoComplete="off" placeholder="Verified parent email"
                    className="w-full rounded-lg border border-slate-300 p-2 text-sm"
                    onChange={event => setConvertForm({ ...convertForm, parentEmail: event.target.value })} />
                </FormField>
                <FormField label="Guardian mobile">
                  <TextField
                    name="guardianPhone" value={convertForm.guardianPhone}
                    onChange={(e) => setConvertForm({ ...convertForm, guardianPhone: e.target.value })}
                    placeholder="10-digit mobile"
                  />
                </FormField>
              </FormGrid>
            </div>

            {/* Automated Actions Notice */}
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 space-y-1">
              <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                <FiCheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                <span>What happens when you confirm</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5 text-[11px] text-slate-600">
                <li>The student signs in with the application email. Save new passwords before closing the confirmation.</li>
                <li>To link a parent account, verify the name, email and mobile number. Leave the parent email blank to skip portal access.</li>
                <li>The school fee policy for this class and year creates the fee obligations.</li>
              </ul>
            </div>

            {/* Footer Buttons */}
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setShowConvertModal(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={submittingConvert}>
                {submittingConvert ? 'Enrolling Student...' : 'Confirm & Enroll Student'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL 2: SUCCESSFUL ENROLLMENT CREDENTIALS POPUP */}
      <Modal
        open={showResultModal && !!enrolledResult}
        onClose={closeEnrollment}
        title="Student Successfully Enrolled!"
        size="md"
        footer={
          <div className="flex items-center justify-between w-full">
            <Button variant="secondary" onClick={closeEnrollment}>
              Done
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                closeEnrollment();
                const sId = enrolledResult?.student?._id;
                if (sId) navigate(`${profileBase}/${sId}`);
              }}
              className="flex items-center gap-1.5"
            >
              <span>Open Student SIS Profile</span>
              <FiArrowRight className="w-4 h-4" />
            </Button>
          </div>
        }
      >
        {enrolledResult && (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                <FiAward className="w-5 h-5 text-emerald-700" />
              </div>
              <div>
                <h4 className="font-bold text-emerald-950 text-sm">Active Student Record Created</h4>
                <p className="text-xs text-emerald-800">
                  Admission #{enrolledResult.admission?.admissionNumber || enrolledResult.student?.admissionNumber} has been verified and registered.
                </p>
              </div>
            </div>

            <div className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-3">
              <h5 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <FiKey className="w-3.5 h-3.5 text-primary-600" /> Portal Login Credentials
              </h5>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Student Username</span>
                  <span className="font-mono font-bold text-slate-800 select-all">
                    {enrolledResult.studentCredentials?.username}
                  </span>
                </div>
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <span className="text-[11px] text-slate-500 block">Temporary Password</span>
                  <span className="font-mono font-bold text-primary-600 select-all">
                    {enrolledResult.studentCredentials?.temporaryPassword}
                  </span>
                </div>
              </div>

              {enrolledResult.parentCredentials && (
                <div className="bg-white p-2.5 rounded-lg border border-slate-200 text-xs">
                  <span className="text-[11px] text-slate-500 block">Parent Portal Login</span>
                  <span className="font-mono font-bold text-slate-800">
                    {enrolledResult.parentCredentials.username}
                  </span>
                  <p className="mt-1 break-all font-mono text-slate-800">
                    {enrolledResult.parentCredentials.temporaryPassword || 'Use the existing parent password.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL 3: APPLICATION DETAILS & NOTES MODAL */}
      <Modal
        open={showDetailsModal && !!selectedAdmission}
        onClose={closeDetailsModal}
        title="Admission Application Review"
        size="lg"
        footer={
          <div className="flex items-center justify-between w-full">
            <Button variant="secondary" onClick={closeDetailsModal}>Close</Button>
            {selectedAdmission && !(selectedAdmission.status === 'enrolled' || selectedAdmission.convertedToStudent) && (
              <Button
                variant="primary"
                onClick={() => {
                  closeDetailsModal();
                  handleOpenConvertModal(selectedAdmission);
                }}
                className="flex items-center gap-1.5"
              >
                <FiUserCheck className="w-4 h-4" />
                <span>Enroll as Active Student</span>
              </Button>
            )}
          </div>
        }
      >
        {selectedAdmission && (
          <div className="space-y-5">
            {/* Header info */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">{selectedAdmission.fullName}</h3>
                <p className="text-xs text-slate-500">
                  Application ID: <span className="font-mono font-semibold">{selectedAdmission._id}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={STATUS_VARIANT[selectedAdmission.status] || 'neutral'} className="capitalize">
                  {selectedAdmission.status}
                </Badge>
                <Badge variant={PRIORITY_VARIANT[selectedAdmission.priority] || 'neutral'} className="capitalize">
                  {selectedAdmission.priority} priority
                </Badge>
              </div>
            </div>

            {/* Personal & Academic Details */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2.5">
                Applicant & Family Details
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-500 block text-[11px]">Email Address</span>
                  <span className="font-semibold text-slate-800">{selectedAdmission.email || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Contact Number</span>
                  <span className="font-semibold text-slate-800">{selectedAdmission.phone || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Applied Course / Class</span>
                  <span className="font-semibold text-primary-700">{selectedAdmission.course || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Date of Birth</span>
                  <span className="font-semibold text-slate-800">
                    {selectedAdmission.dob ? new Date(selectedAdmission.dob).toLocaleDateString() : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Father's Name</span>
                  <span className="font-semibold text-slate-800">{selectedAdmission.fatherName || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Mother's Name</span>
                  <span className="font-semibold text-slate-800">{selectedAdmission.motherName || '—'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">City & State</span>
                  <span className="font-semibold text-slate-800">
                    {selectedAdmission.city}{selectedAdmission.state ? `, ${selectedAdmission.state}` : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Preferred Campus</span>
                  <span className="font-semibold text-slate-800">{selectedAdmission.center || 'Main Campus'}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">Submitted On</span>
                  <span className="font-semibold text-slate-800">
                    {new Date(selectedAdmission.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Applicant Message */}
            {selectedAdmission.message && (
              <div>
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">Statement / Message</h4>
                <p className="text-xs text-slate-700 bg-white p-3 rounded-xl border border-slate-200">
                  {selectedAdmission.message}
                </p>
              </div>
            )}

            {/* Counselor Follow-up Notes */}
            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Counselor Follow-up & Remarks
              </h4>
              <div className="flex gap-2">
                <TextArea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Record call summary, document status, or parent discussion..."
                  rows={2}
                  className="text-xs flex-1"
                />
                <Button className="shrink-0 self-end" onClick={() => handleAddNote(selectedAdmission._id)}>
                  Add Note
                </Button>
              </div>

              <div className="space-y-2 mt-3 max-h-48 overflow-y-auto pr-1">
                {selectedAdmission.notes && selectedAdmission.notes.length > 0 ? (
                  selectedAdmission.notes.map((note, index) => (
                    <div key={index} className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-xs">
                      <p className="text-slate-800">{note.note}</p>
                      <p className="text-[10px] text-slate-400 mt-1">
                        {new Date(note.date).toLocaleString()}{note.addedBy && ` • ${note.addedBy.name}`}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400 text-xs italic">No follow-up notes logged yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  );
};

export default ManageAdmissions;
