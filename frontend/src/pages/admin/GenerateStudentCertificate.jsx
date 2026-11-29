import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { FiUsers, FiAward, FiArrowLeft, FiFilter, FiCheckSquare, FiCalendar, FiBook } from 'react-icons/fi';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import {
  getStudentCertificateTemplates,
  generateStudentCertificate,
  batchGenerateStudentCertificates
} from '../../api/studentCertificateApi';
import { getAllStudents } from '../../api/studentApi';
import { getAllFranchises } from '../../api/campusApi';
import academicApi from '../../api/academicApi';
import { useAuth } from '../../context/AuthContext';
import {
  Button, FormPageLayout, FormSection, FormGrid, SelectField,
  Card, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  SearchInput, Badge
} from '../../components/ui';

const CERTIFICATE_TYPES = [
  { id: 'Academic Excellence', label: 'Academic Excellence Award' },
  { id: 'Course / Grade Completion', label: 'Annual Grade / Class Completion' },
  { id: 'Merit Honor', label: 'Merit Honor Certificate' },
  { id: 'Character & Conduct', label: 'Character & Conduct Certificate' },
  { id: 'Sports & Cultural', label: 'Sports & Cultural Achievement' },
  { id: 'Transfer Certificate', label: 'Transfer / School Leaving Certificate' },
];

