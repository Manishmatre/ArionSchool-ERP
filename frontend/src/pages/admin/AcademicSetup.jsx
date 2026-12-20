import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiCalendar, FiLayers, FiBookOpen, FiShield, FiPlus,
  FiEdit2, FiTrash2, FiCheckCircle, FiRefreshCw, FiZap
} from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { getAllCampuses } from '../../api/campusApi';
import academicApi from '../../api/academicApi';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, IconButton
} from '../../components/ui';

const dateInput = value => {
  const date = new Date(value);
  // Academic dates are school calendar days in India.
  return Number.isNaN(+date) ? '' : new Date(+date + 330 * 60000).toISOString().slice(0, 10);
};

const AcademicSetup = ({ defaultTab }) => {
  const { user } = useAuth();
  const platform = user?.role === 'super_admin';
  const [campuses, setCampuses] = useState([]);
  const [campusId, setCampusId] = useState('');
  const [directoryError, setDirectoryError] = useState(false);
  const loadDirectory = async () => {
    setDirectoryError(false);
    try {
      const response = await getAllCampuses({ fields: 'directory' });
      setCampuses(response.data || []);
    } catch {
      setDirectoryError(true);
    }
  };
  useEffect(() => {
    if (platform) loadDirectory();
  }, [platform]);
  return (
    <Layout>
      {platform && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border bg-white p-4">
          <label htmlFor="academic-campus" className="font-semibold text-slate-800">School</label>
          <select id="academic-campus" value={campusId} onChange={event => setCampusId(event.target.value)}
            className="max-w-full rounded-lg border px-3 py-2 text-sm">
            <option value="">Select a school to manage academics</option>
            {campuses.map(campus => <option key={campus._id} value={campus._id}>{campus.name} ({campus.code})</option>)}
          </select>
          {directoryError && <button className="text-primary-700" onClick={loadDirectory}>Retry loading schools</button>}
        </div>
      )}
      {(!platform || campusId) && <AcademicWorkspace key={campusId} defaultTab={defaultTab} campusId={campusId} />}
    </Layout>
  );
};

