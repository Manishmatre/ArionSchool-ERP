import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import {
  FiArrowLeft, FiCheckSquare, FiSquare, FiFileText, FiClipboard, FiList,
  FiPlus, FiTrash2, FiEdit3, FiCalendar, FiUsers, FiUserCheck, FiCheckCircle
} from 'react-icons/fi';
import { getAllStudents, getStudentEnrolledCourses } from '../../api/studentApi';
import { getAllFranchises } from '../../api/campusApi';
import academicApi from '../../api/academicApi';
import academicExamApi from '../../api/academicExamApi';
import {
  getMarksheetTemplates,
  generateMarksheet,
  batchGenerateMarksheets,
  renderMarksheetPreview,
  getStudentExamResultsByCourse
} from '../../api/marksheetApi';
import { getTemplateAssets } from '../../api/templateAssetApi';
import CustomFieldsForm from '../../components/template-editor/CustomFieldsForm';
import { getCustomTextFields } from '../../components/template-editor/templateFieldUtils';
import MarksheetLivePreview from '../../components/template-editor/MarksheetLivePreview';
import { filterTemplatesForStudentCourse } from '../../utils/templateMatching';
import { useAuth } from '../../context/AuthContext';
import {
  Button,
  PageLoading,
  PageHeader,
  FormPageLayout,
  FormSection,
  FormGrid,
  SelectField,
  Card,
  Badge,
  TableWrapper,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableHeader,
  TableCell,
  TableEmpty,
  SearchInput,
  TextField,
} from '../../components/ui';

const emptyMarkRow = () => ({ subject: '', totalMarks: 100, minMarks: 40, obtainedMarks: 0 });

