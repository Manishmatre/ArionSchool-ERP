import { useState, useEffect, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import {
  FiCreditCard, FiArrowLeft, FiCheckSquare, FiSquare,
  FiUsers, FiUserCheck, FiFilter, FiCheckCircle, FiFileText
} from 'react-icons/fi';
import { getAllStudents } from '../../api/studentApi';
import { getAllFranchises } from '../../api/campusApi';
import {
  getIdCardTemplates,
  generateIdCard,
  batchGenerateIdCards
} from '../../api/idCardApi';
import academicApi from '../../api/academicApi';
import CustomFieldsForm from '../../components/template-editor/CustomFieldsForm';
import { getCustomTextFields } from '../../components/template-editor/templateFieldUtils';
import { useAuth } from '../../context/AuthContext';
import {
  Button, FormPageLayout, FormSection, FormGrid, FormField, SelectField, TextField,
  Card, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  SearchInput, Badge
} from '../../components/ui';

const GenerateIdCard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  // Mode: 'bulk' | 'single'
  const [activeMode, setActiveMode] = useState('bulk');
  const [generating, setGenerating] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [studentsLoading, setStudentsLoading] = useState(false);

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
  const [selectedTemplateId, setSelectedTemplateId] = useState('default');

  // Single mode form data
  const [singleData, setSingleData] = useState({
    studentId: '',
    templateId: 'default',
  });
  const [customFieldValues, setCustomFieldValues] = useState({});

  const fetchStudents = useCallback(async (search = '', franchise = '') => {
    setStudentsLoading(true);
    try {
      const params = { limit: 300, search };
      if (user.role === 'super_admin' && franchise) {
        params.franchise = franchise;
      }
      const res = await getAllStudents(params);
      setStudents(res.data || []);
    } catch (error) {
      toast.error('Failed to search students');
      console.error(error);
    } finally {
      setStudentsLoading(false);
    }
  }, [user.role]);

  useEffect(() => {
    const loadInitial = async () => {
      try {
        setInitialLoading(true);
        const isTenant = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role);
        const promises = [
          getIdCardTemplates(),
          academicApi.getClasses().catch(() => ({ data: { data: [] } })),
          academicApi.getSections().catch(() => ({ data: { data: [] } })),
          fetchStudents('', '')
        ];
        if (!isTenant) {
          promises.push(getAllFranchises());
        }
        const [templatesRes, classesRes, sectionsRes, _, franchisesRes] = await Promise.all(promises);
        setTemplates(templatesRes.data || []);
        setClasses(classesRes.data?.data || classesRes.data || []);
        setSections(sectionsRes.data?.data || sectionsRes.data || []);
        if (franchisesRes) {
          setFranchises(franchisesRes.data || []);
        }
      } catch (error) {
        toast.error('Failed to fetch data');
        console.error(error);
      } finally {
        setInitialLoading(false);
      }
    };
    loadInitial();
  }, [user.role, fetchStudents]);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchStudents(searchTerm, franchiseFilter);
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [searchTerm, franchiseFilter, fetchStudents]);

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

  // Filtered student roster for bulk table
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
      await batchGenerateIdCards(selectedStudentIds, selectedTemplateId === 'default' ? null : selectedTemplateId);
      toast.success(`Successfully generated ID cards for ${selectedStudentIds.length} students!`);
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/id-cards'
        : '/admin/id-cards';
      navigate(redirectPath);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Bulk ID card generation failed');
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

    const selectedTemplate = templates.find((t) => t._id === singleData.templateId);
    const customFields = getCustomTextFields(selectedTemplate?.fields);
    for (let i = 0; i < customFields.length; i += 1) {
      const field = customFields[i];
      if (!customFieldValues[field.fieldName]?.trim()) {
        const label = customFields.length > 1 ? `custom text field ${i + 1}` : 'value to print';
        toast.error(`Please enter ${label}`);
        return;
      }
    }

    setGenerating(true);
    try {
      await generateIdCard(
        singleData.studentId,
        singleData.templateId === 'default' ? null : singleData.templateId,
        customFieldValues
      );
      toast.success('ID Card generated successfully!');
      const redirectPath = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
        ? '/school/id-cards'
        : '/admin/id-cards';
      navigate(redirectPath);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate ID card');
      console.error(error);
    } finally {
      setGenerating(false);
    }
  };

  const backTo = ['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role)
    ? '/school/id-cards'
    : '/admin/id-cards';

  const selectedTemplate = templates.find((t) => t._id === singleData.templateId);

  return (
    <Layout>
      <div className="space-y-5">
        <PageHeader
          title="Generate Student ID Cards"
          subtitle="Generate high-definition smart ID cards using your school's default template design."
          icon={FiCreditCard}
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
            Bulk Class ID Generation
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
            Single Student Manual
          </button>
        </div>

        {activeMode === 'bulk' ? (
          /* BULK GENERATION MODE */
          <div className="space-y-4">
            <Card className="p-4 sm:p-5 border-slate-200 bg-white">
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3.5 items-end">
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
                  label="Filter Class"
                  value={selectedClassFilter}
                  onChange={(e) => {
                    setSelectedClassFilter(e.target.value);
                    setSelectedSectionFilter('');
                  }}
                >
                  <option value="">All Classes</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>{c.className}</option>
                  ))}
                </SelectField>

                <SelectField
                  label="Filter Section"
                  value={selectedSectionFilter}
                  onChange={(e) => setSelectedSectionFilter(e.target.value)}
                >
                  <option value="">All Sections</option>
                  {sections
                    .filter((s) => !selectedClassFilter || (s.class?._id || s.class) === selectedClassFilter)
                    .map((s) => (
                      <option key={s._id} value={s._id}>{s.sectionName}</option>
                    ))}
                </SelectField>

                <SelectField
                  label="Template Engine"
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                >
                  <option value="default">⭐ Official School Default ID Card Design</option>
                  {templates.map((t) => (
                    <option key={t._id} value={t._id}>{t.name}</option>
                  ))}
                </SelectField>

                <div className="flex flex-col">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Quick Search</label>
                  <SearchInput
                    placeholder="Search by name, roll no, or ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>
              </div>

              {/* Action Ribbon */}
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold text-slate-700">
                    Showing <span className="text-primary-600">{filteredStudents.length}</span> eligible students
                  </span>
                  {selectedStudentIds.length > 0 && (
                    <Badge variant="success" className="px-2.5 py-1 text-xs font-bold">
                      <FiCheckCircle className="w-3.5 h-3.5 mr-1 inline" />
                      {selectedStudentIds.length} Students Selected for Printing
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
                    {selectedStudentIds.length === filteredStudents.length && filteredStudents.length > 0
                      ? 'Deselect All'
                      : 'Select All Filtered'}
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    icon={FiCreditCard}
                    loading={generating}
                    disabled={generating || selectedStudentIds.length === 0}
                    onClick={handleBulkGenerate}
                  >
                    {generating
                      ? 'Generating ID Cards...'
                      : `Bulk Generate ID Cards (${selectedStudentIds.length})`}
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
                          {selectedStudentIds.length > 0 && selectedStudentIds.length === filteredStudents.length ? (
                            <FiCheckSquare className="w-4 h-4 text-primary-600" />
                          ) : (
                            <FiSquare className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      </TableHeader>
                      <TableHeader>Student Name</TableHeader>
                      <TableHeader>Student ID / Roll No</TableHeader>
                      <TableHeader>Class &amp; Section</TableHeader>
                      <TableHeader>Father / Guardian</TableHeader>
                      <TableHeader>Contact</TableHeader>
                      <TableHeader className="text-right">Action</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {studentsLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-slate-500">
                          Loading student records...
                        </TableCell>
                      </TableRow>
                    ) : filteredStudents.length === 0 ? (
                      <TableEmpty
                        colSpan={7}
                        title="No students found"
                        message="Try adjusting your class filter or search criteria."
                      />
                    ) : (
                      filteredStudents.map((student) => {
                        const isSelected = selectedStudentIds.includes(student._id);
                        const classLabel = student.schoolClass?.className
                          ? `${student.schoolClass.className}${student.section?.sectionName ? ` - ${student.section.sectionName}` : ''}`
                          : (student.enrolledCourses?.[0]?.course?.title || student.course?.title || student.academicInfo?.className || 'General Class');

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
                                {classLabel}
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
          /* SINGLE STUDENT MANUAL MODE */
          <form onSubmit={handleSingleSubmit}>
            <FormPageLayout
              footer={(
                <Button type="submit" loading={generating} disabled={generating} icon={FiCreditCard}>
                  {generating ? 'Generating ID Card...' : 'Generate Single ID Card'}
                </Button>
              )}
            >
              <FormSection title="Student & Template Selection" icon={FiCreditCard}>
                <FormGrid cols={3}>
                  {user.role === 'super_admin' && (
                    <SelectField
                      label="Filter by Campus"
                      value={franchiseFilter}
                      onChange={(e) => setFranchiseFilter(e.target.value)}
                    >
                      <option value="">All Campuses</option>
                      {franchises.map((franchise) => (
                        <option key={franchise._id} value={franchise._id}>{franchise.name}</option>
                      ))}
                    </SelectField>
                  )}
                  <TextField
                    label="Search Student"
                    type="text"
                    placeholder="Search by name or student ID..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className={['school_owner', 'school_admin', 'principal', 'vice_principal', 'franchise_admin'].includes(user.role) ? 'md:col-span-2' : ''}
                  />
                  <FormField label="Target Student" required hint="Select student to print ID card for">
                    <SelectField
                      value={singleData.studentId}
                      onChange={(e) => setSingleData(prev => ({ ...prev, studentId: e.target.value }))}
                      required
                      disabled={studentsLoading}
                    >
                      <option value="">
                        {studentsLoading ? 'Loading students...' : 'Select a Student'}
                      </option>
                      {students.map((student) => (
                        <option key={student._id} value={student._id}>
                          {student.personalInfo?.firstName} {student.personalInfo?.lastName} ({student.rollNumber ? `Roll ${student.rollNumber} | ` : ''}{student.studentId}{student.schoolClass?.className ? ` - ${student.schoolClass.className}` : ''})
                        </option>
                      ))}
                    </SelectField>
                  </FormField>
                </FormGrid>

                <SelectField
                  label="Select Template Design *"
                  value={singleData.templateId}
                  onChange={(e) => setSingleData(prev => ({ ...prev, templateId: e.target.value }))}
                  required
                  className="mt-4"
                >
                  <option value="default">⭐ Official School Default ID Card Design (Dual Front &amp; Back)</option>
                  {templates.map((template) => (
                    <option key={template._id} value={template._id}>
                      {template.name}
                    </option>
                  ))}
                </SelectField>

                {singleData.templateId !== 'default' && (
                  <div className="mt-4">
                    <CustomFieldsForm
                      template={selectedTemplate}
                      values={customFieldValues}
                      onChange={setCustomFieldValues}
                    />
                  </div>
                )}
              </FormSection>
            </FormPageLayout>
          </form>
        )}
      </div>
    </Layout>
  );
};

export default GenerateIdCard;