const AcademicWorkspace = ({ defaultTab, campusId }) => {
  const scope = campusId ? { franchise: campusId } : {};
  const [editingSession, setEditingSession] = useState(null);
  const [savingSession, setSavingSession] = useState(false);
  const [searchParams] = useSearchParams();
  const location = useLocation();

  const getInitialTab = () => {
    if (defaultTab) return defaultTab;
    const tabParam = searchParams.get('tab');
    if (tabParam && ['sessions', 'classes', 'subjects', 'houses'].includes(tabParam)) return tabParam;
    if (location.pathname.includes('/classes')) return 'classes';
    if (location.pathname.includes('/sections')) return 'classes';
    if (location.pathname.includes('/academic-years')) return 'sessions';
    if (location.pathname.includes('/subjects')) return 'subjects';
    return 'classes';
  };

  const navigate = useNavigate();
  const activeTab = getInitialTab();
  const setActiveTab = tab => {
    const destination = { sessions: 'academic-years', classes: 'classes', subjects: 'subjects', houses: 'academic-setup?tab=houses' }[tab];
    if (destination) navigate('/' + location.pathname.split('/')[1] + '/' + destination);
  };
  const [loading, setLoading] = useState(true);

  // Data states
  const [sessions, setSessions] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [houses, setHouses] = useState([]);

  // Modal states
  const [showSessionModal, setShowSessionModal] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [showHouseModal, setShowHouseModal] = useState(false);
  const [seedingLoading, setSeedingLoading] = useState(false);

  // Selected item for modal
  const [selectedClassForSection, setSelectedClassForSection] = useState(null);

  // Form states
  const [sessionForm, setSessionForm] = useState({ sessionName: '', startDate: '', endDate: '', isCurrent: false });
  const [editingClass, setEditingClass] = useState(null);
  const [editingSection, setEditingSection] = useState(null);
  const [savingDirectory, setSavingDirectory] = useState(false);
  const [classFilter, setClassFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [classPage, setClassPage] = useState(1);
  const filteredClasses = classes.filter(item => (!yearFilter || item.academicSession?._id === yearFilter) &&
    [item.name, item.code, ...(item.sections || []).map(section => section.name)]
      .some(value => value?.toLowerCase().includes(classFilter.trim().toLowerCase())));
  const pages = Math.max(1, Math.ceil(filteredClasses.length / 9));
  const page = Math.min(classPage, pages);

  const [classForm, setClassForm] = useState({ name: '', code: '', order: 1 });
  const [sectionForm, setSectionForm] = useState({ name: '', capacity: 40, roomNumber: '' });
  const [subjectForm, setSubjectForm] = useState({ name: '', code: '', subjectType: 'theory', maxMarks: 100, passMarks: 33 });
  const [houseForm, setHouseForm] = useState({ name: '', code: '', color: '#3B82F6', motto: '' });

  useEffect(() => {
    loadAllAcademicData();
  }, []);

  const loadAllAcademicData = async () => {
    setLoading(true);
    try {
      const [sessRes, clsRes, subRes, houseRes] = await Promise.all([
        academicApi.getSessions(scope),
        academicApi.getClasses(scope),
        academicApi.getSubjects(scope),
        academicApi.getHouses(scope)
      ]);
      setSessions(sessRes?.data?.data || []);
      setClasses(clsRes?.data?.data || []);
      setSubjects(subRes?.data?.data || []);
      setHouses(houseRes?.data?.data || []);
    } catch (err) {
      toast.error('Failed to load academic masters');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Seed School Defaults Handler
  const handleSeedDefaults = async () => {
    if (!window.confirm('This will provision the standard K-12 academic structure (Nursery to Class 12, Sections A-B, Core Subjects, and 4 Houses). Existing records will be preserved. Proceed?')) {
      return;
    }
    setSeedingLoading(true);
    try {
      const res = await academicApi.seedSchoolDefaults(scope);
      toast.success(res?.data?.message || 'Default academic structure created successfully!');
      await loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error provisioning defaults');
    } finally {
      setSeedingLoading(false);
    }
  };

  // Handlers for Academic Session
  const handleSaveSession = async (event) => {
    event.preventDefault();
    if (savingSession) return;
    if (sessionForm.endDate <= sessionForm.startDate) return toast.error('End date must be after start date');
    setSavingSession(true);
    try {
      const payload = { ...sessionForm, ...scope };
      if (editingSession) await academicApi.updateSession(editingSession._id, payload);
      else await academicApi.createSession(payload);
      toast.success(editingSession ? 'Academic session updated' : 'Academic session created');
      setShowSessionModal(false);
      await loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save academic session');
    } finally {
      setSavingSession(false);
    }
  };

  const makeCurrent = async session => {
    if (!window.confirm('Make ' + session.sessionName + ' current? Student enrollments will stay in their original years.')) return;
    setSavingSession(true);
    try {
      await academicApi.updateSession(session._id, { ...scope, isCurrent: true });
      await loadAllAcademicData();
      toast.success('Current academic session updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not change the current session');
    } finally {
      setSavingSession(false);
    }
  };

  const handleDeleteSession = async (id) => {
    if (!window.confirm('Delete this academic session?')) return;
    try {
      await academicApi.deleteSession(id);
      toast.success('Session deleted');
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error deleting session');
    }
  };

  // Handlers for School Class
  const handleCreateClass = async (e) => {
    e.preventDefault();
    if (savingDirectory) return;
    setSavingDirectory(true);
    try {
      if (editingClass) await academicApi.updateClass(editingClass._id, { ...classForm, ...scope });
      else await academicApi.createClass({ ...classForm, ...scope });
      toast.success(editingClass ? 'Class updated' : 'Class created with default Section A');
      setClassFilter('');
      setYearFilter('');
      setShowClassModal(false);
      setClassForm({ name: '', code: '', order: classes.length + 1 });
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not save class');
    } finally {
      setSavingDirectory(false);
    }
  };

  const handleDeleteClass = async (id) => {
    if (!window.confirm('Delete this class and its sections?')) return;
    try {
      await academicApi.deleteClass(id);
      toast.success('Class removed');
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error removing class');
    }
  };

  // Handlers for Section
  const handleCreateSection = async (e) => {
    e.preventDefault();
    if (!selectedClassForSection || savingDirectory) return;
    setSavingDirectory(true);
    try {
      const data = { ...sectionForm, ...scope, schoolClass: selectedClassForSection._id };
      if (editingSection) await academicApi.updateSection(editingSection._id, data);
      else await academicApi.createSection(data);
      toast.success(editingSection ? 'Section updated' : 'Section added');
      setShowSectionModal(false);
      setSectionForm({ name: '', capacity: 40, roomNumber: '' });
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to add section');
    } finally {
      setSavingDirectory(false);
    }
  };

  const handleDeleteSection = async (id) => {
    if (!window.confirm('Delete this section?')) return;
    try {
      await academicApi.deleteSection(id);
      toast.success('Section removed');
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error removing section');
    }
  };

  // Handlers for Subject
  const handleCreateSubject = async (e) => {
    e.preventDefault();
    try {
      await academicApi.createSubject({ ...subjectForm, ...scope });
      toast.success('Subject created');
      setShowSubjectModal(false);
      setSubjectForm({ name: '', code: '', subjectType: 'theory', maxMarks: 100, passMarks: 33 });
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create subject');
    }
  };

  const handleDeleteSubject = async (id) => {
    if (!window.confirm('Delete this subject?')) return;
    try {
      await academicApi.deleteSubject(id);
      toast.success('Subject removed');
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error removing subject');
    }
  };

  // Handlers for House
  const handleCreateHouse = async (e) => {
    e.preventDefault();
    try {
      await academicApi.createHouse({ ...houseForm, ...scope });
      toast.success('House created');
      setShowHouseModal(false);
      setHouseForm({ name: '', code: '', color: '#3B82F6', motto: '' });
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create house');
    }
  };

  const handleDeleteHouse = async (id) => {
    if (!window.confirm('Delete this house?')) return;
    try {
      await academicApi.deleteHouse(id);
      toast.success('House removed');
      loadAllAcademicData();
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Error removing house');
    }
  };

  return (
    <div className="space-y-6 pb-12">
        <PageHeader
          title="Academic Setup & Masters"
          subtitle="Configure academic years, class grades, sections, subjects, and student houses for your school."
        >
          <div className="flex items-center space-x-3">
            <button
              onClick={handleSeedDefaults}
              disabled={seedingLoading}
              className="inline-flex items-center px-4 py-2 border border-primary-600 rounded-lg shadow-sm text-sm font-medium text-primary-600 bg-white hover:bg-primary-50 transition-colors"
            >
              <FiZap className={`w-4 h-4 mr-2 ${seedingLoading ? 'animate-spin' : 'text-amber-500'}`} />
              {seedingLoading ? 'Provisioning...' : 'Quick Seed K-12 Hierarchy'}
            </button>
            <button
              onClick={loadAllAcademicData}
              className="p-2 border border-gray-300 rounded-lg text-gray-600 hover:bg-gray-50"
              title="Refresh"
            >
              <FiRefreshCw className="w-4 h-4" />
            </button>
          </div>
        </PageHeader>

        {/* Tab Navigation */}
        <SubNavTabs
          activeTab={activeTab}
          onChange={setActiveTab}
          tabs={[
            { id: 'classes', label: 'Classes & Sections', icon: FiLayers, badge: classes.length },
            { id: 'sessions', label: 'Academic Sessions', icon: FiCalendar, badge: sessions.length },
            { id: 'subjects', label: 'Subjects', icon: FiBookOpen, badge: subjects.length },
            { id: 'houses', label: 'Houses', icon: FiShield, badge: houses.length }
          ]}
        />

        {/* Tab 1: Classes & Sections */}
        {activeTab === 'classes' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <div>
                <h3 className="font-semibold text-gray-800">School Classes & Assigned Sections</h3>
                <p className="text-sm text-gray-500">Configure standard grades (Nursery to 12th) and their divisions.</p>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  setEditingClass(null);
                  setClassForm({ name: '', code: '', order: classes.length + 1,
                    academicSession: sessions.find(item => item.isCurrent)?._id || '' });
                  setShowClassModal(true);
                }}
              >
                <FiPlus className="w-4 h-4 mr-2" /> Add Class
              </Button>
            </div>

            {classes.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <input type="search" aria-label="Search classes" placeholder="Search class, code or section"
                  className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" value={classFilter}
                  onChange={event => { setClassFilter(event.target.value); setClassPage(1); }} />
                <select aria-label="Filter by academic year" className="rounded-lg border px-3 py-2 text-sm" value={yearFilter}
                  onChange={event => { setYearFilter(event.target.value); setClassPage(1); }}>
                  <option value="">All academic years</option>
                  {sessions.map(item => <option key={item._id} value={item._id}>{item.sessionName}</option>)}
                </select>
              </div>
            )}
            {loading ? <p role="status">Loading classes…</p> : classes.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-xl border border-gray-100 shadow-sm">
                <FiLayers className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <h4 className="text-base font-semibold text-gray-700">No classes configured yet</h4>
                <p className="text-sm text-gray-500 max-w-md mx-auto mt-1 mb-4">
                  Add grade levels manually or click "Quick Seed K-12 Hierarchy" to auto-create standard school grades.
                </p>
                <Button variant="primary" onClick={handleSeedDefaults}>
                  <FiZap className="w-4 h-4 mr-2 text-amber-400" /> Auto-Seed Standard K-12 Classes
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {!filteredClasses.length && <p>No classes match your filters.</p>}
                {filteredClasses.slice((page - 1) * 9, page * 9).map((cls) => (
                  <div key={cls._id} className="bg-white rounded-xl border border-gray-200 shadow-sm hover:shadow transition-shadow p-5">
                    <div className="flex justify-between items-start pb-3 border-b border-gray-100">
                      <div>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">
                          {cls.code || `GRADE ${cls.order}`}
                        </span>
                        <h4 className="text-lg font-bold text-gray-800 mt-1">{cls.name}</h4>
                        {cls.academicSession && <p className="text-xs text-gray-500">{cls.academicSession.sessionName}</p>}
                      </div>
                      <IconButton icon={FiEdit2} title="Edit Class" onClick={() => {
                        setEditingClass(cls);
                        setClassForm({ name: cls.name, code: cls.code, order: cls.order, academicSession: cls.academicSession?._id || '' });
                        setShowClassModal(true);
                      }} />
                      <IconButton
                        icon={FiTrash2}
                        onClick={() => handleDeleteClass(cls._id)}
                        className="text-gray-400 hover:text-red-600"
                        title="Delete Class"
                      />
                    </div>

                    {/* Sections list */}
                    <div className="mt-4">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-xs font-semibold uppercase text-gray-400 tracking-wider">Sections</span>
                        <button
                          onClick={() => {
                            setEditingSection(null);
                            setSelectedClassForSection(cls);
                            setSectionForm({ name: '', capacity: 40, roomNumber: '' });
                            setShowSectionModal(true);
                          }}
                          className="text-xs font-medium text-primary-600 hover:text-primary-700 flex items-center"
                        >
                          <FiPlus className="w-3 h-3 mr-1" /> Add Section
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(cls.sections || []).length === 0 ? (
                          <span className="text-xs text-gray-400 italic">No sections configured</span>
                        ) : (
                          cls.sections.map((sec) => (
                            <div
                              key={sec._id}
                              className="group flex items-center space-x-2 px-3 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-xs font-medium text-gray-700 hover:border-primary-400 transition-colors"
                            >
                              <button type="button" title="Edit Section" className="flex items-center gap-1 text-primary-700"
                                onClick={() => {
                                  setEditingSection(sec);
                                  setSectionForm({ name: sec.name, capacity: sec.capacity, roomNumber: sec.roomNumber || '' });
                                  setSelectedClassForSection(cls);
                                  setShowSectionModal(true);
                                }}>
                                Sec {sec.name} <FiEdit2 className="h-3 w-3" />
                              </button>
                              <span className="text-gray-400 font-normal">({sec.capacity || 40})</span>
                              <button
                                onClick={() => handleDeleteSection(sec._id)}
                                className="text-gray-300 hover:text-red-500 transition-colors"
                                title="Remove Section"
                              >
                                &times;
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            {pages > 1 && (
              <nav aria-label="Class pages" className="flex items-center justify-end gap-4 text-sm">
                <Button variant="outline" disabled={page <= 1} onClick={() => setClassPage(page - 1)}>Previous</Button>
                <span>Page {page} of {pages}</span>
                <Button variant="outline" disabled={page >= pages} onClick={() => setClassPage(page + 1)}>Next</Button>
              </nav>
            )}
          </div>
        )}

        {/* Tab 2: Academic Sessions */}
        {activeTab === 'sessions' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <div>
                <h3 className="font-semibold text-gray-800">Academic Sessions</h3>
                <p className="text-sm text-gray-500">Manage school academic years, term timelines, and active sessions.</p>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  setEditingSession(null);
                  setSessionForm({ sessionName: '', startDate: '', endDate: '', isCurrent: sessions.length === 0 });
                  setShowSessionModal(true);
                }}
              >
                <FiPlus className="w-4 h-4 mr-2" /> Add Session
              </Button>
            </div>

            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Session Name</TableHeader>
                    <TableHeader>Start Date</TableHeader>
                    <TableHeader>End Date</TableHeader>
                    <TableHeader>Status</TableHeader>
                    <TableHeader className="text-right">Actions</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {sessions.length === 0 ? (
                    <TableEmpty colSpan={5} message="No academic sessions found" />
                  ) : (
                    sessions.map((sess) => (
                      <TableRow key={sess._id}>
                        <TableCell className="font-semibold text-gray-800">
                          {sess.sessionName}
                          {sess.isCurrent && (
                            <span className="ml-2 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
                              Active / Current
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{new Date(sess.startDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</TableCell>
                        <TableCell>{new Date(sess.endDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</TableCell>
                        <TableCell>
                          <StatusBadge status={sess.status || 'active'} />
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {!sess.isCurrent && !['completed', 'archived'].includes(sess.status) && (
                              <button type="button" disabled={savingSession} className="text-xs font-semibold text-primary-700" onClick={() => makeCurrent(sess)}>Make current</button>
                            )}
                            <IconButton icon={FiEdit2} title="Edit Session" onClick={() => {
                              setEditingSession(sess);
                              setSessionForm({ sessionName: sess.sessionName, startDate: dateInput(sess.startDate),
                                endDate: dateInput(sess.endDate), isCurrent: sess.isCurrent });
                              setShowSessionModal(true);
                            }} />
                            {!sess.isCurrent && (
                              <IconButton icon={FiTrash2} onClick={() => handleDeleteSession(sess._id)}
                                className="text-gray-400 hover:text-red-600" title="Delete Session" />
                            )}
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

        {/* Tab 3: Subjects */}
        {activeTab === 'subjects' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <div>
                <h3 className="font-semibold text-gray-800">Subject Master Catalog</h3>
                <p className="text-sm text-gray-500">Define theory, practical, and activity subjects across school classes.</p>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  setSubjectForm({ name: '', code: '', subjectType: 'theory', maxMarks: 100, passMarks: 33 });
                  setShowSubjectModal(true);
                }}
              >
                <FiPlus className="w-4 h-4 mr-2" /> Add Subject
              </Button>
            </div>

            <TableWrapper>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableHeader>Subject Code</TableHeader>
                    <TableHeader>Subject Name</TableHeader>
                    <TableHeader>Type</TableHeader>
                    <TableHeader>Max Marks</TableHeader>
                    <TableHeader>Pass Marks</TableHeader>
                    <TableHeader className="text-right">Actions</TableHeader>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {subjects.length === 0 ? (
                    <TableEmpty colSpan={6} message="No subjects configured yet" />
                  ) : (
                    subjects.map((sub) => (
                      <TableRow key={sub._id}>
                        <TableCell className="font-mono text-xs font-semibold text-primary-600">
                          {sub.code}
                        </TableCell>
                        <TableCell className="font-semibold text-gray-800">{sub.name}</TableCell>
                        <TableCell>
                          <span className="capitalize px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700">
                            {sub.subjectType}
                          </span>
                        </TableCell>
                        <TableCell>{sub.maxMarks || 100}</TableCell>
                        <TableCell>{sub.passMarks || 33}</TableCell>
                        <TableCell className="text-right">
                          <IconButton
                            icon={FiTrash2}
                            onClick={() => handleDeleteSubject(sub._id)}
                            className="text-gray-400 hover:text-red-600"
                            title="Delete Subject"
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableWrapper>
          </div>
        )}

        {/* Tab 4: Houses */}
        {activeTab === 'houses' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white p-4 rounded-lg shadow-sm border border-gray-100">
              <div>
                <h3 className="font-semibold text-gray-800">Student Houses</h3>
                <p className="text-sm text-gray-500">Configure school houses for sports, cultural activities, and student discipline.</p>
              </div>
              <Button
                variant="primary"
                onClick={() => {
                  setHouseForm({ name: '', code: '', color: '#3B82F6', motto: '' });
                  setShowHouseModal(true);
                }}
              >
                <FiPlus className="w-4 h-4 mr-2" /> Add House
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
              {houses.length === 0 ? (
                <div className="col-span-full bg-white p-12 text-center rounded-xl border border-gray-100">
                  <FiShield className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                  <p className="text-sm text-gray-500">No houses configured. Use quick seed to create standard houses.</p>
                </div>
              ) : (
                houses.map((house) => (
                  <div key={house._id} className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 relative overflow-hidden">
                    <div
                      className="absolute top-0 left-0 right-0 h-2"
                      style={{ backgroundColor: house.color || '#3B82F6' }}
                    />
                    <div className="flex justify-between items-start mt-1">
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                        {house.code}
                      </span>
                      <IconButton
                        icon={FiTrash2}
                        onClick={() => handleDeleteHouse(house._id)}
                        className="text-gray-400 hover:text-red-600"
                      />
                    </div>
                    <h4 className="text-lg font-bold text-gray-800 mt-2">{house.name}</h4>
                    {house.motto && (
                      <p className="text-xs text-gray-500 italic mt-1">"{house.motto}"</p>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Modal: Add Class */}
        {showClassModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-800 mb-4">{editingClass ? 'Edit School Class' : 'Add School Class'}</h3>
              <form onSubmit={handleCreateClass} className="space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Academic year
                  <select className="mt-1 w-full rounded-lg border px-3 py-2" value={classForm.academicSession || ''}
                    onChange={e => setClassForm({ ...classForm, academicSession: e.target.value })}>
                    <option value="">Use current year if available</option>
                    {sessions.map(item => <option key={item._id} value={item._id}>{item.sessionName}</option>)}
                  </select>
                </label>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Class Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Class 10, Nursery, LKG"
                    name="classForm-name" value={classForm.name}
                    onChange={(e) => setClassForm({ ...classForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Class Code</label>
                  <input
                    type="text"
                    placeholder="e.g. CLS-10"
                    name="classForm-code" value={classForm.code}
                    onChange={(e) => setClassForm({ ...classForm, code: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Display Order</label>
                  <input
                    type="number"
                    required min="0" step="1"
                    name="classForm-order" value={classForm.order}
                    onChange={(e) => setClassForm({ ...classForm, order: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex justify-end space-x-3 pt-3">
                  <Button variant="outline" type="button" onClick={() => setShowClassModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={savingDirectory}>
                    {editingClass ? 'Save Class' : 'Create Class'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Add Section */}
        {showSectionModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-800 mb-1">
                {editingSection ? 'Edit Section in' : 'Add Section to'} {selectedClassForSection?.name}
              </h3>
              <p className="text-xs text-gray-500 mb-4">Create section partition (e.g. A, B, C)</p>
              <form onSubmit={handleCreateSection} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Section Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. A, B, C"
                    name="sectionForm-name" value={sectionForm.name}
                    onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Capacity</label>
                  <input
                    type="number"
                    required min="1" step="1"
                    name="sectionForm-capacity" value={sectionForm.capacity}
                    onChange={(e) => setSectionForm({ ...sectionForm, capacity: Number(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Room Number (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Room 102"
                    name="sectionForm-roomNumber" value={sectionForm.roomNumber}
                    onChange={(e) => setSectionForm({ ...sectionForm, roomNumber: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex justify-end space-x-3 pt-3">
                  <Button variant="outline" type="button" onClick={() => setShowSectionModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={savingDirectory}>
                    {editingSection ? 'Save Section' : 'Add Section'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Add Session */}
        {showSessionModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-800 mb-4">{editingSession ? 'Edit Academic Session' : 'Create Academic Session'}</h3>
              <form onSubmit={handleSaveSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Session Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2025-2026"
                    name="sessionName" value={sessionForm.sessionName}
                    onChange={(e) => setSessionForm({ ...sessionForm, sessionName: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Start Date</label>
                    <input
                      type="date"
                      required
                      name="startDate" value={sessionForm.startDate}
                      onChange={(e) => setSessionForm({ ...sessionForm, startDate: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">End Date</label>
                    <input
                      type="date"
                      required
                      name="endDate" value={sessionForm.endDate}
                      onChange={(e) => setSessionForm({ ...sessionForm, endDate: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="isCurrent"
                    disabled={editingSession?.isCurrent || sessions.length === 0}
                    checked={sessionForm.isCurrent}
                    onChange={(e) => setSessionForm({ ...sessionForm, isCurrent: e.target.checked })}
                    className="rounded text-primary-600 focus:ring-primary-500"
                  />
                  <label htmlFor="isCurrent" className="text-sm font-medium text-gray-700">
                    Set as Current / Active Academic Session
                  </label>
                </div>
                <div className="flex justify-end space-x-3 pt-3">
                  <Button variant="outline" type="button" onClick={() => setShowSessionModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={savingSession}>
                    {savingSession ? 'Saving…' : editingSession ? 'Save Session' : 'Create Session'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Add Subject */}
        {showSubjectModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Add Subject</h3>
              <form onSubmit={handleCreateSubject} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Subject Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Mathematics, Science"
                    value={subjectForm.name}
                    onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Subject Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. MATH-CORE"
                    value={subjectForm.code}
                    onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Type</label>
                  <select
                    value={subjectForm.subjectType}
                    onChange={(e) => setSubjectForm({ ...subjectForm, subjectType: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="theory">Theory</option>
                    <option value="practical">Practical</option>
                    <option value="both">Theory + Practical</option>
                    <option value="activity">Activity / Sports</option>
                    <option value="language">Language</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Max Marks</label>
                    <input
                      type="number"
                      value={subjectForm.maxMarks}
                      onChange={(e) => setSubjectForm({ ...subjectForm, maxMarks: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Pass Marks</label>
                    <input
                      type="number"
                      value={subjectForm.passMarks}
                      onChange={(e) => setSubjectForm({ ...subjectForm, passMarks: Number(e.target.value) })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                    />
                  </div>
                </div>
                <div className="flex justify-end space-x-3 pt-3">
                  <Button variant="outline" type="button" onClick={() => setShowSubjectModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit">
                    Create Subject
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Add House */}
        {showHouseModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
              <h3 className="text-lg font-bold text-gray-800 mb-4">Add Student House</h3>
              <form onSubmit={handleCreateHouse} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">House Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Red House - Shivaji"
                    value={houseForm.name}
                    onChange={(e) => setHouseForm({ ...houseForm, name: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">House Code</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. RED"
                      value={houseForm.code}
                      onChange={(e) => setHouseForm({ ...houseForm, code: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Theme Color</label>
                    <input
                      type="color"
                      value={houseForm.color}
                      onChange={(e) => setHouseForm({ ...houseForm, color: e.target.value })}
                      className="w-full h-10 border border-gray-300 rounded-lg p-1"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 uppercase mb-1">Motto</label>
                  <input
                    type="text"
                    placeholder="e.g. Courage and Honor"
                    value={houseForm.motto}
                    onChange={(e) => setHouseForm({ ...houseForm, motto: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div className="flex justify-end space-x-3 pt-3">
                  <Button variant="outline" type="button" onClick={() => setShowHouseModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit">
                    Create House
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}
    </div>
  );
};

export default AcademicSetup;
