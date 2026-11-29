import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SubNavTabs from '../../components/SubNavTabs';
import {
  FiActivity, FiAlertTriangle, FiPlus, FiHeart, FiPhone, FiCheck, FiCheckCircle, FiSearch, FiUser
} from 'react-icons/fi';
import clinicApi from '../../api/clinicApi';
import studentApi from '../../api/studentApi';
import {
  Button, TableWrapper, Table, TableHead, TableBody, TableRow, TableHeader, TableCell, TableEmpty,
  StatusBadge, StatCard
} from '../../components/ui';

const SchoolClinic = () => {
  const [activeTab, setActiveTab] = useState('visits');
  const [loading, setLoading] = useState(true);
  const [visits, setVisits] = useState([]);
  const [healthAlerts, setHealthAlerts] = useState([]);
  const [students, setStudents] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  // New Visit Modal
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    visitorType: 'student',
    student: '',
    visitorName: '',
    symptoms: 'Mild Fever & Headache',
    temperature: '99.2 °F',
    bloodPressure: '110/70',
    pulseRate: '78 bpm',
    firstAidGiven: 'Rest on infirmary bed for 30 minutes, cold compress applied.',
    medicationAdministered: 'Paracetamol 250mg with water',
    sentHome: false,
    parentsNotified: false,
    status: 'discharged',
    doctorNotes: 'Student stabilized and returned to class.'
  });

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [visitRes, alertRes, studRes] = await Promise.all([
        clinicApi.getVisits(),
        clinicApi.getHealthAlerts(),
        studentApi.getAllStudents({ limit: 100 })
      ]);
      setVisits(visitRes.data?.data || []);
      setHealthAlerts(alertRes.data?.data || []);
      setStudents(studRes.data?.data || []);
      if (studRes.data?.data?.length > 0 && !form.student) {
        setForm(prev => ({ ...prev, student: studRes.data.data[0]._id }));
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to load clinic data');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateVisit = async (e) => {
    e.preventDefault();
    try {
      await clinicApi.createVisit(form);
      toast.success('Clinic visit recorded successfully');
      setShowModal(false);
      setForm({
        visitorType: 'student',
        student: students[0]?._id || '',
        visitorName: '',
        symptoms: '',
        temperature: '',
        bloodPressure: '',
        pulseRate: '',
        firstAidGiven: '',
        medicationAdministered: '',
        sentHome: false,
        parentsNotified: false,
        status: 'discharged',
        doctorNotes: ''
      });
      loadData();
    } catch (err) {
      console.error(err);
      toast.error(err.response?.data?.message || 'Failed to record visit');
    }
  };

  const handleDischarge = async (id, status) => {
    try {
      await clinicApi.updateVisit(id, { status });
      toast.success(`Visit marked as ${status.replace('_', ' ')}`);
      loadData();
    } catch (err) {
      toast.error('Failed to update status');
    }
  };

  const underObservationCount = visits.filter(v => v.status === 'under_observation').length;
  const sentHomeCount = visits.filter(v => v.sentHome || v.status === 'sent_home').length;

  return (
    <Layout>
      <PageHeader
        title="School Clinic & Infirmary Health Center"
        subtitle="Daily infirmary visits, student health alerts, chronic allergy tracking, first-aid logs, and parental medical notifications."
        actions={
          <Button
            variant="primary"
            onClick={() => setShowModal(true)}
            className="flex items-center space-x-2"
          >
            <FiPlus className="w-4 h-4" />
            <span>Log Clinic Visit</span>
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard title="Total Clinic Visits" tone="info" icon={FiActivity} value={visits.length} />
        <StatCard title="Under Observation" tone="warning" icon={FiHeart} value={underObservationCount} />
        <StatCard title="Medical Alerts / Allergies" tone="danger" icon={FiAlertTriangle} value={healthAlerts.length} />
        <StatCard title="Sent Home" tone="purple" icon={FiCheckCircle} value={sentHomeCount} />
      </div>

      <SubNavTabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'visits', label: 'Infirmary Visits', icon: FiActivity, badge: visits.length },
          { id: 'alerts', label: 'Critical Health Alerts', icon: FiAlertTriangle, badge: healthAlerts.length },
          { id: 'sent_home', label: 'Sent Home Records', icon: FiCheckCircle, badge: sentHomeCount }
        ]}
      />

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs mb-6 flex justify-between items-center gap-3">
        <div className="text-xs text-slate-500">
          Infirmary records are monitored by the school medical team. All parental notifications are logged.
        </div>
        <Button
          variant="primary"
          onClick={() => setShowModal(true)}
          className="flex items-center space-x-2 text-sm"
        >
          <FiPlus className="w-4 h-4" />
          <span>Log Clinic Visit</span>
        </Button>
      </div>

      {/* Tab 1: Visits */}
      {activeTab === 'visits' && (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Patient / Student</TableHeader>
                <TableHeader>Date & Time</TableHeader>
                <TableHeader>Symptoms / Complaints</TableHeader>
                <TableHeader>Vitals</TableHeader>
                <TableHeader>Treatment & First Aid</TableHeader>
                <TableHeader>Status</TableHeader>
                <TableHeader>Actions</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center text-sm text-slate-400">
                    Loading clinic visits...
                  </TableCell>
                </TableRow>
              ) : visits.length === 0 ? (
                <TableEmpty colSpan={7} message="No clinic visits recorded yet." />
              ) : (
                visits.map(v => (
                  <TableRow key={v._id}>
                    <TableCell>
                      {v.visitorType === 'student' && v.student ? (
                        <div>
                          <span className="font-semibold text-slate-900 block">
                            {v.student.personalInfo?.firstName} {v.student.personalInfo?.lastName}
                          </span>
                          <span className="text-xs font-mono text-slate-400">
                            ID: {v.student.studentId} • Class: {v.student.currentClass?.name || 'K-12'}
                          </span>
                        </div>
                      ) : (
                        <span className="font-semibold text-slate-800">
                          {v.visitorName || 'Staff Member'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono text-slate-500">
                      {new Date(v.visitDate).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-slate-700">
                      {v.symptoms || 'General Checkup'}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {v.temperature && <span className="block text-red-600 font-semibold">{v.temperature}</span>}
                      {v.bloodPressure && <span className="block text-slate-500">BP: {v.bloodPressure}</span>}
                    </TableCell>
                    <TableCell className="text-xs text-slate-600 max-w-xs truncate">
                      {v.firstAidGiven || v.medicationAdministered || 'First-aid applied'}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={
                          v.status === 'discharged' ? 'success' :
                          v.status === 'under_observation' ? 'warning' :
                          v.status === 'sent_home' ? 'danger' : 'info'
                        }
                        text={v.status?.replace('_', ' ').toUpperCase()}
                      />
                    </TableCell>
                    <TableCell>
                      {v.status === 'under_observation' && (
                        <div className="flex items-center space-x-1">
                          <button
                            onClick={() => handleDischarge(v._id, 'discharged')}
                            className="text-xs px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded font-semibold"
                          >
                            Discharge
                          </button>
                          <button
                            onClick={() => handleDischarge(v._id, 'sent_home')}
                            className="text-xs px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 rounded font-semibold"
                          >
                            Send Home
                          </button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableWrapper>
      )}

      {/* Tab 2: Health Alerts & Allergies */}
      {activeTab === 'alerts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {healthAlerts.length === 0 ? (
            <div className="col-span-3 p-12 text-center bg-white rounded-xl border border-dashed border-slate-300 text-slate-500">
              No critical student allergies or medical conditions registered.
            </div>
          ) : (
            healthAlerts.map(s => (
              <div key={s._id} className="p-4 bg-white rounded-xl border border-red-200 shadow-xs">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-bold text-slate-900">
                      {s.personalInfo?.firstName} {s.personalInfo?.lastName}
                    </h4>
                    <span className="text-xs font-mono text-slate-400">
                      ID: {s.studentId} • Class {s.currentClass?.name || 'Class'}
                    </span>
                  </div>
                  {s.medicalProfile?.bloodGroup && (
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 font-bold font-mono text-xs rounded">
                      {s.medicalProfile.bloodGroup}
                    </span>
                  )}
                </div>

                <div className="space-y-2 mt-3 pt-2 border-t text-xs">
                  {s.medicalProfile?.allergies?.length > 0 && (
                    <div>
                      <span className="font-bold text-red-600 block mb-0.5">Known Allergies:</span>
                      <div className="flex flex-wrap gap-1">
                        {s.medicalProfile.allergies.map((a, i) => (
                          <span key={i} className="px-1.5 py-0.5 bg-red-50 text-red-700 rounded border border-red-200">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {s.medicalProfile?.chronicConditions?.length > 0 && (
                    <div>
                      <span className="font-bold text-amber-700 block mb-0.5">Chronic Conditions:</span>
                      <p className="text-slate-600">{s.medicalProfile.chronicConditions.join(', ')}</p>
                    </div>
                  )}

                  {s.medicalProfile?.familyDoctor?.name && (
                    <div className="pt-1 text-[11px] text-slate-400">
                      Emergency Doctor: {s.medicalProfile.familyDoctor.name} ({s.medicalProfile.familyDoctor.phone || 'Phone'})
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 3: Sent Home */}
      {activeTab === 'sent_home' && (
        <TableWrapper>
          <Table>
            <TableHead>
              <TableRow>
                <TableHeader>Student</TableHeader>
                <TableHeader>Date Sent Home</TableHeader>
                <TableHeader>Symptoms</TableHeader>
                <TableHeader>Parents Notified</TableHeader>
                <TableHeader>Doctor Notes</TableHeader>
              </TableRow>
            </TableHead>
            <TableBody>
              {visits.filter(v => v.sentHome || v.status === 'sent_home').length === 0 ? (
                <TableEmpty colSpan={5} message="No students currently recorded as sent home." />
              ) : (
                visits.filter(v => v.sentHome || v.status === 'sent_home').map(v => (
                  <TableRow key={v._id}>
                    <TableCell className="font-bold text-slate-900">
                      {v.student?.personalInfo?.firstName} {v.student?.personalInfo?.lastName}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {new Date(v.visitDate).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-xs text-red-600 font-medium">
                      {v.symptoms}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={v.parentsNotified ? 'success' : 'warning'}
                        text={v.parentsNotified ? 'NOTIFIED' : 'PENDING'}
                      />
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      {v.doctorNotes || 'Sent home under guardian care'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableWrapper>
      )}

      {/* MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl border border-gray-200 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold text-gray-900 mb-4">
              Log Clinic Visit & First-Aid
            </h3>
            <form onSubmit={handleCreateVisit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Visitor Category
                  </label>
                  <select
                    value={form.visitorType}
                    onChange={(e) => setForm({ ...form, visitorType: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                  >
                    <option value="student">Student</option>
                    <option value="staff">Staff Member</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Select Student
                  </label>
                  <select
                    value={form.student}
                    onChange={(e) => setForm({ ...form, student: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                    required={form.visitorType === 'student'}
                  >
                    {students.map(s => (
                      <option key={s._id} value={s._id}>
                        {s.personalInfo?.firstName} {s.personalInfo?.lastName} ({s.studentId})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Symptoms & Primary Complaints
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dizziness, stomach ache during sports class"
                  value={form.symptoms}
                  onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Body Temp
                  </label>
                  <input
                    type="text"
                    placeholder="99.4 °F"
                    value={form.temperature}
                    onChange={(e) => setForm({ ...form, temperature: e.target.value })}
                    className="w-full px-2.5 py-2 border rounded-lg text-xs bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Blood Pressure
                  </label>
                  <input
                    type="text"
                    placeholder="120/80"
                    value={form.bloodPressure}
                    onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })}
                    className="w-full px-2.5 py-2 border rounded-lg text-xs bg-slate-50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Pulse Rate
                  </label>
                  <input
                    type="text"
                    placeholder="76 bpm"
                    value={form.pulseRate}
                    onChange={(e) => setForm({ ...form, pulseRate: e.target.value })}
                    className="w-full px-2.5 py-2 border rounded-lg text-xs bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  First Aid / Medication Administered
                </label>
                <input
                  type="text"
                  placeholder="e.g. Antiseptic dressing on bruised knee, oral rehydration"
                  value={form.firstAidGiven}
                  onChange={(e) => setForm({ ...form, firstAidGiven: e.target.value })}
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-slate-50"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center space-x-2 pt-2">
                  <input
                    type="checkbox"
                    id="sentHomeCheck"
                    checked={form.sentHome}
                    onChange={(e) => setForm({ ...form, sentHome: e.target.checked })}
                    className="w-4 h-4 text-primary-600 rounded"
                  />
                  <label htmlFor="sentHomeCheck" className="text-xs font-medium text-slate-700">
                    Send Student Home
                  </label>
                </div>
                <div className="flex items-center space-x-2 pt-2">
                  <input
                    type="checkbox"
                    id="parentNotifiedCheck"
                    checked={form.parentsNotified}
                    onChange={(e) => setForm({ ...form, parentsNotified: e.target.checked })}
                    className="w-4 h-4 text-primary-600 rounded"
                  />
                  <label htmlFor="parentNotifiedCheck" className="text-xs font-medium text-slate-700">
                    Parents Notified by Phone
                  </label>
                </div>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save Visit Record
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default SchoolClinic;
