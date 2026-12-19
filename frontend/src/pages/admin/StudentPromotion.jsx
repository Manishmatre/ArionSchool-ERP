import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiLayers } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { getAllCampuses } from '../../api/campusApi';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import { Button } from '../../components/ui';
import Pagination from '../../components/Pagination';

const input = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
const panel = 'rounded-xl border border-slate-200 bg-white p-4 space-y-4';
const decisions = { promoted: 'Promote', detained: 'Repeat class', compartment: 'Await re-exam', graduated: 'Graduate', withdrawn: 'Withdraw' };
const problem = error => toast.error(error.response?.data?.message || 'Could not load the academic records.');
const options = rows => rows?.map(row => <option key={row._id} value={row._id}>{row.name || row.sessionName}</option>);
const result = r => r?.maxMarks ? r.totalMarks + '/' + r.maxMarks + ' · ' + r.percentage + '% ' + (r.grade || '') + ' · ' + r.academicStatus : 'No published marks';

function BatchHistory({ franchise, revision }) {
  const [page, setPage] = useState(1);
  const [log, setLog] = useState({ data: [], total: 0 });
  useEffect(() => {
    let active = true;
    api.get('/promotions/history', { params: { franchise, page } }).then(({ data }) => {
      if (active) setLog(data);
    }).catch(problem);
    return () => { active = false; };
  }, [franchise, page, revision]);
  return <section className={panel}>
    <h2 className="font-semibold">Promotion history ({log.total})</h2>
    {log.data.map(batch => <details key={batch._id} className="border-t pt-3 text-sm">
      <summary className="cursor-pointer font-medium">{batch.previousSession?.sessionName} → {batch.nextSession?.sessionName}
        {' · '}{batch.fromClass?.name} · {batch.totalStudents} students · {new Date(batch.createdAt).toLocaleString()} · {batch.promotedBy?.name}</summary>
      <p className="my-2 text-xs text-slate-500">{batch.batchNumber} · {batch.status}</p>
      {batch.details.map(d => <div className="grid gap-2 border-t py-2 sm:grid-cols-4" key={d.student}>
        <span>{d.studentName} · {d.fromSection?.name} {d.fromRollNumber}</span>
        <span>{result(d.resultMarks)}</span>
        <span>{d.decision} {d.toClass?.name} {d.toSection?.name} {d.toRollNumber}</span>
        <span className="break-words">{d.remarks}</span>
      </div>)}
    </details>)}
    {log.total > 10 && <Pagination showItemsPerPage={false} currentPage={page} totalPages={Math.ceil(log.total / 10)} totalItems={log.total}
      itemsPerPage={10} onPageChange={setPage} />}
  </section>;
}

