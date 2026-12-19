import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../../api/axios';
import { Button, Modal } from '../../components/ui';

const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
const header = 'firstName,lastName,email,mobile,admissionNumber,rollNumber';
const options = rows => rows.map(r => <option key={r._id} value={r._id}>{r.name || r.sessionName}</option>);

// One physical line per student. Support quoted commas and escaped double quotes.
function parse(text) {
  const lines = text.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  if (lines.shift()?.trim() !== header || !lines.length || lines.length > 50) {
    throw new Error('Use the CSV template with 1–50 rows, one student per line.');
  }
  return lines.map((line, i) => {
    const values = [];
    let offset = 0;
    // Split only on commas outside a quoted field.
    const item = /("(?:[^"]|"")*"|[^",\r\n]*)(,|$)/y;
    while (offset <= line.length) {
      item.lastIndex = offset;
      const match = item.exec(line);
      if (!match) throw new Error('Invalid quotes on row ' + (i + 2));
      values.push(match[1].replace(/^"|"$/g, '').replaceAll('""', '"').trim());
      if (!match[2]) break;
      offset = item.lastIndex;
    }
    if (values.length !== 6) throw new Error('Expected six columns on row ' + (i + 2));
    return Object.fromEntries(header.split(',').map((key, index) => [key, values[index]]));
  });
}

export function StudentImport({ classes, years, onClose, onSaved, campuses, global }) {
  const [school, setSchool] = useState('');
  const [year, setYear] = useState('');
  const [grade, setGrade] = useState('');
  const [section, setSection] = useState('');
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const here = row => !global || (row.franchise?._id || row.franchise) === school;
  const sections = classes.find(c => c._id === grade)?.sections || [];
  async function selectFile(event) {
    setRows([]); setMessage(''); setBusy(true);
    try {
      const file = event.target.files[0];
      if (file?.size > 100000) throw new Error('Select a CSV under 100 KB.');
      if (file) setRows(parse(await file.text()));
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true); setMessage('');
    try {
      const { data } = await api.post('/students/import', {
        franchise: school || undefined, academicSession: year, schoolClass: grade, section, rows, preview: !preview
      });
      if (!preview) setPreview(data.data);
      else { setSaved(data.data); onSaved(); }
    } catch (error) { setMessage(error.response?.data?.message || 'Import could not be verified. Check the register before retrying.'); }
    finally { setBusy(false); }
  }
  return <Modal open onClose={() => !busy && onClose()} title={saved ? 'Students imported' : 'Import students'} size="xl">
    <form className="space-y-4 text-sm text-slate-800" onSubmit={submit}>
      {!saved && <fieldset disabled={busy} className="space-y-3" onChange={() => setPreview(null)}>
        <p>Choose one class and upload up to 50 students. First name, last name and email are required. Leave optional cells empty.</p>
        <a className="font-semibold text-primary-700 underline" download="students.csv" href={'data:text/csv;charset=utf-8,' + encodeURIComponent(header + '\r\n')}>Download CSV template</a>
        {global && <label>School<select className={field} required value={school} onChange={e => {
          setSchool(e.target.value); setYear(''); setGrade(''); setSection('');
        }}><option value="">Select school</option>{options(campuses)}</select></label>}
        <div className="grid gap-3 sm:grid-cols-3">
          <label>Import year<select required className={field} value={year} onChange={e => setYear(e.target.value)}>
            <option value="">Select year</option>{options(years.filter(y => here(y) && !['completed', 'archived'].includes(y.status)))}</select></label>
          <label>Import class<select required className={field} value={grade} onChange={e => { setGrade(e.target.value); setSection(''); }}>
            <option value="">Select class</option>{options(classes.filter(c => here(c) && c.isActive))}</select></label>
          {!!sections.length && <label>Import section<select required className={field} value={section} onChange={e => setSection(e.target.value)}>
            <option value="">Select section</option>{options(sections)}</select></label>}
        </div>
        <input type="file" aria-label="Student CSV" accept=".csv,text/csv" required onChange={selectFile} />
      </fieldset>}
      {message && <p role="alert" className="text-red-700">{message}</p>}
      {saved && <p>Store these temporary passwords securely. They appear only once.</p>}
      {preview && <div className="max-h-72 overflow-auto">
        <p>{saved ? saved.length + ' students enrolled' : preview.length + ' checked · no records saved yet'}</p>
        {(saved || preview).map(row => <div key={row.email} className="grid gap-2 break-words border-t py-2 sm:grid-cols-3">
          <div>{row.name} · {row.rollNumber}</div><span>{row.email}</span>
          {saved && <div>{row.admissionNumber}<br /><code>{row.temporaryPassword}</code></div>}
        </div>)}
      </div>}
      {saved ? <Button type="button" onClick={onClose}>Done</Button>
        : <Button disabled={busy || !rows.length} type="submit">{busy ? 'Checking…' : preview ? 'Confirm import' : 'Preview import'}</Button>}
    </form>
  </Modal>;
}

