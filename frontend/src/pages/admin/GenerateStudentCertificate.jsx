import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import {
  FiAward, FiArrowLeft, FiCalendar, FiCheckSquare, FiSquare,
  FiUsers, FiUserCheck, FiFilter, FiCheckCircle, FiFileText
} from 'react-icons/fi';
import { getAllStudents, getStudentEnrolledCourses } from '../../api/studentApi';
import { getAllFranchises } from '../../api/campusApi';
import {
  getStudentCertificateTemplates,
  generateStudentCertificate,
  batchGenerateStudentCertificates
} from '../../api/studentCertificateApi';
import CustomFieldsForm from '../../components/template-editor/CustomFieldsForm';
import { getCustomTextFields } from '../../components/template-editor/templateFieldUtils';
import { useAuth } from '../../context/AuthContext';
import {
  Button, FormPageLayout, FormSection, FormGrid, SelectField,
  Card, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  SearchInput, Badge
} from '../../components/ui';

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
  const [studentCourses, setStudentCourses] = useState({});
  const [filteredTemplates, setFilteredTemplates] = useState([]);

  // Filters & Selection
  const [searchTerm, setSearchTerm] = useState('');
  const [franchiseFilter, setFranchiseFilter] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState('');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);

  // Certificate Parameters
  const [certificateGrade, setCertificateGrade] = useState('A+ / Distinction');
  const [certificateType, setCertificateType] = useState('Academic Excellence');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));

  // Single mode form data
  const [singleData, setSingleData] = useState({
    studentId: '',
    courseId: '',
    templateId: 'default',
  });
  const [customFieldValues, setCustomFieldValues] = useState({});

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    try {
      setLoading(true);
      const isTenantRole = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role);

      const requests = [
        getAllStudents({ limit: 200 }),
        getStudentCertificateTemplates()
      ];

      if (!isTenantRole) {
        requests.push(getAllFranchises());
      }

      const results = await Promise.all(requests);
      setStudents(results[0].data || []);
      setTemplates(results[1].data || []);
      if (!isTenantRole) {
        setFranchises(results[2].data || []);
      }
    } catch (error) {
      toast.error('Failed to load students and templates');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentCourses = async (studentId) => {
    if (!studentId) return;
    try {
      const enrolledRes = await getStudentEnrolledCourses(studentId);
      setStudentCourses(prev => ({
        ...prev,
        [studentId]: enrolledRes.data || []
      }));
    } catch (error) {
      console.warn('Error fetching student courses:', error);
    }
  };

  useEffect(() => {
    if (singleData.studentId) {
      fetchStudentCourses(singleData.studentId);
    }
  }, [singleData.studentId]);

  // Extract unique courses from students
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

  // Filtered student roster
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

      if (user.role === 'super_admin' && franchiseFilter) {
        const studentFid = s.franchise?._id || s.franchise;
        if (studentFid !== franchiseFilter) return false;
      }

      if (selectedCourseFilter) {
        const hasCourse = s.enrolledCourses?.some(e => (e.course?._id || e.course) === selectedCourseFilter) ||
          (s.course?._id || s.course) === selectedCourseFilter;
        if (!hasCourse) return false;
      }

      return matchesSearch;
    });
  }, [students, searchTerm, franchiseFilter, selectedCourseFilter, user.role]);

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
        grade: certificateGrade,
        issueDate,
        templateId: 'default'
      };

      const res = await batchGenerateStudentCertificates(
        selectedStudentIds,
        selectedCourseFilter || availableCourses[0]?._id,
        payload
      );

      toast.success(`Generated certificates for ${selectedStudentIds.length} students successfully!`);
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/certificates'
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
      await generateStudentCertificate(singleData.studentId, {
        courseId: singleData.courseId || availableCourses[0]?._id,
        templateId: singleData.templateId || 'default',
        issueDate,
        customFieldValues
      });

      toast.success('Certificate generated successfully!');
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/certificates'
        : '/admin/student-certificates';
      navigate(redirectPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate certificate');
    } finally {
      setGenerating(false);
    }
  };

  const backTo = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
    ? '/school/certificates'
    : '/admin/student-certificates';

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Issue Student Certificates"
          subtitle="Generate high-definition academic and completion certificates using your school's default template."
          icon={FiAward}
          actions={(
            <Button variant="secondary" icon={FiArrowLeft} onClick={() => navigate(backTo)}>
              Back to Management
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
            Bulk Class Generation (Recommended)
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
          /* ── 1. BULK GENERATION INTERFACE ── */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Student Roster Table (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              <Card padded={false}>
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-t-xl">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <SearchInput
                      className="w-full"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search student by name, roll no, or ID..."
                    />
                  </div>

                  {availableCourses.length > 0 && (
                    <div className="min-w-[180px]">
                      <select
                        value={selectedCourseFilter}
                        onChange={(e) => setSelectedCourseFilter(e.target.value)}
                        className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white text-slate-700"
                      >
                        <option value="">All Academic Programs</option>
                        {availableCourses.map(c => (
                          <option key={c._id} value={c._id}>{c.title}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {user.role === 'super_admin' && franchises.length > 0 && (
                    <div className="min-w-[160px]">
                      <select
                        value={franchiseFilter}
                        onChange={(e) => setFranchiseFilter(e.target.value)}
                        className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2 bg-white text-slate-700"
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
                        <TableHeader>Class / Course</TableHeader>
                        <TableHeader>Status</TableHeader>
                      </tr>
                    </TableHead>
                    <TableBody>
                      {filteredStudents.length === 0 ? (
                        <TableEmpty
                          colSpan={5}
                          title="No students found"
                          description="Try adjusting your search query or filters above."
                        />
                      ) : (
                        filteredStudents.map((s) => {
                          const isSelected = selectedStudentIds.includes(s._id);
                          const name = `${s.personalInfo?.firstName || ''} ${s.personalInfo?.lastName || ''}`.trim() || 'Student';
                          const courseTitle = s.schoolClass?.name || s.course?.title || s.enrolledCourses?.[0]?.course?.title || 'General';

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
                              <TableCell className="text-xs text-slate-600">
                                {courseTitle}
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
                    Certificate Type / Purpose
                  </label>
                  <select
                    value={certificateType}
                    onChange={(e) => setCertificateType(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  >
                    <option value="Academic Excellence">Academic Excellence</option>
                    <option value="Course Completion">Course / Grade Completion</option>
                    <option value="Merit Honor">Merit Honor Certificate</option>
                    <option value="Character & Conduct">Character & Conduct Certificate</option>
                    <option value="Sports & Extracurricular">Sports & Cultural Award</option>
                  </select>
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
                    Date of Issue
                  </label>
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full text-xs font-medium border border-slate-300 rounded-lg p-2.5 bg-white text-slate-800"
                  />
                </div>

                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-[11px] text-amber-800">
                  <b>Auto-Design Engine:</b> Certificates will automatically render using your school's customized background frame, crest, and principal signature saved in the Design tab.
                </div>

                <Button
                  onClick={handleBulkGenerate}
                  loading={generating}
                  disabled={generating || selectedStudentIds.length === 0}
                  className="w-full justify-center py-3 text-xs font-bold uppercase tracking-wide"
                >
                  {generating
                    ? 'Generating Batch...'
                    : `Bulk Generate Certificates (${selectedStudentIds.length})`}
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
              <FormSection title="Certificate Details" icon={FiAward}>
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
                        {s.personalInfo?.firstName} {s.personalInfo?.lastName} ({s.studentId})
                      </option>
                    ))}
                  </SelectField>

                  <SelectField
                    label="Academic Program / Course"
                    name="courseId"
                    value={singleData.courseId}
                    onChange={(e) => setSingleData(prev => ({ ...prev, courseId: e.target.value }))}
                  >
                    <option value="">Select Course</option>
                    {(studentCourses[singleData.studentId] || availableCourses).map(e => {
                      const c = e.course || e;
                      return (
                        <option key={c._id} value={c._id}>{c.title}</option>
                      );
                    })}
                  </SelectField>
                </FormGrid>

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