function Progression({ franchise }) {
  const [years, setYears] = useState([]);
  const [classes, setClasses] = useState([]);
  const [year, setYear] = useState('');
  const [from, setFrom] = useState('');
  const [section, setSection] = useState('');
  const [target, setTarget] = useState('');
  const [rows, setRows] = useState(null);
  const [changes, setChanges] = useState({});
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const previous = years.find(y => y._id === year);
  const next = previous && years.find(y => y.startDate > previous.endDate);
  const source = classes.find(c => c._id === from);
  const destination = classes.find(c => c._id === target);
  const pair = { previousSessionId: year, nextSessionId: next?._id, franchise };
  const reset = () => { setRows(null); setPage(1); setChanges({}); setQuery(''); };

  useEffect(() => {
    let active = true;
    const config = { params: { franchise } };
    Promise.all([api.get('/academics/sessions', config), api.get('/academics/classes', config)]).then(([y, c]) => {
      if (!active) return;
      const open = y.data.data.filter(item => !['archived', 'completed'].includes(item.status)).sort((a, b) => a.startDate.localeCompare(b.startDate));
      setYears(open);
      setYear(current => open.some(i => i._id === current) ? current : (open.find(i => i.isCurrent) || open[0])?._id || '');
      setClasses(c.data.data.filter(item => item.isActive));
    }).catch(problem);
    return () => { active = false; };
  }, [franchise, revision]);

  useEffect(() => {
    let active = true;
    setStatus(null);
    if (next) api.get('/promotions/rollover', { params: pair }).then(({ data }) => {
      if (active) setStatus(data.data);
    }).catch(problem);
    return () => { active = false; };
  }, [year, next?._id, franchise, revision]);

  async function load() {
    setBusy(true);
    try {
      const { data } = await api.get('/promotions/eligible-students', {
        params: { franchise, classId: from, sessionId: year, sectionId: section || undefined }
      });
      reset();
      setRows(data.data);
    } catch (error) { problem(error); }
    finally { setBusy(false); }
  }

  function choose(row, decision) {
    const cls = decision === 'detained' ? source : destination;
    return { decision, studentId: row._id, version: row.version,
      targetSectionId: decision === 'detained' ? row.section || '' : cls?.sections?.length === 1 ? cls.sections[0]._id : '',
      rollNumber: row.rollNumber || '', remarks: '' };
  }
  const selected = Object.values(changes).filter(i => i.decision);
  const filtered = (rows || []).filter(r => [r.studentName, r.admissionNumber, r.rollNumber, r.enrollmentNumber]
    .join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const visible = filtered.slice((page - 1) * 20, page * 20);
  function bulk(decision) {
    setChanges({ ...changes, ...Object.fromEntries(visible.map(r => [r._id, choose(r, decision)])) });
  }
  async function submit(event) {
    event.preventDefault();
    if (selected.length > 100) return toast.error('Process up to 100 students at once.');
    const promotions = selected.map(i => ({ ...i, targetClassId: i.decision === 'promoted' ? target : undefined }));
    for (const item of promotions) {
      if (item.decision === 'promoted' && !target) return toast.error('Choose the promotion class.');
      const cls = item.decision === 'promoted' ? destination : item.decision === 'detained' ? source : null;
      if (cls?.sections.length && !item.targetSectionId) return toast.error('Choose a section for every selected student.');
    }
    const counts = Object.entries(decisions).map(([d, label]) => {
      const n = selected.filter(i => i.decision === d).length;
      return n ? label + ' ' + n : null;
    }).filter(Boolean).join(', ');
    if (!window.confirm(counts + '. Save these decisions for ' + next.sessionName + '? Graduating or withdrawing disables student access.')) return;
    setBusy(true);
    try {
      await api.post('/promotions/process-batch', { ...pair, fromClassId: from, fromSectionId: section, promotions });
      toast.success('Decisions saved. Check promotion history below.');
      reset();
      setRevision(n => n + 1);
    } catch (error) { problem(error); }
    finally { setBusy(false); }
  }
  async function closeYear() {
    if (!window.confirm('Permanently close ' + previous.sessionName + ' and make ' + next.sessionName + ' current?')) return;
    setBusy(true);
    try {
      await api.post('/promotions/rollover', pair);
      toast.success(next.sessionName + ' is now current.');
      reset();
      setStatus(null);
      setYear('');
      setYears([]);
      setRevision(n => n + 1);
    } catch (error) { problem(error); }
    finally { setBusy(false); }
  }
  return <>
    <form onSubmit={submit} className={panel}>
      <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <label>Source year<select className={input} value={year} onChange={e => { reset(); setYear(e.target.value); }}>
          {options(years)}
        </select></label>
        <label>Source class<select className={input} value={from} onChange={e => {
          reset(); setFrom(e.target.value); setSection(''); setTarget('');
        }}><option value="">Choose class</option>{options(classes)}</select></label>
        <label>Source section<select className={input} value={section} onChange={e => { reset(); setSection(e.target.value); }}>
          <option value="">All sections</option>{options(source?.sections)}
        </select></label>
        <label>Promotion class<select className={input} value={target} onChange={e => {
          setTarget(e.target.value);
          setChanges(previous => Object.fromEntries(Object.entries(previous).map(([key, item]) =>
            [key, item.decision === 'promoted' ? { ...item, targetSectionId: '' } : item])));
        }}><option value="">Choose for promotions</option>{options(classes.filter(c => c._id !== from && c.order >= source?.order))}</select></label>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p>{next ? 'Next year · ' + next.sessionName : 'Add the next academic year in Academic Setup to continue.'}</p>
        <Button type="button" disabled={busy || !next || !source} onClick={load}>Load roster</Button>
      </div>
      {rows && <fieldset disabled={busy} className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <input className={input + ' max-w-xs'} placeholder="Search name, admission or roll" value={query}
            onChange={e => { setQuery(e.target.value); setPage(1); }} />
          <Button variant="secondary" type="button" disabled={!target || !visible.length} onClick={() => bulk('promoted')}>Promote this page</Button>
          <Button variant="secondary" type="button" disabled={!visible.length} onClick={() => bulk('detained')}>Repeat this page</Button>
          <Button variant="ghost" type="button" onClick={() => setChanges({})}>Clear all</Button>
        </div>
        <p className="text-xs text-slate-600">Review published marks before deciding. Students awaiting a re-exam remain in their current class.</p>
        {!visible.length && <p>No matching active enrollments.</p>}
        {visible.map(row => {
          const draft = changes[row._id] || {};
          const cls = draft.decision === 'promoted' ? destination : draft.decision === 'detained' ? source : null;
          const update = patch => setChanges(prev => ({ ...prev, [row._id]: { ...draft, ...patch } }));
          return <div className="grid gap-3 border-t py-3 md:grid-cols-2 xl:grid-cols-4 items-center" key={row._id}>
            <div><strong>{row.studentName}</strong><p className="text-xs">{row.admissionNumber} · {source.sections.find(s => s._id === row.section)?.name} {row.rollNumber}</p>
              <p className="text-xs text-slate-600">{result(row.resultSummary)}</p>{row.deferred && <span className="text-amber-700">Awaiting re-exam</span>}</div>
            <select className={input} aria-label={'Decision for ' + row.studentName} value={draft.decision || ''}
              onChange={e => update(choose(row, e.target.value))}>
              <option value="">No change</option>
              {Object.entries(decisions).map(([key, text]) => <option key={key} value={key} disabled={key === 'compartment' && row.deferred}>{text}</option>)}
            </select>
            {cls && <div className="flex gap-2">
              {!!cls.sections.length && <select aria-label={'Next section for ' + row.studentName} className={input}
                value={draft.targetSectionId} onChange={e => update({ targetSectionId: e.target.value })}>
                <option value="">Section</option>{options(cls.sections)}</select>}
              <input aria-label={'Next roll for ' + row.studentName} placeholder="Next roll" className={input} maxLength={40}
                value={draft.rollNumber} onChange={e => update({ rollNumber: e.target.value })} />
            </div>}
            {draft.decision && <input placeholder="Remarks" aria-label={'Remarks for ' + row.studentName} maxLength={500}
              className={input} value={draft.remarks} onChange={e => update({ remarks: e.target.value })} />}
          </div>;
        })}
        {filtered.length > 20 && <Pagination showItemsPerPage={false} currentPage={page} totalPages={Math.ceil(filtered.length / 20)}
          totalItems={filtered.length} itemsPerPage={20} onPageChange={setPage} />}
        <Button disabled={!selected.length} type="submit">Save decisions ({selected.length})</Button>
      </fieldset>}
    </form>
    {status && next && <section className={panel}>
      <h2 className="font-semibold">Close academic year</h2>
      <p>{status.remaining} unresolved across all classes · {status.paused} inactive or suspended. Resolve these records before closing.</p>
      <Button disabled={busy || status.remaining !== 0 || !(previous.isCurrent || next.isCurrent)} onClick={closeYear}>
        Close {previous.sessionName} and start {next.sessionName}
      </Button>
    </section>}
    <BatchHistory key={revision} franchise={franchise} revision={revision} />
  </>;
}

export default function StudentPromotion() {
  const { user } = useAuth();
  const global = user.role === 'super_admin';
  const [schools, setSchools] = useState([]);
  const [school, setSchool] = useState('');
  useEffect(() => {
    if (global) getAllCampuses().then(r => setSchools(r.data || [])).catch(problem);
  }, [global]);
  return <Layout><div className="space-y-4 text-sm text-slate-800">
    <PageHeader title="Student Promotion & Rollover" icon={FiLayers} subtitle="Review results, assign next year’s classes and close the academic year." />
    {global && <label>School<select className={input} value={school} onChange={e => setSchool(e.target.value)}>
      <option value="">Choose school</option>{options(schools)}</select></label>}
    {(!global || school) && <Progression key={school} franchise={school || undefined} />}
  </div></Layout>;
}