const GenerateMarksheet = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Mode: 'bulk' | 'single'
  const [activeMode, setActiveMode] = useState('bulk');
  const [loading, setLoading] = useState(false);
  const [bulkGenerating, setBulkGenerating] = useState(false);

  // Core Data
  const [students, setStudents] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [franchises, setFranchises] = useState([]);
  const [studentCourses, setStudentCourses] = useState({});
  const [filteredTemplates, setFilteredTemplates] = useState([]);
  const [franchiseFilter, setFranchiseFilter] = useState('');

  // Academic K-12 Masters
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [exams, setExams] = useState([]);

  // Bulk Generation Parameters
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [bulkExamId, setBulkExamId] = useState('');
  const [bulkClassId, setBulkClassId] = useState('');
  const [bulkSectionId, setBulkSectionId] = useState('');
  const [bulkCourseId, setBulkCourseId] = useState('');
  const [bulkSession, setBulkSession] = useState('2026 - 2027');
  const [bulkIssueDate, setBulkIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [bulkSearchTerm, setBulkSearchTerm] = useState('');

  // Single Generation Parameters
  const [generationMode, setGenerationMode] = useState('manual');
  const [studentExams, setStudentExams] = useState([]);
  const [selectedExams, setSelectedExams] = useState([]);
  const [customFieldValues, setCustomFieldValues] = useState({});
  const [previewAssets, setPreviewAssets] = useState({});
  const [renderedPreviewUrl, setRenderedPreviewUrl] = useState('');
  const [isRenderingPreview, setIsRenderingPreview] = useState(false);
  const [previewRenderError, setPreviewRenderError] = useState('');
  const previewUrlRef = useRef('');

  const [formData, setFormData] = useState({
    studentId: '',
    courseId: '',
    templateId: 'default',
    issueDate: new Date().toISOString().slice(0, 10),
    marks: [emptyMarkRow()]
  });

  const selectedTemplate = useMemo(
    () => filteredTemplates.find((t) => t._id === formData.templateId) || null,
    [filteredTemplates, formData.templateId]
  );
  const selectedStudent = useMemo(() => students.find((student) => student._id === formData.studentId), [students, formData.studentId]);
  const selectedEnrollment = useMemo(
    () => studentCourses[formData.studentId]?.find((enrollment) => enrollment.course?._id === formData.courseId),
    [studentCourses, formData.studentId, formData.courseId]
  );
  const selectedCourse = selectedEnrollment?.course || (formData.courseId === 'school_class' || (!formData.courseId && selectedStudent?.schoolClass) ? {
    title: selectedStudent?.schoolClass?.className ? `${selectedStudent.schoolClass.className}${selectedStudent.section?.sectionName ? ` - ${selectedStudent.section.sectionName}` : ''}` : 'School Academic Curriculum',
    duration: '1 Academic Year'
  } : null);
  const selectedSession = selectedEnrollment?.session || selectedEnrollment?.academicYear || selectedEnrollment?.batch?.batchName || selectedEnrollment?.batch?.name || selectedCourse?.session || selectedStudent?.session || selectedStudent?.academicInfo?.session || (() => {
    const d = selectedStudent?.admissionDate || selectedStudent?.createdAt || new Date();
    const yr = new Date(d).getFullYear();
    return `${yr} - ${yr + 1}`;
  })();

  const customFields = useMemo(
    () => getCustomTextFields(selectedTemplate?.fields || []),
    [selectedTemplate]
  );

  useEffect(() => {
    fetchInitialData();
    getTemplateAssets()
      .then((response) => setPreviewAssets(Object.fromEntries((response.data?.data?.assets || []).filter((asset) => asset.url).map((asset) => [asset.key, asset.url]))))
      .catch(() => { });
  }, []);

  useEffect(() => {
    if (formData.studentId) {
      fetchStudentCourses(formData.studentId);
    } else {
      setStudentCourses({});
      setFilteredTemplates([]);
      setStudentExams([]);
      setSelectedExams([]);
      setCustomFieldValues({});
    }
  }, [formData.studentId]);

  useEffect(() => {
    if (formData.courseId === 'school_class') {
      setFilteredTemplates(templates);
      if (!formData.templateId) {
        setFormData((prev) => ({ ...prev, templateId: 'default' }));
      }
      return;
    }
    if (formData.courseId) {
      const enrollment = studentCourses[formData.studentId]?.find((e) => e.course?._id === formData.courseId);
      const student = students.find((s) => s._id === formData.studentId);

      if (!enrollment?.course || !student) return;

      const matchingTemplates = filterTemplatesForStudentCourse({
        templates,
        course: enrollment.course,
        student,
        userRole: user?.role,
      });
      setFilteredTemplates(matchingTemplates);
      if (!formData.templateId || (formData.templateId !== 'default' && !matchingTemplates.some((t) => t._id === formData.templateId))) {
        setFormData((prev) => ({ ...prev, templateId: 'default' }));
      }
    } else {
      setFilteredTemplates([]);
      setStudentExams([]);
      setSelectedExams([]);
    }
  }, [formData.courseId, formData.studentId, studentCourses, templates, students, user?.role]);

  useEffect(() => {
    if (!formData.studentId || !formData.courseId) {
      setStudentExams([]);
      setSelectedExams([]);
      return undefined;
    }

    let active = true;
    getStudentExamResultsByCourse(formData.studentId, formData.courseId)
      .then((response) => {
        if (active) setStudentExams(response.data.data || []);
      })
      .catch(() => {
        if (active) setStudentExams([]);
      });

    return () => { active = false; };
  }, [formData.studentId, formData.courseId]);

  useEffect(() => {
    setCustomFieldValues({});
  }, [formData.templateId]);

  useEffect(() => {
    if (activeMode !== 'single') return;
    setIsRenderingPreview(true);
    setPreviewRenderError('');
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const response = await renderMarksheetPreview({
          studentId: formData.studentId || undefined,
          courseId: formData.courseId,
          templateId: formData.templateId,
          previewStudent: selectedStudent ? {
            studentId: selectedStudent.studentId,
            enrollmentNumber: selectedStudent.enrollmentNumber,
            franchise: selectedStudent.franchise ? {
              name: selectedStudent.franchise.name,
              code: selectedStudent.franchise.code,
              address: selectedStudent.franchise.address,
              isMainBranch: selectedStudent.franchise.isMainBranch,
              owner: { ownerSignature: selectedStudent.franchise.owner?.ownerSignature }
            } : undefined,
            personalInfo: {
              firstName: selectedStudent.personalInfo?.firstName,
              lastName: selectedStudent.personalInfo?.lastName,
              fatherName: selectedStudent.personalInfo?.fatherName,
              motherName: selectedStudent.personalInfo?.motherName,
              dateOfBirth: selectedStudent.personalInfo?.dateOfBirth,
              gender: selectedStudent.personalInfo?.gender,
              photo: selectedStudent.personalInfo?.photo
            },
            user: { profilePicture: selectedStudent.user?.profilePicture }
          } : undefined,
          previewCourse: selectedCourse ? {
            title: selectedCourse.title,
            duration: selectedCourse.duration || (selectedCourse.durationValue ? `${selectedCourse.durationValue} ${selectedCourse.durationType ? (selectedCourse.durationType.charAt(0).toUpperCase() + selectedCourse.durationType.slice(1)) : 'Months'}` : (selectedCourse.totalHours ? `${selectedCourse.totalHours} Hours` : '6 Months'))
          } : undefined,
          session: selectedSession,
          issueDate: formData.issueDate,
          marks: formData.marks.filter((mark) => mark.subject?.trim()),
          customFieldValues
        });
        if (cancelled) return;
        const nextUrl = URL.createObjectURL(response.data);
        const previousUrl = previewUrlRef.current;
        previewUrlRef.current = nextUrl;
        setRenderedPreviewUrl(nextUrl);
        setIsRenderingPreview(false);
        if (previousUrl) URL.revokeObjectURL(previousUrl);
      } catch {
        if (!cancelled) {
          setIsRenderingPreview(false);
          setPreviewRenderError('Could not refresh the print preview. Check your connection and try again.');
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeMode, formData.studentId, formData.courseId, formData.templateId, formData.issueDate, formData.marks, customFieldValues, selectedStudent, selectedCourse, selectedSession]);

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const promises = [
        getAllStudents({ limit: 300 }),
        getMarksheetTemplates(),
        academicApi.getClasses().catch(() => ({ data: { data: [] } })),
        academicApi.getSections().catch(() => ({ data: { data: [] } })),
        academicExamApi.getExams().catch(() => ({ data: { data: [] } }))
      ];
      if (user.role === 'super_admin') {
        promises.push(getAllFranchises());
      }
      const [studentsRes, templatesRes, classesRes, sectionsRes, examsRes, franchisesRes] = await Promise.all(promises);
      setStudents(studentsRes.data || []);
      setTemplates(templatesRes.data?.data || templatesRes.data || []);
      setClasses(classesRes.data?.data || classesRes.data || []);
      setSections(sectionsRes.data?.data || sectionsRes.data || []);
      const loadedExams = examsRes.data?.data || examsRes.data || [];
      setExams(loadedExams);
      if (loadedExams.length > 0) {
        setBulkExamId(loadedExams[0]._id);
      }
      if (franchisesRes) {
        setFranchises(franchisesRes.data || []);
      }
    } catch {
      toast.error('Failed to fetch school data and classes');
    } finally {
      setLoading(false);
    }
  };

  const fetchStudentCourses = async (studentId) => {
    const student = students.find((item) => item._id === studentId);
    const cachedEnrollments = (student?.enrolledCourses || [])
      .filter((enrollment) => enrollment?.course && enrollment.isActive !== false)
      .map((enrollment) => ({
        enrollmentId: enrollment._id,
        enrolledAt: enrollment.enrolledAt,
        session: enrollment.session,
        academicYear: enrollment.academicYear,
        batch: enrollment.batch,
        course: enrollment.course
      }));
    if (cachedEnrollments.length > 0) {
      setStudentCourses((prev) => ({ ...prev, [studentId]: cachedEnrollments }));
      return;
    }
    try {
      const res = await getStudentEnrolledCourses(studentId);
      setStudentCourses((prev) => ({ ...prev, [studentId]: res.data || [] }));
    } catch {
      toast.error('Failed to fetch student courses');
    }
  };

  // Available unique courses across all students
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

  // Bulk filtered students based on Class, Section, and Search
  const bulkFilteredStudents = useMemo(() => {
    return students.filter(s => {
      const searchLower = bulkSearchTerm.toLowerCase();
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
      if (bulkClassId) {
        const studentClassId = s.schoolClass?._id || s.schoolClass;
        if (studentClassId !== bulkClassId) return false;
      }

      // Filter by Section
      if (bulkSectionId) {
        const studentSecId = s.section?._id || s.section;
        if (studentSecId !== bulkSectionId) return false;
      }

      if (bulkCourseId) {
        const hasCourse = s.enrolledCourses?.some(e => (e.course?._id || e.course) === bulkCourseId) ||
          (s.course?._id || s.course) === bulkCourseId;
        if (!hasCourse) return false;
      }

      return true;
    });
  }, [students, bulkSearchTerm, franchiseFilter, bulkClassId, bulkSectionId, bulkCourseId, user.role]);

  // Bulk selection handlers
  const handleToggleStudent = (id) => {
    setSelectedStudentIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    const allIds = bulkFilteredStudents.map(s => s._id);
    if (selectedStudentIds.length === allIds.length && allIds.length > 0) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(allIds);
    }
  };

  // Bulk Generate Action
  const handleBulkGenerate = async () => {
    if (selectedStudentIds.length === 0) {
      toast.error('Please select at least one student');
      return;
    }

    setBulkGenerating(true);
    try {
      const selectedExamObj = exams.find(e => e._id === bulkExamId);
      await batchGenerateMarksheets({
        studentIds: selectedStudentIds,
        schoolClassId: bulkClassId || undefined,
        sectionId: bulkSectionId || undefined,
        examId: bulkExamId || undefined,
        examTitle: selectedExamObj?.title || 'School Annual Examination',
        courseId: bulkCourseId || undefined,
        session: bulkSession,
        issueDate: bulkIssueDate,
        templateId: 'default'
      });
      toast.success(`Generated official marksheets for ${selectedStudentIds.length} students successfully!`);
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/marksheet-templates'
        : '/admin/marksheet-templates';
      navigate(redirectPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk marksheet generation failed');
    } finally {
      setBulkGenerating(false);
    }
  };

  // Single submit
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'studentId') {
      const stu = students.find((s) => s._id === value);
      const defaultCourse = stu?.schoolClass ? 'school_class' : '';
      setFormData((prev) => ({
        ...prev,
        studentId: value,
        courseId: defaultCourse,
        templateId: 'default',
        marks: [emptyMarkRow()]
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'courseId' ? { templateId: 'default' } : {})
    }));
  };

  const handleMarkChange = (index, field, value) => {
    const updated = [...formData.marks];
    if (field === 'subject') {
      updated[index][field] = value;
    } else {
      const num = Number(value);
      updated[index][field] = Number.isNaN(num) ? 0 : Math.max(0, num);
    }
    setFormData((prev) => ({ ...prev, marks: updated }));
  };

  const addMarkRow = () => {
    setFormData((prev) => ({ ...prev, marks: [...prev.marks, emptyMarkRow()] }));
  };

  const removeMarkRow = (index) => {
    if (formData.marks.length === 1) {
      toast.error('At least one subject mark row is required');
      return;
    }
    setFormData((prev) => ({ ...prev, marks: prev.marks.filter((_, i) => i !== index) }));
  };

  const switchToManualMode = () => {
    setGenerationMode('manual');
    if (formData.marks.length === 0) {
      setFormData((prev) => ({ ...prev, marks: [emptyMarkRow()] }));
    }
  };

  const switchToExamMode = () => {
    setGenerationMode('exam');
    if (selectedExams.length > 0) {
      populateMarksFromExams(selectedExams);
    }
  };

  const populateMarksFromExams = (examIds) => {
    const chosen = studentExams.filter((e) => examIds.includes(e._id));
    if (chosen.length === 0) return;
    const newMarks = chosen.map((e) => ({
      subject: e.examTitle || 'Exam Subject',
      totalMarks: e.totalMarks || 100,
      minMarks: e.passingMarks || Math.round((e.totalMarks || 100) * 0.4),
      obtainedMarks: e.obtainedMarks || 0
    }));
    setFormData((prev) => ({ ...prev, marks: newMarks }));
  };

  const toggleExamSelection = (examId) => {
    const updated = selectedExams.includes(examId)
      ? selectedExams.filter((id) => id !== examId)
      : [...selectedExams, examId];
    setSelectedExams(updated);
    populateMarksFromExams(updated);
  };

  const selectAllExams = () => {
    if (selectedExams.length === studentExams.length) {
      setSelectedExams([]);
      setFormData((prev) => ({ ...prev, marks: [emptyMarkRow()] }));
    } else {
      const allIds = studentExams.map((e) => e._id);
      setSelectedExams(allIds);
      populateMarksFromExams(allIds);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.studentId || (!formData.courseId && !selectedStudent?.schoolClass)) {
      toast.error('Please select student and academic program/class');
      return;
    }

    const validMarks = formData.marks.filter((m) => m.subject.trim());
    if (validMarks.length === 0) {
      toast.error('Please enter at least one subject with marks');
      return;
    }

    for (let i = 0; i < customFields.length; i += 1) {
      const field = customFields[i];
      if (!customFieldValues[field.fieldName]?.trim()) {
        const label = customFields.length > 1 ? `custom text field ${i + 1}` : 'value to print';
        toast.error(`Please enter ${label}`);
        return;
      }
    }

    setLoading(true);
    try {
      const selectedExamObj = exams.find((ex) => ex._id === bulkExamId);
      await generateMarksheet(formData.studentId, {
        courseId: formData.courseId === 'school_class' ? undefined : (formData.courseId || undefined),
        schoolClassId: selectedStudent?.schoolClass?._id || selectedStudent?.schoolClass || undefined,
        sectionId: selectedStudent?.section?._id || selectedStudent?.section || undefined,
        examId: bulkExamId || undefined,
        examTitle: selectedExamObj?.title || 'Annual Board Examination',
        templateId: formData.templateId || 'default',
        marks: validMarks,
        issueDate: formData.issueDate,
        customFieldValues
      });
      toast.success('Official marksheet generated successfully!');
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/marksheet-templates'
        : '/admin/marksheet-templates';
      navigate(redirectPath);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate marksheet');
    } finally {
      setLoading(false);
    }
  };

  const totalMarks = formData.marks.reduce((sum, m) => sum + (Number(m.totalMarks) || 0), 0);
  const totalMinMarks = formData.marks.reduce((sum, m) => sum + (Number(m.minMarks) || 0), 0);
  const totalObtained = formData.marks.reduce((sum, m) => sum + (Number(m.obtainedMarks) || 0), 0);
  const percentage = totalMarks > 0 ? ((totalObtained / totalMarks) * 100).toFixed(2) : 0;
  const canSubmit = formData.studentId && (formData.courseId || selectedStudent?.schoolClass) && formData.marks.some((m) => m.subject.trim());

  const backTo = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
    ? '/school/marksheets'
    : '/admin/marksheets';

  if (loading && students.length === 0) {
    return (
      <Layout>
        <PageHeader title="Generate Student Marksheet" subtitle="Create official academic marksheets" icon={FiFileText} />
        <PageLoading message="Loading students and classes..." />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Issue Student Marksheets"
          subtitle="Generate high-definition academic grade cards using your school's official default template design."
          icon={FiFileText}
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
                ? 'bg-primary-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FiUsers className="w-4 h-4" />
            Bulk Class Marksheets
          </button>
          <button
            type="button"
            onClick={() => setActiveMode('single')}
            className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all ${
              activeMode === 'single'
                ? 'bg-primary-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FiUserCheck className="w-4 h-4" />
            Single Student Marksheet
          </button>
        </div>

        {activeMode === 'bulk' ? (
          /* BULK CLASS MARKSHEET MODE */
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 border-slate-200 bg-white">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                {user.role === 'super_admin' && (
                  <SelectField
                    label="School Campus"
                    value={franchiseFilter}
                    onChange={(e) => setFranchiseFilter(e.target.value)}
                  >
                    <option value="">All Campuses</option>
                    {franchises.map((f) => (
                      <option key={f._id} value={f._id}>{f.name}</option>
                    ))}
                  </SelectField>
                )}

                <SelectField
                  label="Select Examination"
                  value={bulkExamId}
                  onChange={(e) => setBulkExamId(e.target.value)}
                >
                  <option value="">All Examinations</option>
                  {exams.map((ex) => (
                    <option key={ex._id} value={ex._id}>{ex.title} ({ex.examType})</option>
                  ))}
                </SelectField>

                <SelectField
                  label="School Class"
                  value={bulkClassId}
                  onChange={(e) => {
                    setBulkClassId(e.target.value);
                    setBulkSectionId('');
                  }}
                >
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.className}</option>
                  ))}
                </SelectField>

                <SelectField
                  label="Section"
                  value={bulkSectionId}
                  onChange={(e) => setBulkSectionId(e.target.value)}
                >
                  <option value="">All Sections</option>
                  {sections
                    .filter((s) => !bulkClassId || (s.schoolClass?._id || s.schoolClass) === bulkClassId)
                    .map((s) => (
                      <option key={s._id} value={s._id}>{s.sectionName}</option>
                    ))}
                </SelectField>

                <TextField
                  label="Academic Session"
                  value={bulkSession}
                  onChange={(e) => setBulkSession(e.target.value)}
                  placeholder="e.g. 2026 - 2027"
                />

                <TextField
                  label="Issue Date"
                  type="date"
                  value={bulkIssueDate}
                  onChange={(e) => setBulkIssueDate(e.target.value)}
                />
              </div>

              <div className="mt-3">
                <SearchInput
                  placeholder="Quick search by student name, roll number, or admission ID..."
                  value={bulkSearchTerm}
                  onChange={(e) => setBulkSearchTerm(e.target.value)}
                />
              </div>

              {/* Action Ribbon */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700">
                    Showing <span className="text-primary-600">{bulkFilteredStudents.length}</span> students
                  </span>
                  {selectedStudentIds.length > 0 && (
                    <Badge variant="success" className="px-2.5 py-1 text-xs font-bold">
                      <FiCheckCircle className="w-3.5 h-3.5 mr-1 inline" />
                      {selectedStudentIds.length} Students Selected for Generation
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSelectAll}
                  >
                    {selectedStudentIds.length === bulkFilteredStudents.length && bulkFilteredStudents.length > 0
                      ? 'Deselect All'
                      : 'Select All Filtered'}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={FiFileText}
                    loading={bulkGenerating}
                    disabled={bulkGenerating || selectedStudentIds.length === 0}
                    onClick={handleBulkGenerate}
                  >
                    {bulkGenerating
                      ? 'Generating Marksheets...'
                      : `Bulk Generate Marksheets (${selectedStudentIds.length})`}
                  </Button>
                </div>
              </div>
            </Card>

            {/* Students Table */}
            <Card className="border-slate-200 overflow-hidden bg-white">
              <TableWrapper>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableHeader className="w-12 text-center">
                        <button
                          type="button"
                          onClick={handleSelectAll}
                          className="p-1 hover:text-primary-600"
                        >
                          {selectedStudentIds.length > 0 && selectedStudentIds.length === bulkFilteredStudents.length ? (
                            <FiCheckSquare className="w-4 h-4 text-primary-600" />
                          ) : (
                            <FiSquare className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      </TableHeader>
                      <TableHeader>Student Name</TableHeader>
                      <TableHeader>Student ID / Roll No</TableHeader>
                      <TableHeader>Class / Stream</TableHeader>
                      <TableHeader>Father / Guardian</TableHeader>
                      <TableHeader>Contact</TableHeader>
                      <TableHeader className="text-right">Action</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {bulkFilteredStudents.length === 0 ? (
                      <TableEmpty
                        colSpan={7}
                        title="No students found"
                        message="Try adjusting your class filter or search criteria."
                      />
                    ) : (
                      bulkFilteredStudents.map((student) => {
                        const isSelected = selectedStudentIds.includes(student._id);
                        const className = student.schoolClass?.className ||
                          student.academicInfo?.className ||
                          student.enrolledCourses?.[0]?.course?.title ||
                          student.course?.title ||
                          'Class N/A';
                        const secName = student.section?.sectionName ? ` - ${student.section.sectionName}` : '';
                        const courseName = `${className}${secName}`;

                        return (
                          <TableRow
                            key={student._id}
                            className={`cursor-pointer transition-colors ${isSelected ? 'bg-primary-50/40' : 'hover:bg-slate-50'}`}
                            onClick={() => handleToggleStudent(student._id)}
                          >
                            <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => handleToggleStudent(student._id)}
                                className="p-1"
                              >
                                {isSelected ? (
                                  <FiCheckSquare className="w-4 h-4 text-primary-600" />
                                ) : (
                                  <FiSquare className="w-4 h-4 text-slate-300" />
                                )}
                              </button>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center font-bold text-slate-600 text-xs">
                                  {student.user?.profilePicture ? (
                                    <img src={student.user.profilePicture} alt="" className="w-full h-full object-cover" />
                                  ) : (
                                    `${student.personalInfo?.firstName?.[0] || 'S'}`
                                  )}
                                </div>
                                <div>
                                  <p className="font-semibold text-slate-900 text-xs">
                                    {student.personalInfo?.firstName} {student.personalInfo?.lastName}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {student.personalInfo?.gender || 'Student'}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>
                              <p className="font-mono text-xs font-semibold text-slate-800">{student.studentId}</p>
                              {student.rollNumber && (
                                <p className="text-[11px] text-slate-500">Roll: {student.rollNumber}</p>
                              )}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-xs">
                                {courseName}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700">
                              {student.parentInfo?.fatherName || student.parentInfo?.guardianName || '—'}
                            </TableCell>
                            <TableCell className="text-xs text-slate-600">
                              {student.personalInfo?.phone || student.parentInfo?.phone || '—'}
                            </TableCell>
                            <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                              <Button
                                size="xs"
                                variant={isSelected ? 'outline' : 'primary'}
                                onClick={() => handleToggleStudent(student._id)}
                              >
                                {isSelected ? 'Selected' : 'Select'}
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
        ) : (
          /* SINGLE STUDENT MANUAL MODE WITH LIVE PREVIEW */
          <form onSubmit={handleSubmit}>
            <FormPageLayout
              footer={(
                <Button type="submit" loading={loading} disabled={loading || !canSubmit} icon={FiFileText}>
                  {loading ? 'Generating Marksheet...' : 'Generate Single Marksheet'}
                </Button>
              )}
            >
              <FormSection title="Student & Academic Details" icon={FiClipboard}>
                <FormGrid cols={2}>
                  {user.role === 'super_admin' && (
                    <SelectField
                      label="School Campus"
                      value={franchiseFilter}
                      onChange={(e) => setFranchiseFilter(e.target.value)}
                    >
                      <option value="">All Campuses</option>
                      {franchises.map((f) => (
                        <option key={f._id} value={f._id}>{f.name}</option>
                      ))}
                    </SelectField>
                  )}
                  <SelectField
                    label="Select Student *"
                    name="studentId"
                    value={formData.studentId}
                    onChange={handleInputChange}
                    required
                    className={['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role) ? 'md:col-span-2' : ''}
                  >
                    <option value="">Select a Student</option>
                    {students.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.personalInfo?.firstName} {s.personalInfo?.lastName} ({s.studentId})
                      </option>
                    ))}
                  </SelectField>
                </FormGrid>

                <SelectField
                  label="Academic Class / Curriculum *"
                  name="courseId"
                  value={formData.courseId}
                  onChange={handleInputChange}
                  required
                  disabled={!formData.studentId}
                  className="mt-4"
                >
                  <option value="">Select Class / Course</option>
                  {selectedStudent?.schoolClass && (
                    <option value="school_class">
                      🏫 {selectedStudent.schoolClass?.className || 'Standard Class Curriculum'}
                      {selectedStudent.section?.sectionName ? ` - Section ${selectedStudent.section.sectionName}` : ''} (Official Class)
                    </option>
                  )}
                  {(studentCourses[formData.studentId] || []).map((e) => (
                    <option key={e.course?._id} value={e.course?._id}>{e.course?.title}</option>
                  ))}
                  {!selectedStudent?.schoolClass && (studentCourses[formData.studentId] || []).length === 0 && (
                    <option value="school_class">🏫 General Academic Curriculum</option>
                  )}
                </SelectField>

                <SelectField
                  label="Marksheet Design *"
                  name="templateId"
                  value={formData.templateId}
                  onChange={handleInputChange}
                  required
                  disabled={!formData.courseId}
                  className="mt-4"
                >
                  <option value="default">⭐ Official School Default Marksheet Design (Dual Front &amp; Back)</option>
                  {filteredTemplates.map((t) => (
                    <option key={t._id} value={t._id}>
                      {t.name} ({t.courseType}) - {t.targetType === 'main_branch' ? 'Main Campus' : 'Branch Campus'}
                    </option>
                  ))}
                </SelectField>

                <div className="mt-4">
                  <label htmlFor="marksheet-issue-date" className="block text-sm font-medium text-slate-700 mb-1">
                    Issue Date *
                  </label>
                  <div className="relative">
                    <FiCalendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      id="marksheet-issue-date"
                      type="date"
                      name="issueDate"
                      value={formData.issueDate}
                      onChange={handleInputChange}
                      required
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-slate-800 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-100"
                    />
                  </div>
                </div>

                {selectedTemplate && (
                  <div className="mt-4">
                    <CustomFieldsForm
                      template={selectedTemplate}
                      values={customFieldValues}
                      onChange={setCustomFieldValues}
                      documentType="marksheet"
                    />
                  </div>
                )}
              </FormSection>

              {formData.courseId && (
                <FormSection
                  title="Marks Entry"
                  subtitle="Enter marks manually or pull directly from completed online exams"
                  icon={FiList}
                >
                  <div className="flex flex-wrap gap-2 mb-4">
                    <Button
                      type="button"
                      variant={generationMode === 'manual' ? 'primary' : 'secondary'}
                      icon={FiEdit3}
                      onClick={switchToManualMode}
                    >
                      Manual Entry
                    </Button>
                    <Button
                      type="button"
                      variant={generationMode === 'exam' ? 'primary' : 'secondary'}
                      icon={FiList}
                      onClick={switchToExamMode}
                      disabled={studentExams.length === 0}
                    >
                      From Exams {studentExams.length > 0 ? `(${studentExams.length})` : ''}
                    </Button>
                  </div>

                  {generationMode === 'exam' && studentExams.length > 0 && (
                    <>
                      <div className="flex justify-end mb-4">
                        <Button type="button" variant="ghost" className="text-sm" onClick={selectAllExams}>
                          {selectedExams.length === studentExams.length ? 'Deselect All' : 'Select All'}
                        </Button>
                      </div>
                      <div className="space-y-3 mb-6">
                        {studentExams.map((exam) => {
                          const isSelected = selectedExams.includes(exam._id);
                          return (
                            <Card
                              key={exam._id}
                              hover
                              className={`cursor-pointer transition-all ${isSelected ? 'ring-2 ring-primary-500 bg-primary-50/50' : ''}`}
                              onClick={() => toggleExamSelection(exam._id)}
                            >
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-3 min-w-0">
                                  {isSelected ? (
                                    <FiCheckSquare className="text-primary-600 w-5 h-5 flex-shrink-0" />
                                  ) : (
                                    <FiSquare className="text-slate-400 w-5 h-5 flex-shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-800 truncate">{exam.examTitle}</p>
                                    <p className="text-sm text-slate-500">
                                      Completed: {new Date(exam.completedAt).toLocaleDateString()}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right flex-shrink-0">
                                  <p className="font-semibold text-slate-800">
                                    {exam.obtainedMarks} / {exam.totalMarks}
                                  </p>
                                  <Badge variant={exam.percentage >= 40 ? 'success' : 'danger'}>
                                    {exam.percentage}%
                                  </Badge>
                                </div>
                              </div>
                            </Card>
                          );
                        })}
                      </div>
                    </>
                  )}

                  <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <Table>
                      <TableHead>
                        <TableRow>
                          <TableHeader className="w-12 text-center">#</TableHeader>
                          <TableHeader>Subject Name</TableHeader>
                          <TableHeader className="w-32 text-center">Total Marks</TableHeader>
                          <TableHeader className="w-32 text-center">Min Passing</TableHeader>
                          <TableHeader className="w-32 text-center">Obtained Marks</TableHeader>
                          {generationMode === 'manual' && <TableHeader className="w-16" />}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {formData.marks.map((mark, index) => {
                          const minScore = mark.minMarks != null ? mark.minMarks : Math.round((mark.totalMarks || 100) * 0.4);
                          return (
                            <TableRow key={index}>
                              <TableCell className="text-center font-medium text-slate-500">{index + 1}</TableCell>
                              <TableCell>
                                {generationMode === 'manual' ? (
                                  <TextField
                                    placeholder="e.g. Mathematics, Science"
                                    value={mark.subject}
                                    onChange={(e) => handleMarkChange(index, 'subject', e.target.value)}
                                    className="min-w-[180px]"
                                  />
                                ) : (
                                  <span className="font-medium text-slate-800">{mark.subject}</span>
                                )}
                              </TableCell>
                              <TableCell className="text-center">
                                {generationMode === 'manual' ? (
                                  <TextField
                                    type="number"
                                    min="1"
                                    value={mark.totalMarks}
                                    onChange={(e) => handleMarkChange(index, 'totalMarks', e.target.value)}
                                    className="w-24 mx-auto text-center"
                                  />
                                ) : (
                                  mark.totalMarks
                                )}
                              </TableCell>
                              <TableCell className="text-center">
                                {generationMode === 'manual' ? (
                                  <TextField
                                    type="number"
                                    min="0"
                                    max={mark.totalMarks}
                                    value={mark.minMarks != null ? mark.minMarks : minScore}
                                    onChange={(e) => handleMarkChange(index, 'minMarks', e.target.value)}
                                    className="w-24 mx-auto text-center"
                                  />
                                ) : (
                                  minScore
                                )}
                              </TableCell>
                              <TableCell className="text-center">
                                {generationMode === 'manual' ? (
                                  <TextField
                                    type="number"
                                    min="0"
                                    max={mark.totalMarks}
                                    value={mark.obtainedMarks}
                                    onChange={(e) => handleMarkChange(index, 'obtainedMarks', e.target.value)}
                                    className="w-24 mx-auto text-center"
                                  />
                                ) : (
                                  mark.obtainedMarks
                                )}
                              </TableCell>
                              {generationMode === 'manual' && (
                                <TableCell>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-danger-600 hover:text-danger-700 p-1"
                                    onClick={() => removeMarkRow(index)}
                                    aria-label="Remove row"
                                  >
                                    <FiTrash2 />
                                  </Button>
                                </TableCell>
                              )}
                            </TableRow>
                          );
                        })}
                        <TableRow className="bg-slate-50 font-semibold">
                          <TableCell className="text-center"></TableCell>
                          <TableCell>TOTAL</TableCell>
                          <TableCell className="text-center">{totalMarks}</TableCell>
                          <TableCell className="text-center">{totalMinMarks}</TableCell>
                          <TableCell className="text-center">{totalObtained}</TableCell>
                          {generationMode === 'manual' && <TableCell />}
                        </TableRow>
                        <TableRow className="bg-slate-100 font-bold">
                          <TableCell colSpan={2}>Percentage</TableCell>
                          <TableCell className="text-center" colSpan={generationMode === 'manual' ? 4 : 3}>
                            <Badge variant="primary">{percentage}%</Badge>
                          </TableCell>
                        </TableRow>
                      </TableBody>
                    </Table>
                  </div>

                  {generationMode === 'manual' && (
                    <div className="mt-3">
                      <Button type="button" variant="secondary" icon={FiPlus} onClick={addMarkRow}>
                        Add Subject Row
                      </Button>
                    </div>
                  )}
                </FormSection>
              )}

              <FormSection title="Live A4 Print Preview" subtitle="Updates automatically as you edit marks and select parameters" icon={FiFileText}>
                <MarksheetLivePreview
                  student={selectedStudent}
                  course={selectedCourse}
                  template={selectedTemplate}
                  marks={formData.marks}
                  issueDate={formData.issueDate}
                  assets={previewAssets}
                  renderedImageUrl={renderedPreviewUrl}
                  serverRendered
                  isRendering={isRenderingPreview}
                  renderError={previewRenderError}
                />
              </FormSection>
            </FormPageLayout>
          </form>
        )}
      </div>
    </Layout>
  );
};

export default GenerateMarksheet;
