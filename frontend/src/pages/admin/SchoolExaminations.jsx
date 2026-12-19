import { useAuth } from '../../context/AuthContext';
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiFileText, FiAward, FiGrid, FiUsers, FiPlus, FiPrinter, FiSearch, FiCheck, FiFilter, FiSave, FiCalendar
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
import academicExamApi from '../../api/academicExamApi';
import academicApi from '../../api/academicApi';
import studentApi from '../../api/studentApi';
import TeacherAiModal from '../../components/ai/TeacherAiModal';
import { useBranding } from '../../context/BrandingContext';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, IconButton
} from '../../components/ui';

const SchoolExaminations = ({ initialTab }) => {
  const { schoolName, shortName, logoUrl } = useBranding();
  const { user } = useAuth();
  const teacher = ['teacher', 'class_teacher'].includes(user.role);
  const location = useLocation();
  const getDesiredTab = () => {
    if (initialTab) return initialTab;
    if (location.pathname.includes('exam-seating') || location.pathname.includes('seating')) return 'seating';
    return 'exams';
  };
  const [activeTab, setActiveTab] = useState(getDesiredTab);

  useEffect(() => {
    if (location.pathname.includes('exam-seating') || location.pathname.includes('seating')) {
      setActiveTab('seating');
    } else if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [location.pathname, initialTab]);
  const [loading, setLoading] = useState(true);
  const [showTeacherAiModal, setShowTeacherAiModal] = useState(false);

  // Desk Slips & Hall Tickets / Admit Cards
  const [showDeskSlipsModal, setShowDeskSlipsModal] = useState(false);
  const [showAdmitCardModal, setShowAdmitCardModal] = useState(false);
  const [admitCardFilter, setAdmitCardFilter] = useState({
    examId: '',
    classId: '',
    sectionId: ''
  });
  const [admitCardStudents, setAdmitCardStudents] = useState([]);
  const [loadingAdmitStudents, setLoadingAdmitStudents] = useState(false);

  // Masters
  const [classes, setClasses] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [exams, setExams] = useState([]);

  // Exam Form Modal
  const [showExamModal, setShowExamModal] = useState(false);
  const [examForm, setExamForm] = useState({
    title: '',
    examType: 'half_yearly',
    academicSession: '',
    startDate: '',
    endDate: '',
    gradingScale: 'cbse_9_point'
  });

  // Marks Entry State
  const [selectedExam, setSelectedExam] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [filteredSections, setFilteredSections] = useState([]);
  const [filteredSubjects, setFilteredSubjects] = useState([]);
  const [studentsMarks, setStudentsMarks] = useState([]);
  const [version, setVersion] = useState('');
  const [theoryMax, setTheoryMax] = useState(0);
  const subject = subjects.find(s => s._id === selectedSubject);
  const marksMax = { theory: theoryMax, practical: (subject?.maxMarks || 0) - theoryMax };
  const currentExam = exams.find(e => e._id === selectedExam);
  const locked = currentExam?.status === 'published';
  const [publishing, setPublishing] = useState(false);
  useEffect(() => {
    reportRequest.current++;
    setLoadingReport(false);
    setStudentsMarks([]);
    setReportCardData(null);
  }, [selectedExam, selectedClass, selectedSection, selectedSubject]);
  const [savingMarks, setSavingMarks] = useState(false);

  // Report Card State
  const [reportStudentSearch, setReportStudentSearch] = useState('');
  const [reportStudents, setReportStudents] = useState([]);
  const reportRequest = React.useRef(0);
  const searchRequest = React.useRef(0);
  const [reportCardData, setReportCardData] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Seating Plan State
  const [seatingForm, setSeatingForm] = useState({
    examId: '',
    date: new Date().toISOString().split('T')[0],
    session: 'morning',
    roomName: 'Hall A',
    rows: 5,
    cols: 6,
    classIds: []
  });
  const [generatedSeating, setGeneratedSeating] = useState(null);
  const [generatingSeating, setGeneratingSeating] = useState(false);

  useEffect(() => {
    loadMasters();
  }, []);

  const loadMasters = async () => {
    setLoading(true);
    try {
      const [classRes, sessRes, subjRes, examRes] = await Promise.all([
        academicApi.getClasses(),
        academicApi.getSessions(),
        academicApi.getSubjects(),
        academicExamApi.getExams()
      ]);
      setClasses(classRes.data?.data || []);
      setSessions(sessRes.data?.data || []);
      setSubjects(subjRes.data?.data || []);
      setExams(examRes.data?.data || []);
      if (examRes.data?.data?.length > 0) {
        setSelectedExam(examRes.data.data[0]._id);
        setSeatingForm(prev => ({ ...prev, examId: examRes.data.data[0]._id }));
        setAdmitCardFilter(prev => ({ ...prev, examId: examRes.data.data[0]._id }));
      }
      if (classRes.data?.data?.length > 0) {
        setAdmitCardFilter(prev => ({ ...prev, classId: classRes.data.data[0]._id }));
      }
    } catch (err) {
      toast.error('Failed to load academic examination masters');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!showAdmitCardModal) return;
    let active = true;
    setAdmitCardStudents([]);
    const exam = exams.find(item => item._id === admitCardFilter.examId);
    const schoolClass = admitCardFilter.classId;
    if (!schoolClass || !exam?.academicSession?._id) return;
    setLoadingAdmitStudents(true);
    studentApi.getAllStudents({ schoolClass, academicSession: exam.academicSession._id, status: 'active' })
      .then(res => { if (active) setAdmitCardStudents(res.data || []); })
      .catch(() => toast.error('Failed to load students for admit cards.'))
      .finally(() => { if (active) setLoadingAdmitStudents(false); });
    return () => { active = false; };
  }, [admitCardFilter, showAdmitCardModal, exams]);

  // When class changes in Marks tab
  const handleClassChange = (clsId) => {
    setSelectedClass(clsId);
    setSelectedSection('');
    setSelectedSubject('');
    const cls = classes.find(c => c._id === clsId);
    setFilteredSections(cls?.sections || []);
    const subjs = subjects.filter(s => s.isActive && (!s.schoolClasses?.length ||
      s.schoolClasses.some(c => (c?._id || c) === clsId)));
    setFilteredSubjects(subjs);
  };

  const loadStudentsForMarks = async () => {
    if (!selectedExam || !selectedClass) {
      toast.info('Please select both Exam and Class to load students');
      return;
    }
    setLoading(true);
    try {
      const marksRes = await academicExamApi.getMarks({
        examId: selectedExam,
        schoolClassId: selectedClass,
        sectionId: selectedSection,
        subjectId: selectedSubject
      });
      const existingMarks = marksRes.data?.data || [];
      const studs = marksRes.data.roster;
      setVersion(marksRes.data.version);
      setTheoryMax(existingMarks[0]?.maxTheoryMarks ?? subject.maxMarks);
      if (!studs.length) toast.info('No students for this exam, year and placement.');
      const markMap = {};
      existingMarks.forEach(m => {
        markMap[m.student?._id || m.student] = m;
      });

      const rows = studs.map(s => {
        const existing = markMap[s._id] || {};
        return {
          studentId: s._id,
          studentCode: s.studentId,
          rollNumber: s.rollNumber || '-',
          name: `${s.personalInfo?.firstName || ''} ${s.personalInfo?.lastName || ''}`,
          theoryMarks: existing.theoryMarks ?? existing.marksObtained ?? '',
          practicalMarks: existing.practicalMarks ?? '',
          isAbsent: existing.isAbsent || false,
          remarks: existing.remarks || ''
        };
      });
      setStudentsMarks(rows);
    } catch (err) {
      toast.error('Failed to load students for marks entry');
    } finally {
      setLoading(false);
    }
  };

  const handleMarksChange = (idx, field, value) => {
    setStudentsMarks(prev => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });
  };

  const saveAllMarks = async () => {
    if (!selectedExam || !selectedClass || !selectedSubject) {
      toast.error('Please select Exam, Class, and Subject before saving');
      return;
    }
    if (studentsMarks.some(r => !r.isAbsent && ((marksMax.theory && r.theoryMarks === '') ||
        (marksMax.practical && r.practicalMarks === '') || Number(r.theoryMarks) > marksMax.theory ||
        Number(r.practicalMarks) > marksMax.practical || Number(r.theoryMarks) < 0 || Number(r.practicalMarks) < 0))) {
      return toast.error('Enter a valid mark for each student or select absent.');
    }
    setSavingMarks(true);
    try {
      const records = studentsMarks.map(row => ({
        studentId: row.studentId,
        theoryMarks: row.theoryMarks !== '' ? Number(row.theoryMarks) : 0,
        practicalMarks: row.practicalMarks !== '' ? Number(row.practicalMarks) : 0,
        maxTheoryMarks: marksMax.theory,
        maxPracticalMarks: marksMax.practical,
        isAbsent: row.isAbsent,
        remarks: row.remarks
      }));

      const response = await academicExamApi.saveBulkMarks({
        examId: selectedExam,
        schoolClassId: selectedClass,
        sectionId: selectedSection || undefined,
        subjectId: selectedSubject,
        marksData: records, version
      });
      setVersion(response.data.version);
      setExams(list => list.map(e => e._id === selectedExam ? { ...e, updatedAt: response.data.version, status: 'ongoing' } : e));
      toast.success('Marks saved for review.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save marks');
    } finally {
      setSavingMarks(false);
    }
  };

  const publish = async exam => {
    if (!window.confirm('Publish all saved results for ' + exam.name + '? Check every subject first. Published marks will be locked.')) return;
    setPublishing(true);
    try {
      await academicExamApi.publish(exam._id, exam.updatedAt);
      toast.success('Results published.');
      setStudentsMarks([]);
      setReportCardData(null);
      await loadMasters();
      setSelectedExam(exam._id);
    } catch (error) { toast.error(error.response?.data?.message || 'Could not publish results.'); }
    finally { setPublishing(false); }
  };

  const handleCreateExam = async (e) => {
    e.preventDefault();
    try {
      const created = await academicExamApi.createExam(examForm);
      toast.success('Exam schedule created successfully');
      setShowExamModal(false);
      setExamForm({
        title: '',
        examType: 'half_yearly',
        academicSession: '',
        startDate: '',
        endDate: '',
        gradingScale: 'cbse_9_point'
      });
      await loadMasters();
      setSelectedExam(created.data.data._id);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create exam');
    }
  };

  // Search student for report card
  const searchStudentsForReport = async (query) => {
    const request = ++searchRequest.current;
    reportRequest.current++;
    setLoadingReport(false);
    setReportStudentSearch(query);
    setReportCardData(null);
    if (query.length < 2) {
      setReportStudents([]);
      return;
    }
    try {
      const res = await studentApi.getAllStudents({ search: query });
      if (request === searchRequest.current) setReportStudents(res.data || []);
    } catch (e) {
      toast.error('Could not load matching students.');
    }
  };

  const generateReportCard = async (student) => {
    if (!selectedExam) {
      toast.info('Please select an Exam from the dropdown above');
      return;
    }
    const request = ++reportRequest.current;
    setReportCardData(null);
    setLoadingReport(true);
    try {
      const res = await academicExamApi.getReportCard(student._id, selectedExam);
      if (request === reportRequest.current) setReportCardData(res.data?.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate report card');
    } finally {
      if (request === reportRequest.current) setLoadingReport(false);
    }
  };

  // Generate Seating Plan
  const handleGenerateSeating = async (e) => {
    e.preventDefault();
    if (seatingForm.classIds.length === 0) {
      toast.error('Select at least one class for the seating arrangement');
      return;
    }
    setGeneratingSeating(true);
    try {
      const res = await academicExamApi.generateSeatingPlan(seatingForm);
      setGeneratedSeating(res.data?.data);
      toast.success(res.data?.message || 'Anti-cheat seating plan generated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate seating plan');
    } finally {
      setGeneratingSeating(false);
    }
  };

  return (
    <Layout>
      <PageHeader
        title="Examinations & CCE Grading"
        subtitle="School Exam Schedules, Bulk Marks Entry, CBSE 9-Point CCE Report Cards, and Anti-Cheat Seating Layouts."
      />

      {/* Tabs */}
      <SubNavTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'exams', label: 'Exam Schedules', icon: FiCalendar },
          { id: 'marks', label: 'Marks Entry & Grading', icon: FiFileText },
          { id: 'report_card', label: 'CCE Report Cards', icon: FiAward },
          { id: 'seating', label: 'Anti-Cheat Seating Plan', icon: FiGrid }
        ]}
      />

      {/* TAB 1: EXAM SCHEDULES */}
      {activeTab === 'exams' && (
        <div>
          <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-gray-800">
              Configured Examination Schedules
            </h3>
            <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2 w-full xl:w-auto">
              <Button
                variant="outline"
                onClick={() => setShowTeacherAiModal(true)}
                className="flex items-center space-x-2 text-primary-700 border-primary-300 hover:bg-primary-50"
              >
                <HiSparkles className="w-4 h-4 text-amber-500" />
                <span>AI Question Generator</span>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const targetExamId = admitCardFilter.examId || (exams[0]?._id || '');
                  const targetClassId = admitCardFilter.classId || (classes[0]?._id || '');
                  setAdmitCardFilter(prev => ({ ...prev, examId: targetExamId, classId: targetClassId }));
                  setShowAdmitCardModal(true);
                }}
                className="flex items-center space-x-2 text-indigo-700 border-indigo-200 hover:bg-indigo-50"
              >
                <FiAward className="w-4 h-4 text-indigo-600" />
                <span>Print Admit Cards</span>
              </Button>
              {!teacher && <Button
                onClick={() => setShowExamModal(true)}
                className="flex items-center space-x-2"
              >
                <FiPlus className="w-4 h-4" />
                <span>Create Examination</span>
              </Button>}
            </div>
          </div>

          <TableWrapper>
            <Table stacked>
              <TableHead>
                <TableRow>
                  <TableHeader>Exam Title</TableHeader>
                  <TableHeader>Type</TableHeader>
                  <TableHeader>Academic Session</TableHeader>
                  <TableHeader>Start Date</TableHeader>
                  <TableHeader>End Date</TableHeader>
                  <TableHeader>Grading System</TableHeader>
                  <TableHeader>Status</TableHeader>
                </TableRow>
              </TableHead>
              <TableBody>
                {exams.length === 0 ? (
                  <TableEmpty colSpan={7} message="No examinations configured yet." />
                ) : (
                  exams.map(exam => (
                    <TableRow key={exam._id}>
                      <TableCell className="font-semibold text-gray-900">
                        {exam.name}
                      </TableCell>
                      <TableCell label="Type" className="capitalize">
                        {exam.examType?.replace('_', ' ')}
                      </TableCell>
                      <TableCell label="Session">
                        {exam.academicSession?.sessionName || 'Current Session'}
                      </TableCell>
                      <TableCell label="Start date">
                        {exam.startDate ? new Date(exam.startDate).toLocaleDateString() : '-'}
                      </TableCell>
                      <TableCell label="End date">
                        {exam.endDate ? new Date(exam.endDate).toLocaleDateString() : '-'}
                      </TableCell>
                      <TableCell label="Grading">
                        <span className="px-2 py-0.5 text-xs rounded bg-purple-100 text-purple-800 font-mono">
                          {exam.gradingScale?.toUpperCase()}
                        </span>
                      </TableCell>
                      <TableCell label="Status">
                        <span className="mr-2 text-xs font-semibold">{exam.status.toUpperCase()}</span>
                        {!teacher && ['ongoing', 'completed'].includes(exam.status) &&
                          <Button disabled={publishing} onClick={() => publish(exam)}>Approve &amp; publish</Button>}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableWrapper>
        </div>
      )}

      {/* TAB 2: MARKS ENTRY & BULK GRADING */}
      {activeTab === 'marks' && (
        <div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  1. Select Exam
                </label>
                <select
                  aria-label="Marks exam" value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Select Exam --</option>
                  {exams.map(ex => (
                    <option key={ex._id} value={ex._id}>{ex.name} ({ex.examType})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  2. Select Class
                </label>
                <select
                  aria-label="Marks class" value={selectedClass}
                  onChange={(e) => handleClassChange(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Select Class --</option>
                  {classes.map(c => (
                    <option key={c._id} value={c._id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  3. Section
                </label>
                <select
                  aria-label="Marks section" value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  disabled={!selectedClass}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Choose section --</option>
                  {filteredSections.map(s => (
                    <option key={s._id} value={s._id}>Section {s.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  4. Subject
                </label>
                <select
                  aria-label="Marks subject" value={selectedSubject}
                  onChange={e => {
                    setSelectedSubject(e.target.value);
                    setTheoryMax(subjects.find(s => s._id === e.target.value)?.maxMarks || 0);
                  }}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Select Subject --</option>
                  {filteredSubjects.map(sub => (
                    <option key={sub._id} value={sub._id}>{sub.name} ({sub.code})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 justify-between items-center pt-2 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                {subject && <>
                  <label>Theory maximum <input className="w-20 rounded border p-2" type="number" min="0"
                    max={subject.maxMarks} disabled={locked || !studentsMarks.length} value={theoryMax}
                    onChange={e => setTheoryMax(Math.min(subject.maxMarks, Math.max(0, Number(e.target.value))))} /></label>
                  <span>Practical maximum {marksMax.practical} · Pass mark {subject.passMarks}</span>
                </>}
              </div>
              <Button
                onClick={loadStudentsForMarks}
                disabled={loading || !selectedExam || !selectedClass || !selectedSubject || (!!filteredSections.length && !selectedSection)}
                className="flex items-center space-x-1 text-sm"
              >
                <FiSearch className="w-4 h-4" />
                <span>Load Students Roster</span>
              </Button>
            </div>
          </div>

          {studentsMarks.length > 0 && (
            <div>
              <div className="flex flex-wrap gap-2 justify-between items-center mb-3">
                <span className="text-sm font-semibold text-gray-700">
                  Students Roster ({studentsMarks.length} Students)
                </span>
                <Button
                  onClick={saveAllMarks}
                  disabled={savingMarks || locked}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center space-x-2"
                >
                  <FiSave className="w-4 h-4" />
                  <span>{locked ? 'Published · locked' : savingMarks ? 'Saving...' : 'Save marks'}</span>
                </Button>
              </div>

              <TableWrapper>
                <Table stacked>
                  <TableHead>
                    <TableRow>
                      <TableHeader>Roll</TableHeader>
                      <TableHeader>Student Name</TableHeader>
                      <TableHeader>Theory ({marksMax.theory})</TableHeader>
                      <TableHeader>Practical ({marksMax.practical})</TableHeader>
                      <TableHeader>Total Obtained</TableHeader>
                      <TableHeader>Calculated %</TableHeader>
                      <TableHeader>Absent?</TableHeader>
                      <TableHeader>Remarks</TableHeader>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {studentsMarks.map((row, idx) => {
                      const th = Number(row.theoryMarks || 0);
                      const pr = Number(row.practicalMarks || 0);
                      const total = th + pr;
                      const maxTotal = marksMax.theory + marksMax.practical;
                      const pct = maxTotal > 0 ? ((total / maxTotal) * 100).toFixed(1) : 0;

                      return (
                        <TableRow key={row.studentId}>
                          <TableCell label="Roll" className="font-mono text-xs">{row.rollNumber}</TableCell>
                          <TableCell label="Student" className="font-medium text-gray-900">
                            {row.name}
                            <span className="block text-xs text-gray-400">{row.studentCode}</span>
                          </TableCell>
                          <TableCell label={`Theory (${marksMax.theory})`}>
                            <input
                              type="number"
                              aria-label={'Theory for ' + row.name} disabled={locked || row.isAbsent || !marksMax.theory}
                              max={marksMax.theory}
                              min={0}
                              value={row.theoryMarks}
                              onChange={(e) => handleMarksChange(idx, 'theoryMarks', e.target.value)}
                              className="w-20 px-2 py-1 text-sm border rounded text-center"
                            />
                          </TableCell>
                          <TableCell label={`Practical (${marksMax.practical})`}>
                            <input
                              type="number"
                              aria-label={'Practical for ' + row.name} disabled={locked || row.isAbsent || !marksMax.practical}
                              max={marksMax.practical}
                              min={0}
                              value={row.practicalMarks}
                              onChange={(e) => handleMarksChange(idx, 'practicalMarks', e.target.value)}
                              className="w-20 px-2 py-1 text-sm border rounded text-center"
                            />
                          </TableCell>
                          <TableCell label="Total" className="font-semibold text-gray-800">
                            {row.isAbsent ? <span className="text-red-500">ABS</span> : total}
                          </TableCell>
                          <TableCell label="Score">
                            {row.isAbsent ? '-' : (
                              <span className={`font-mono text-xs font-bold ${Number(pct) >= 75 ? 'text-emerald-600' : Number(pct) >= 40 ? 'text-amber-600' : 'text-red-600'}`}>
                                {pct}%
                              </span>
                            )}
                          </TableCell>
                          <TableCell label="Absent">
                            <input
                              type="checkbox"
                              disabled={locked} aria-label={'Absent ' + row.name} checked={row.isAbsent}
                              onChange={(e) => handleMarksChange(idx, 'isAbsent', e.target.checked)}
                              className="w-5 h-5 rounded text-red-600 focus:ring-red-500"
                            />
                          </TableCell>
                          <TableCell label="Remarks">
                            <input
                              type="text"
                              disabled={locked} value={row.remarks}
                              placeholder="Optional remarks"
                              onChange={(e) => handleMarksChange(idx, 'remarks', e.target.value)}
                              className="w-full px-2 py-1 text-xs border rounded"
                            />
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableWrapper>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CCE REPORT CARDS */}
      {activeTab === 'report_card' && (
        <div>
          <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-200 mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">
              Search Student to Generate Official CBSE CCE Report Card
            </h3>
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1">
                <FiSearch className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  disabled={loading} aria-label="Search by student name or admission number" placeholder="Name or admission no."
                  value={reportStudentSearch}
                  onChange={(e) => searchStudentsForReport(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border rounded-lg text-sm bg-gray-50"
                />
              </div>
              <div className="w-full sm:w-64">
                <select
                  value={selectedExam}
                  onChange={(e) => setSelectedExam(e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Choose Exam --</option>
                  {exams.map(ex => (
                    <option key={ex._id} value={ex._id}>{ex.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {reportStudents.length > 0 && (
              <div className="mt-3 border rounded-lg divide-y max-h-48 overflow-y-auto">
                {reportStudents.map(s => (
                  <div
                    key={s._id}
                    onClick={() => generateReportCard(s)}
                    className="p-3 hover:bg-indigo-50 cursor-pointer flex justify-between items-center"
                  >
                    <div>
                      <span className="font-semibold text-sm text-gray-900">
                        {s.personalInfo?.firstName} {s.personalInfo?.lastName}
                      </span>
                      <span className="text-xs text-gray-400 ml-2">ID: {s.studentId}</span>
                    </div>
                    <span className="text-xs text-indigo-600 font-medium">
                      Generate Card &rarr;
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {loadingReport && (
            <div className="text-center py-10 text-gray-500">Generating CCE Report Card...</div>
          )}

          {reportCardData && (
            <div id="school-report" className="bg-white p-8 rounded-xl shadow-lg border border-gray-200 max-w-4xl mx-auto print:shadow-none print:border-none">
              <style>{'@media print { body * { visibility: hidden; } #school-report, #school-report * { visibility: visible; } #school-report { position: absolute; inset: 0; max-width: none; } }'}</style>
              {/* Header */}
              <div className="text-center border-b pb-4 mb-6">
                <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                  {reportCardData.student?.school || schoolName}
                </h1>
                <p className="text-xs text-gray-500 uppercase tracking-widest mt-1">
                  Continuous and Comprehensive Evaluation (CCE) Student Report Card
                </p>
                <div className="mt-2 text-sm font-semibold text-indigo-600">
                  {reportCardData.exam?.status !== 'published' && 'DRAFT · '}{reportCardData.exam?.name} ({reportCardData.exam?.academicSession?.sessionName || 'Academic Year'})
                </div>
              </div>

              {/* Student Info Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 p-4 bg-gray-50 rounded-lg text-sm mb-6 border">
                <div>
                  <span className="text-xs text-gray-400 block">Student Name</span>
                  <span className="font-semibold text-gray-900">
                    {reportCardData.student?.fullName}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Admission / Roll No</span>
                  <span className="font-semibold">{reportCardData.student?.admissionNumber || reportCardData.student?.studentId} / Roll: {reportCardData.student?.rollNumber || '-'}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Class & Section</span>
                  <span className="font-semibold">{reportCardData.student?.schoolClass} {reportCardData.student?.section}</span>
                </div>
                <div>
                  <span className="text-xs text-gray-400 block">Attendance</span>
                  <span className="font-semibold text-emerald-600">{reportCardData.summary?.attendancePercentage}</span>
                </div>
              </div>

              {/* Scholastic Table */}
              <div className="mb-6">
                <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
                  Part 1: Scholastic Performance
                </h4>
                <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full text-sm border-collapse border border-gray-300">
                  <thead className="bg-gray-100 text-left text-xs uppercase">
                    <tr>
                      <th className="border p-2">Subject</th>
                      <th className="border p-2 text-center">Theory</th>
                      <th className="border p-2 text-center">Practical</th>
                      <th className="border p-2 text-center">Total Marks</th>
                      <th className="border p-2 text-center">Max Marks</th>
                      <th className="border p-2 text-center">CBSE Grade</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reportCardData.marks?.map(item => (
                      <tr key={item.subject?._id} className="border-b">
                        <td className="border p-2 font-medium">{item.subject?.name}</td>
                        <td className="border p-2 text-center">{item.isAbsent ? 'ABS' : item.theoryMarks ?? item.marksObtained}</td>
                        <td className="border p-2 text-center">{item.isAbsent ? 'ABS' : item.practicalMarks ?? '—'}</td>
                        <td className="border p-2 text-center font-bold">{item.isAbsent ? '0' : item.marksObtained}</td>
                        <td className="border p-2 text-center text-gray-500">{item.maxMarks}</td>
                        <td className="border p-2 text-center font-bold text-indigo-600">
                          {item.grade}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-gray-50 font-semibold">
                    <tr>
                      <td colSpan={3} className="border p-2 text-right">Grand Total:</td>
                      <td className="border p-2 text-center font-bold text-indigo-600">{reportCardData.summary?.totalObtained}</td>
                      <td className="border p-2 text-center">{reportCardData.summary?.totalMax}</td>
                      <td className="border p-2 text-center font-bold">{reportCardData.summary?.overallGrade}</td>
                    </tr>
                  </tfoot>
                </table>
                </div>
              </div>

              {/* Summary Badges & Remarks */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="p-3 bg-indigo-50 rounded border border-indigo-200 text-center">
                  <span className="text-xs text-gray-500 block">Overall Percentage</span>
                  <span className="text-xl font-bold text-indigo-600">
                    {reportCardData.summary?.overallPercentage}%
                  </span>
                </div>
                <div className="p-3 bg-purple-50 rounded border border-purple-200 text-center">
                  <span className="text-xs text-gray-500 block">Overall grade</span>
                  <span className="text-xl font-bold text-purple-600">
                    {reportCardData.summary?.overallGrade}
                  </span>
                </div>
                <div className="p-3 bg-emerald-50 rounded border border-emerald-200 text-center">
                  <span className="text-xs text-gray-500 block">Result Status</span>
                  <span className="text-xl font-bold text-emerald-600">
                    {reportCardData.summary?.resultStatus}
                  </span>
                </div>
              </div>

              <div className="p-3 bg-gray-50 rounded border text-sm mb-8">
                <span className="text-xs font-bold text-gray-400 block uppercase">Teacher Remarks</span>
                <p className="italic text-gray-700 mt-1">
                  {reportCardData.summary?.teacherRemarks || '—'}
                </p>
              </div>

              {/* Signatures */}
              <div className="flex justify-between items-end pt-12 text-center text-xs text-gray-500">
                <div className="border-t border-gray-400 w-32 pt-2">Class Teacher</div>
                <div className="border-t border-gray-400 w-32 pt-2">Exam Controller</div>
                <div className="border-t border-gray-400 w-32 pt-2">Principal Stamp</div>
              </div>

              <div className="mt-6 flex justify-end print:hidden">
                <Button onClick={() => window.print()} className="flex items-center space-x-2">
                  <FiPrinter className="w-4 h-4" />
                  <span>Print Report Card</span>
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: ANTI-CHEAT SEATING PLAN */}
      {activeTab === 'seating' && (
        <div>
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 mb-6 max-w-3xl">
            <h3 className="text-md font-semibold text-gray-900 mb-4">
              Anti-Cheat Seating Plan Generator (Checkerboard Class Interleaving)
            </h3>
            <form onSubmit={handleGenerateSeating} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Exam
                  </label>
                  <select
                    value={seatingForm.examId}
                    onChange={(e) => setSeatingForm({ ...seatingForm, examId: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                    required
                  >
                    <option value="">-- Choose Exam --</option>
                    {exams.map(ex => (
                      <option key={ex._id} value={ex._id}>{ex.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Room / Examination Hall Name
                  </label>
                  <input
                    type="text"
                    value={seatingForm.roomName}
                    onChange={(e) => setSeatingForm({ ...seatingForm, roomName: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Exam Date
                  </label>
                  <input
                    type="date"
                    value={seatingForm.date}
                    onChange={(e) => setSeatingForm({ ...seatingForm, date: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Session
                  </label>
                  <select
                    value={seatingForm.session}
                    onChange={(e) => setSeatingForm({ ...seatingForm, session: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="morning">Morning (09:00 - 12:00)</option>
                    <option value="afternoon">Afternoon (01:30 - 04:30)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Rows
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="15"
                    value={seatingForm.rows}
                    onChange={(e) => setSeatingForm({ ...seatingForm, rows: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Columns (Seats per row)
                  </label>
                  <input
                    type="number"
                    min="2"
                    max="15"
                    value={seatingForm.cols}
                    onChange={(e) => setSeatingForm({ ...seatingForm, cols: Number(e.target.value) })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Select Classes to Interleave (Adjacent seats will alternate classes to eliminate copying)
                </label>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 p-3 bg-gray-50 rounded-lg border max-h-40 overflow-y-auto">
                  {classes.map(cls => (
                    <label key={cls._id} className="flex items-center space-x-2 text-xs">
                      <input
                        type="checkbox"
                        checked={seatingForm.classIds.includes(cls._id)}
                        onChange={(e) => {
                          const id = cls._id;
                          setSeatingForm(prev => ({
                            ...prev,
                            classIds: e.target.checked
                              ? [...prev.classIds, id]
                              : prev.classIds.filter(x => x !== id)
                          }));
                        }}
                        className="rounded text-indigo-600"
                      />
                      <span>{cls.name}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  disabled={generatingSeating}
                  className="w-full flex justify-center items-center space-x-2"
                >
                  <FiGrid className="w-4 h-4" />
                  <span>{generatingSeating ? 'Calculating Layout...' : 'Generate Anti-Cheat Seating Matrix'}</span>
                </Button>
              </div>
            </form>
          </div>

          {generatedSeating && (
            <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
              <div className="flex flex-wrap gap-3 justify-between items-center mb-4">
                <div>
                  <h4 className="font-bold text-gray-900">
                    {generatedSeating.roomName} - {generatedSeating.session?.toUpperCase()} SESSION
                  </h4>
                  <p className="text-xs text-gray-400">
                    Capacity: {generatedSeating.capacity} seats | Allocated: {generatedSeating.allocations?.length} students
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => setShowDeskSlipsModal(true)}
                    className="flex items-center space-x-2 text-sm text-indigo-700 border-indigo-200 hover:bg-indigo-50"
                  >
                    <FiPrinter className="w-4 h-4 text-indigo-600" />
                    <span>Print Desk Slips ({generatedSeating.allocations?.length || 0})</span>
                  </Button>
                  <Button onClick={() => window.print()} className="flex items-center space-x-2 text-sm">
                    <FiPrinter className="w-4 h-4" />
                    <span>Print Door Chart</span>
                  </Button>
                </div>
              </div>

              {/* Seating Grid Visualizer */}
              <div
                className="grid gap-2 p-4 bg-gray-50 rounded-xl overflow-x-auto"
                style={{
                  gridTemplateColumns: `repeat(${generatedSeating.cols}, minmax(120px, 1fr))`
                }}
              >
                {generatedSeating.allocations?.map((alloc, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-white border-2 rounded-lg text-center shadow-sm border-indigo-100"
                  >
                    <span className="text-[10px] font-mono bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 block mb-1">
                      {alloc.seatNumber}
                    </span>
                    <span className="text-xs font-bold text-gray-900 truncate block">
                      {alloc.student?.personalInfo?.firstName} {alloc.student?.personalInfo?.lastName}
                    </span>
                    <span className="text-[10px] font-semibold text-indigo-600 block mt-0.5">
                      {alloc.schoolClass?.name || 'Class'}
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono block">
                      Roll: {alloc.student?.rollNumber || '-'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE EXAM MODAL */}
      {showExamModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Create New Examination Schedule
            </h3>
            <form onSubmit={handleCreateExam} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Exam Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Mid-Term Examination 2026-27"
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Exam Type
                  </label>
                  <select
                    value={examForm.examType}
                    onChange={(e) => setExamForm({ ...examForm, examType: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="unit_test">Unit Test</option>
                    <option value="periodic_test">Periodic Test</option>
                    <option value="half_yearly">Half Yearly Exam</option>
                    <option value="mock_board">Pre-Board Exam</option>
                    <option value="annual">Annual Exam</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Grading System
                  </label>
                  <select
                    value={examForm.gradingScale}
                    onChange={(e) => setExamForm({ ...examForm, gradingScale: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  >
                    <option value="cbse_9_point">CBSE 9-Point Scale (A1-E2)</option>
                    <option value="percentage_standard">Percentage</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">
                  Academic Session
                </label>
                <select
                  aria-label="Exam year" required value={examForm.academicSession}
                  onChange={(e) => setExamForm({ ...examForm, academicSession: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                >
                  <option value="">-- Select year --</option>
                  {sessions.filter(s => !['completed', 'archived'].includes(s.status)).map(s => (
                    <option key={s._id} value={s._id}>{s.sessionName}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    Start Date
                  </label>
                  <input
                    type="date"
                    aria-label="Exam start" value={examForm.startDate}
                    onChange={(e) => setExamForm({ ...examForm, startDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">
                    End Date
                  </label>
                  <input
                    type="date"
                    aria-label="Exam end" value={examForm.endDate}
                    onChange={(e) => setExamForm({ ...examForm, endDate: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-gray-50"
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowExamModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  Save exam schedule
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher AI Pedagogy Assistant Modal */}
      <TeacherAiModal
        isOpen={showTeacherAiModal}
        onClose={() => setShowTeacherAiModal(false)}
      />

      {/* PRINTABLE DESK SLIPS MODAL */}
      {showDeskSlipsModal && generatedSeating && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200">
            {/* Header / No-print toolbar */}
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-t-2xl no-print">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Examination Desk Slips — {generatedSeating.roomName} ({generatedSeating.session?.toUpperCase()} SESSION)
                </h3>
                <p className="text-xs text-slate-500">
                  Ready to print {generatedSeating.allocations?.length || 0} student desk stickers for examination hall placement.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowDeskSlipsModal(false)}>
                  Close
                </Button>
                <Button size="sm" icon={FiPrinter} onClick={() => window.print()}>
                  Print All Slips ({generatedSeating.allocations?.length || 0})
                </Button>
              </div>
            </div>

            {/* Printable Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100/60">
              <style>{`
                @media print {
                  body * {
                    visibility: hidden !important;
                  }
                  #printable-desk-slips, #printable-desk-slips * {
                    visibility: visible !important;
                  }
                  #printable-desk-slips {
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

              <div id="printable-desk-slips">
                <div className="hidden print:block text-center pb-4 mb-4 border-b border-slate-300">
                  <h2 className="text-lg font-black uppercase text-slate-900">{schoolName}</h2>
                  <p className="text-xs font-semibold text-slate-600">
                    EXAMINATION DESK SLIPS — {generatedSeating.roomName} ({generatedSeating.session?.toUpperCase()} SESSION) • Date: {generatedSeating.date}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 print:grid-cols-2 print:gap-4">
                  {generatedSeating.allocations?.map((alloc, idx) => {
                    const studentName = `${alloc.student?.personalInfo?.firstName || ''} ${alloc.student?.personalInfo?.lastName || ''}`.trim() || 'Candidate';
                    const rollNo = alloc.student?.rollNumber || alloc.student?.studentId || '—';
                    const className = alloc.schoolClass?.className || alloc.schoolClass?.name || 'Class';
                    const examObj = exams.find(e => e._id === seatingForm.examId);

                    return (
                      <div
                        key={idx}
                        className="border-2 border-dashed border-slate-300 rounded-xl p-3.5 bg-white shadow-xs break-inside-avoid print:border-slate-800"
                      >
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 print:border-slate-400">
                          <span className="text-[11px] font-bold tracking-tight text-slate-600 uppercase truncate">
                            {shortName} • {generatedSeating.roomName}
                          </span>
                          <span className="px-2 py-0.5 rounded text-xs font-black bg-indigo-600 text-white print:bg-slate-900 font-mono">
                            Seat: {alloc.seatNumber}
                          </span>
                        </div>

                        <div className="my-2.5">
                          <h5 className="font-bold text-sm text-slate-900 truncate">{studentName}</h5>
                          <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-600 font-mono">
                            <span>Roll: <strong className="text-slate-900">{rollNo}</strong></span>
                            <span>•</span>
                            <span className="font-sans font-semibold text-indigo-700 print:text-black">{className}</span>
                          </div>
                          <p className="text-[10px] text-slate-500 mt-1 truncate">
                            {examObj?.name || 'Annual Academic Examination'}
                          </p>
                        </div>

                        <div className="pt-2 border-t border-slate-100 print:border-slate-300 grid grid-cols-2 gap-2 text-[10px] text-slate-500">
                          <div className="border-t border-dotted border-slate-300 pt-1 text-center font-medium">
                            Candidate's Sign
                          </div>
                          <div className="border-t border-dotted border-slate-300 pt-1 text-center font-medium">
                            Invigilator's Sign
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE ADMIT CARDS / HALL TICKETS MODAL */}
      {showAdmitCardModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-5xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-slate-200">
            {/* Header / No-print toolbar */}
            <div className="p-4 sm:p-5 border-b border-slate-200 bg-slate-50 rounded-t-2xl no-print">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Print Official Examination Admit Cards / Hall Tickets
                  </h3>
                  <p className="text-xs text-slate-500">
                    Print hall tickets for active students in the selected exam year.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setShowAdmitCardModal(false)}>
                    Close
                  </Button>
                  <Button
                    size="sm"
                    icon={FiPrinter}
                    disabled={admitCardStudents.length === 0}
                    onClick={() => window.print()}
                  >
                    Print Admit Cards ({admitCardStudents.length})
                  </Button>
                </div>
              </div>

              {/* Filter controls inside modal */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-3 border-t border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target Examination</label>
                  <select
                    value={admitCardFilter.examId}
                    onChange={(e) => setAdmitCardFilter(prev => ({ ...prev, examId: e.target.value }))}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {exams.map(e => (
                      <option key={e._id} value={e._id}>{e.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Select School Class</label>
                  <select
                    value={admitCardFilter.classId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setAdmitCardFilter(prev => ({ ...prev, classId: cid }));
                    }}
                    className="w-full text-xs px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  >
                    {classes.map(c => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-end">
                  <span className="text-xs font-medium text-slate-600 bg-white border border-slate-200 px-3 py-1.5 rounded-lg w-full text-center">
                    {loadingAdmitStudents
                      ? 'Loading roster...'
                      : `Eligible Candidates: ${admitCardStudents.length} Students`}
                  </span>
                </div>
              </div>
            </div>

            {/* Printable Area */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-100/60">
              <style>{`
                @media print {
                  body * {
                    visibility: hidden !important;
                  }
                  #printable-admit-cards, #printable-admit-cards * {
                    visibility: visible !important;
                  }
                  #printable-admit-cards {
                    position: absolute !important;
                    left: 0 !important;
                    top: 0 !important;
                    width: 100% !important;
                    margin: 0 !important;
                    padding: 6mm !important;
                    background: white !important;
                  }
                  .no-print {
                    display: none !important;
                  }
                  .admit-card-page {
                    page-break-after: always;
                    break-after: page;
                  }
                }
              `}</style>

              <div id="printable-admit-cards">
                {loadingAdmitStudents ? (
                  <div className="py-12 text-center text-slate-500 text-sm">
                    Loading student records for selected class...
                  </div>
                ) : admitCardStudents.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-sm">
                    No students found for this class. Select another class above.
                  </div>
                ) : (
                  admitCardStudents.map((stu, sIdx) => {
                    const studentFullName = `${stu.personalInfo?.firstName || ''} ${stu.personalInfo?.lastName || ''}`.trim() || 'Candidate';
                    const activeExamObj = exams.find(e => e._id === admitCardFilter.examId) || exams[0];
                    const activeClassObj = classes.find(c => c._id === admitCardFilter.classId);

                    return (
                      <div
                        key={stu._id || sIdx}
                        className="bg-white border-2 border-slate-800 rounded-xl p-5 mb-6 shadow-sm break-inside-avoid print:mb-8 print:p-5"
                      >
                        {/* School Header */}
                        <div className="flex items-center justify-between border-b-2 border-slate-800 pb-3">
                          <div className="flex items-center gap-3">
                            {logoUrl ? (
                              <img src={logoUrl} alt="" className="w-12 h-12 object-contain" />
                            ) : (
                              <div className="w-12 h-12 rounded-lg bg-indigo-900 text-white font-black flex items-center justify-center text-lg">
                                {shortName?.[0] || 'S'}
                              </div>
                            )}
                            <div>
                              <h3 className="text-base font-black uppercase text-slate-900 tracking-wide">
                                {schoolName}
                              </h3>
                              <p className="text-[11px] font-semibold text-slate-600">
                                ACADEMIC SESSION {activeExamObj?.academicSession?.sessionName}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="inline-block px-3 py-1 bg-slate-900 text-white rounded text-xs font-bold tracking-wider uppercase">
                              HALL TICKET
                            </span>
                            <p className="text-[10px] text-slate-500 font-mono mt-1">
                              Issued: {new Date().toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        {/* Exam Banner */}
                        <div className="bg-slate-100 py-1.5 px-3 rounded-md my-3 text-center border border-slate-200">
                          <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                            {activeExamObj?.name || 'ANNUAL EXAMINATION'} — ADMIT CARD
                          </h4>
                        </div>

                        {/* Student Details Grid */}
                        <div className="grid grid-cols-4 gap-4 items-center pb-3 border-b border-slate-200 text-xs">
                          <div className="col-span-3 space-y-1.5">
                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <span className="text-slate-500 text-[11px] block">Candidate Full Name:</span>
                                <strong className="text-slate-900 font-bold uppercase">{studentFullName}</strong>
                              </div>
                              <div>
                                <span className="text-slate-500 text-[11px] block">Roll Number:</span>
                                <strong className="text-indigo-700 font-mono text-sm">{stu.rollNumber || 'PENDING'}</strong>
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <div>
                                <span className="text-slate-500 text-[11px] block">Student ID:</span>
                                <span className="font-mono text-slate-800">{stu.studentId}</span>
                              </div>
                              <div>
                                <span className="text-slate-500 text-[11px] block">Class &amp; Section:</span>
                                <span className="font-semibold text-slate-800">
                                  {activeClassObj?.name || stu.schoolClass?.name}
                                  {stu.section?.name ? ` - ${stu.section.name}` : ''}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 text-[11px] block">Father / Guardian:</span>
                                <span className="text-slate-800">{stu.parentInfo?.fatherName || stu.personalInfo?.fatherName || '—'}</span>
                              </div>
                            </div>
                            <div>
                              <span className="text-slate-500 text-[11px] block">Exam period</span>
                              <span className="text-slate-800 font-medium">{new Date(activeExamObj.startDate).toLocaleDateString()} – {new Date(activeExamObj.endDate).toLocaleDateString()}</span>
                            </div>
                          </div>

                          {/* Student Photo */}
                          <div className="col-span-1 flex flex-col items-center justify-center">
                            <div className="w-20 h-24 border-2 border-slate-300 rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center">
                              {stu.personalInfo?.photo || stu.user?.profilePicture ? (
                                <img
                                  src={stu.personalInfo?.photo || stu.user?.profilePicture}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <span className="text-[10px] text-slate-400 font-semibold text-center p-1">
                                  Affix Photo
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <p className="my-3 text-xs">Refer to the school datesheet for paper times and venues.</p>

                        {/* Instructions */}
                        <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200 text-[10px] text-slate-600 mb-3">
                          <strong className="text-slate-800 block mb-0.5">Examination Rules &amp; Instructions:</strong>
                          <ul className="list-disc list-inside space-y-0.5">
                            <li>Candidate must produce this Admit Card at the entrance of the examination hall.</li>
                            <li>Electronic devices, smartwatches, and programmable calculators are strictly prohibited.</li>
                            <li>Candidates must occupy their assigned desk at least 15 minutes before exam commencement.</li>
                            <li>No candidate will be allowed to leave the examination hall before the first 60 minutes.</li>
                          </ul>
                        </div>

                        {/* Signatures */}
                        <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-300 text-center text-[10px] text-slate-600">
                          <div className="border-t border-dotted border-slate-400 pt-1 font-medium">
                            Candidate's Signature
                          </div>
                          <div className="border-t border-dotted border-slate-400 pt-1 font-medium">
                            Class Teacher / Invigilator
                          </div>
                          <div className="border-t border-dotted border-slate-400 pt-1 font-bold text-slate-900">
                            Controller of Examinations / Principal
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default SchoolExaminations;