const GenerateStudentCertificate = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Mode: 'bulk' | 'single'
  const [activeMode, setActiveMode] = useState('bulk');
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  // Data states
  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [franchises, setFranchises] = useState([]);
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);

  // Filters & Selection
  const [searchTerm, setSearchTerm] = useState('');
  const [franchiseFilter, setFranchiseFilter] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('');
  const [selectedSectionFilter, setSelectedSectionFilter] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Certificate Parameters
  const [certificateGrade, setCertificateGrade] = useState('A+ / Distinction');
  const [certificateType, setCertificateType] = useState('Academic Excellence');
  const [certificateTitle, setCertificateTitle] = useState('Academic Excellence Award');
  const [certificateRemarks, setCertificateRemarks] = useState('Awarded for outstanding scholastic performance');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));

  // Single mode form data
  const [singleData, setSingleData] = useState({
    studentId: '',
    courseId: '',
    templateId: 'default',
    title: 'Academic Excellence Award',
    certificateType: 'Academic Excellence',
    grade: 'A+ / Distinction',
    remarks: ''
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const isTenantRole = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role);

      const [stuRes, tplRes, classRes, secRes, franRes] = await Promise.all([
        getAllStudents({ limit: 300 }),
        getStudentCertificateTemplates().catch(() => ({ data: [] })),
        academicApi.getClasses().catch(() => ({ data: { data: [] } })),
        academicApi.getSections().catch(() => ({ data: { data: [] } })),
        !isTenantRole ? getAllFranchises().catch(() => ({ data: [] })) : Promise.resolve({ data: [] })
      ]);

      setStudents(stuRes.data || []);
      setTemplates(tplRes.data || []);
      setClasses(classRes.data?.data || classRes.data || []);
      setSections(secRes.data?.data || secRes.data || []);
      if (!isTenantRole) {
        setFranchises(franRes.data || []);
      }
    } catch (error) {
      toast.error('Failed to load students and school academic masters');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  // Available courses if present in system
  const availableCourses = useMemo(() => {
    const map = new Map();
    students.forEach(s => {
      if (s.enrolledCourses) {
        s.enrolledCourses.forEach(e => {
          if (e.course && e.course._id) {
            map.set(e.course._id, e.course);
          }
        });
      }
      if (s.course && s.course._id) {
        map.set(s.course._id, s.course);
      }
    });
    return Array.from(map.values());
  }, [students]);

  // Filtered student roster based on Class, Section, Search
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const searchLower = searchTerm.toLowerCase();
      const firstName = s.personalInfo?.firstName?.toLowerCase() || '';
      const lastName = s.personalInfo?.lastName?.toLowerCase() || '';
      const stuId = s.studentId?.toLowerCase() || '';
      const rollNo = s.rollNumber?.toLowerCase() || '';

      const matchesSearch = firstName.includes(searchLower) ||
        lastName.includes(searchLower) ||
        stuId.includes(searchLower) ||
        rollNo.includes(searchLower);

      if (!matchesSearch) return false;

      if (user.role === 'super_admin' && franchiseFilter) {
        const studentFid = s.franchise?._id || s.franchise;
        if (studentFid !== franchiseFilter) return false;
      }

      // Filter by Class
      if (selectedClassFilter) {
        const studentClassId = s.schoolClass?._id || s.schoolClass;
        if (studentClassId !== selectedClassFilter) return false;
      }

      // Filter by Section
      if (selectedSectionFilter) {
        const studentSecId = s.section?._id || s.section;
        if (studentSecId !== selectedSectionFilter) return false;
      }

      // Filter by Course if specified
      if (selectedCourseFilter) {
        const hasCourse = s.enrolledCourses?.some(e => (e.course?._id || e.course) === selectedCourseFilter) ||
          (s.course?._id || s.course) === selectedCourseFilter;
        if (!hasCourse) return false;
      }

      return true;
    });
  }, [students, searchTerm, franchiseFilter, selectedClassFilter, selectedSectionFilter, selectedCourseFilter, user.role]);

  // Selection handlers
  const handleToggleStudent = (id) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const allFilteredIds = filteredStudents.map(s => s._id);
    if (selectedStudentIds.length === allFilteredIds.length && allFilteredIds.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(allFilteredIds);
    }
  };

  // Bulk Generation Execution
  const handleBulkGenerate = async () => {
    if (selectedStudentIds.length === 0) {
      toast.error('Please select at least one student');
      return;
    }

    setGenerating(true);
    try {
      const payload = {
        schoolClassId: selectedClassFilter || undefined,
        sectionId: selectedSectionFilter || undefined,
        title: certificateTitle,
        certificateType,
        remarks: certificateRemarks,
        grade: certificateGrade,
        issueDate,
        templateId: 'default'
      };

      await batchGenerateStudentCertificates(
        selectedStudentIds,
        selectedCourseFilter || undefined,
        payload
      );

      toast.success(`Generated official certificates for ${selectedStudentIds.length} students successfully!`);
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/student-certificates'
        : '/admin/student-certificates';
      navigate(redirectPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk certificate generation failed');
    } finally {
      setGenerating(false);
    }
  };

  // Single Student Generation Execution
  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!singleData.studentId) {
      toast.error('Please select a student');
      return;
    }

    setGenerating(true);
    try {
      const selStu = students.find(s => s._id === singleData.studentId);
      await generateStudentCertificate(singleData.studentId, {
        courseId: singleData.courseId || undefined,
        schoolClassId: selStu?.schoolClass?._id || selStu?.schoolClass || undefined,
        sectionId: selStu?.section?._id || selStu?.section || undefined,
        title: singleData.title || certificateTitle,
        certificateType: singleData.certificateType,
        grade: singleData.grade,
        remarks: singleData.remarks,
        templateId: singleData.templateId || 'default',
        issueDate
      });

      toast.success('Certificate generated successfully!');
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/student-certificates'
        : '/admin/student-certificates';
      navigate(redirectPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate certificate');
    } finally {
      setGenerating(false);
    }
  };

  const backTo = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
    ? '/school/student-certificates'
    : '/admin/student-certificates';

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Issue Student Certificates & Honors"
          subtitle="Generate high-definition K-12 academic awards, sports, character, and completion certificates."
          icon={FiAward}
          actions={(
            <Button variant="secondary" icon={FiArrowLeft} onClick={() => navigate(backTo)}>
              Back to Certificates
            </Button>
          )}
        />

        {/* Mode Selector Tabs */}
        <div className="bg-white border border-slate-200 rounded-xl p-1.5 flex gap-2 max-w-md shadow-xs">
          <button
            type="button"
            onClick={() => setActiveMode('bulk')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              activeMode === 'bulk'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FiUsers />
            Bulk Class Generation
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('single')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              activeMode === 'single'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FiAward />
            Single Student Manual
          </button>
        </div>

        {activeMode === 'bulk' ? (
          /* ── 1. BULK CLASS GENERATION INTERFACE ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Student Roster Table (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              <Card padded={false}>
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-t-xl">
                  <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                    <SearchInput
                      className="w-full"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search by name, roll no, or ID..."
                    />
                  </div>

                  {/* Class Filter */}
                  <div className="min-w-[140px]">
                    <select
                      value={selectedClassFilter}
                      onChange={(e) => {
                        setSelectedClassFilter(e.target.value);
                        setSelectedSectionFilter('');
                      }}
                      className="w-full text-xs font-semibold border border-slate-300 rounded-lg p-2 bg-white text-slate-700"
                    >
                      <option value="">All Classes</option>
                      {classes.map(c => (
                        <option key={c._id} value={c._id}>{c.className}</option>
                      ))}
                    </select>
                  </div>

                  {/* Section Filter */}
                  {selectedClassFilter && (
                    <div className="min-w-[130px]">
                      <select
                        value={selectedSectionFilter}
                        onChange={(e) => setSelectedSectionFilter(e.target.value)}
                        className="w-full text-xs font-semibold border border-slate-300 rounded-lg p-2 bg-white text-slate-700"
                      >
                        <option value="">All Sections</option>
                        {sections
                          .filter(s => (s.schoolClass?._id || s.schoolClass) === selectedClassFilter)
                          .map(s => (
                            <option key={s._id} value={s._id}>{s.sectionName}</option>
                          ))}
                      </select>
                    </div>
                  )}

                  {user.role === 'super_admin' && franchises.length > 0 && (
                    <div className="min-w-[140px]">
                      <select
                        value={franchiseFilter}
                        onChange={(e) => setFranchiseFilter(e.target.value)}
                        className="w-full text-xs font-semibold border border-slate-300 rounded-lg p-2 bg-white text-slate-700"
                      >
                        <option value="">All Campuses</option>
                        {franchises.map(f => (
                          <option key={f._id} value={f._id}>{f.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <TableWrapper>
                  <Table>
                    <TableHead>
                      <tr>
                        <TableHeader className="w-12">
                          <input
                            type="checkbox"
                            checked={filteredStudents.length > 0 && selectedStudentIds.length === filteredStudents.length}
                            onChange={handleSelectAll}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        </TableHeader>
                        <TableHeader>Student Name</TableHeader>
                        <TableHeader>Roll / ID</TableHeader>
                        <TableHeader>Class & Section</TableHeader>
                        <TableHeader>Parent Contact</TableHeader>
                        <TableHeader>Status</TableHeader>
                      </tr>
                    </TableHead>
                    <TableBody>
                      {filteredStudents.length === 0 ? (
                        <TableEmpty
                          colSpan={6}
                          title="No students found"
                          description="Try selecting a different class or clearing your search filter."
                        />
                      ) : (
                        filteredStudents.map((s) => {
                          const isSelected = selectedStudentIds.includes(s._id);
                          const name = `${s.personalInfo?.firstName || ''} ${s.personalInfo?.lastName || ''}`.trim() || 'Student';
                          const className = s.schoolClass?.className || s.academicInfo?.className || 'Class N/A';
                          const secName = s.section?.sectionName ? ` - ${s.section.sectionName}` : '';

                          return (
                            <TableRow
                              key={s._id}
                              className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50/70' : 'hover:bg-slate-50'}`}
                              onClick={() => handleToggleStudent(s._id)}
                            >
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => handleToggleStudent(s._id)}
                                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                />
                              </TableCell>
                              <TableCell className="font-semibold text-slate-800">
                                {name}
                              </TableCell>
                              <TableCell className="text-xs text-slate-600">
                                #{s.rollNumber || '—'} • {s.studentId}
                              </TableCell>
                              <TableCell className="text-xs font-medium text-slate-700">
                                {className}{secName}
                              </TableCell>
                              <TableCell className="text-xs text-slate-500">
                                {s.parents?.father?.mobile || s.contactInfo?.mobile || '—'}
                              </TableCell>
                              <TableCell>
                                <Badge variant="success">Active</Badge>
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

            {/* Bulk Action Controls (4 Cols) */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                    <FiAward className="text-blue-600" />
                    Certificate Parameters
                  </h4>
                  <Badge variant={selectedStudentIds.length > 0 ? 'primary' : 'neutral'}>
                    Selected: {selectedStudentIds.length}
                  </Badge>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Certificate Type / Category
                  </label>
                  <select
                    value={certificateType}
                    onChange={(e) => {
                      setCertificateType(e.target.value);
                      const matching = CERTIFICATE_TYPES.find(t => t.id === e.target.value);
                      if (matching) setCertificateTitle(matching.label);
                    }}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  >
                    {CERTIFICATE_TYPES.map(t => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Certificate Official Title / Heading
                  </label>
                  <input
                    type="text"
                    value={certificateTitle}
                    onChange={(e) => setCertificateTitle(e.target.value)}
                    placeholder="e.g. Academic Excellence Award"
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Grading / Division
                  </label>
                  <select
                    value={certificateGrade}
                    onChange={(e) => setCertificateGrade(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  >
                    <option value="A+ / Distinction">A+ / Distinction (Meritorious)</option>
                    <option value="A / First Division">A / First Division</option>
                    <option value="B / Second Division">B / Second Division</option>
                    <option value="Passed with Honor">Passed with Honor</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Remarks / Citation Text
                  </label>
                  <input
                    type="text"
                    value={certificateRemarks}
                    onChange={(e) => setCertificateRemarks(e.target.value)}
                    placeholder="e.g. For exemplary dedication to academics"
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date of Issue
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-[11px] text-blue-800">
                  <b>Official Template Design:</b> Certificates render using your school's official template, crest, seal, and authorized signatory signatures.
                </div>

                <Button
                  onClick={handleBulkGenerate}
                  loading={generating}
                  disabled={generating || selectedStudentIds.length === 0}
                  className="w-full justify-center py-3 text-xs font-bold uppercase tracking-wide"
                >
                  {generating
                    ? 'Generating Batch...'
                    : `Generate Official Certificates (${selectedStudentIds.length})`}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          /* ── 2. SINGLE STUDENT MANUAL FORM ── */
          <form onSubmit={handleSingleSubmit}>
            <FormPageLayout
              footer={(
                <Button type="submit" loading={generating} disabled={generating}>
                  {generating ? 'Generating...' : 'Generate Single Certificate'}
                </Button>
              )}
            >
              <FormSection title="Student & Award Details" icon={FiAward}>
                <FormGrid cols={2}>
                  <SelectField
                    label="Select Student *"
                    name="studentId"
                    value={singleData.studentId}
                    onChange={(e) => setSingleData(prev => ({ ...prev, studentId: e.target.value }))}
                    required
                  >
                    <option value="">Select a Student</option>
                    {students.map(s => (
                      <option key={s._id} value={s._id}>
                        {s.personalInfo?.firstName} {s.personalInfo?.lastName} — #{s.rollNumber || 'No Roll'} ({s.schoolClass?.className || 'Class N/A'})
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    label="Certificate Type"
                    name="certificateType"
                    value={singleData.certificateType}
                    onChange={(e) => setSingleData(prev => ({ ...prev, certificateType: e.target.value, title: e.target.value }))}
                  >
                    {CERTIFICATE_TYPES.map(t => (
                      <option key={t.id} value={t.id}>{t.label}</option>
                    ))}
                  </SelectField>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Certificate Official Title
                    </label>
                    <input
                      type="text"
                      value={singleData.title}
                      onChange={(e) => setSingleData(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Grade / Division
                    </label>
                    <select
                      value={singleData.grade}
                      onChange={(e) => setSingleData(prev => ({ ...prev, grade: e.target.value }))}
                      className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                    >
                      <option value="A+ / Distinction">A+ / Distinction (Meritorious)</option>
                      <option value="A / First Division">A / First Division</option>
                      <option value="B / Second Division">B / Second Division</option>
                      <option value="Passed with Honor">Passed with Honor</option>
                    </select>
                  </div>
                </FormGrid>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Citation / Remarks
                  </label>
                  <input
                    type="text"
                    value={singleData.remarks}
                    onChange={(e) => setSingleData(prev => ({ ...prev, remarks: e.target.value }))}
                    placeholder="e.g. Awarded for academic dedication in session 2026-2027"
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>

                <div className="mt-4">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Date of Issue
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>
              </FormSection>
            </FormPageLayout>
          </form>
        )}
      </div>
    </Layout>
  );
};

export default GenerateStudentCertificate;