export function StudentRecord({ id, onClose, onSaved, canExit }) {
  const [record, setRecord] = useState(null);
  const [action, setAction] = useState('');
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const path = '/students/' + id;
  useEffect(() => {
    let active = true;
    api.get(path + '/lifecycle').then(({ data }) => { if (active) setRecord(data.data); })
      .catch(() => { toast.error('Could not load the student record.'); onClose(); });
    return () => { active = false; };
  }, [path, revision]);
  async function submit(event) {
    event.preventDefault();
    if (!window.confirm('Close this enrollment and disable the student login? Fee records will be retained.')) return;
    setBusy(true);
    try {
      const body = Object.fromEntries(new FormData(event.currentTarget));
      await api.post(path + (action === 'alumni' ? '/alumni' : '/transfer'), {
        ...body, actionType: action, version: record.student.updatedAt
      });
      setRecord(null); setAction(''); setRevision(r => r + 1); onSaved();
      toast.success('Enrollment closed.');
    } catch (error) { toast.error(error.response?.data?.message || 'Could not close the enrollment.'); }
    finally { setBusy(false); }
  }
  const student = record?.student;
  return <Modal open title="Enrollment history" size="lg" onClose={() => !busy && onClose()}>
    {!record ? <p>Loading records…</p> : <div className="space-y-4 text-sm text-slate-800">
      <p><strong>{student.user?.name}</strong> · {student.admissionNumber} · {student.status}</p>
      {record.enrollments.map(e => <div key={e._id} className="border-t pt-2">
        <strong>{e.academicSession?.sessionName}</strong> · {e.schoolClass?.name} {e.section?.name} · Roll {e.rollNumber || '—'} · {e.status}
        {e.promotedTo?.academicSession && <p>→ {e.promotedTo.academicSession.sessionName} · {e.promotedTo.schoolClass?.name} {e.promotedTo.section?.name}</p>}
        {e.resultSummary?.maxMarks > 0 && <p>{e.resultSummary.percentage}% · {e.resultSummary.academicStatus}</p>}
        {e.remarks && <p>{e.remarks}</p>}
      </div>)}
      {record.transferHistory.map(t => <p key={t._id}>{new Date(t.transferDate).toLocaleDateString()} · {t.targetSchool} · {t.tcNumber} · {t.reason}</p>)}
      <p>Outstanding fees · ₹{record.feeObligations.filter(f => !['cancelled', 'waived'].includes(f.status))
        .reduce((sum, f) => sum + f.amountPending, 0).toLocaleString('en-IN')}</p>
      {canExit && ['active', 'suspended', 'inactive'].includes(student.status) && !!student.schoolClass && <form className="space-y-3 border-t pt-3" onSubmit={submit}>
        <label>Close enrollment<select className={field} value={action} onChange={e => setAction(e.target.value)}>
          <option value="">Choose an action</option><option value="transferred">Transfer out</option>
          <option value="withdrawn">Withdraw</option><option value="alumni">Graduate to alumni</option>
        </select></label>
        {action && <fieldset key={action} disabled={busy} className="space-y-3">
          {action === 'alumni' ? <label>Graduation year<input required pattern="[0-9]{4}" name="graduationYear" className={field} /></label> : <>
            {action === 'transferred' && <label>Destination school<input required name="targetSchool" className={field} /></label>}
            <label>TC number<input required={action === 'transferred'} name="tcNumber" className={field} /></label>
            <label>Reason<input required name="reason" className={field} /></label>
          </>}
          <label>Remarks<input maxLength={500} name="remarks" className={field} /></label>
          <p>This action is final. The student login will be disabled. The school keeps the records.</p>
          <Button type="submit" variant="danger">Confirm exit</Button>
        </fieldset>}
      </form>}
    </div>}
  </Modal>;
}
