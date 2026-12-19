import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { getAllCampuses } from '../../api/campusApi';
import api from '../../api/axios';
import Pagination from '../../components/Pagination';
import { Button, Modal } from '../../components/ui';

const url = '/admissions/enquiries';
const field = 'w-full rounded-lg border border-slate-300 bg-white p-2 text-sm text-slate-900';
const statuses = ['new', 'contacted', 'interested', 'not_interested', 'closed'];
const options = list => list.map(value => <option value={value} key={value}>{value.replaceAll('_', ' ')}</option>);
const errorMessage = error => error.response?.data?.message || 'Could not save the enquiry.';

export default function AdmissionEnquiries({ user, classes, onApply }) {
  const global = user.role === 'super_admin';
  const [schools, setSchools] = useState([]);
  const [school, setSchool] = useState('');
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [list, setList] = useState(null);
  const [busy, setBusy] = useState(false);
  const franchise = school || undefined;
  const params = { franchise };
  useEffect(() => {
    if (global) getAllCampuses().then(res => setSchools(res.data)).catch(() => toast.error('Could not load schools.'));
  }, [global]);
  useEffect(() => {
    if (global && !school) return;
    let active = true;
    const timer = setTimeout(() => {
      api.get(url, { params: { franchise, status, search, page } }).then(({ data }) => {
        if (!active) return;
        if (!data.data.length && page > 1) setPage(page - 1);
        else setList(data);
      }).catch(() => toast.error('Could not load enquiries.'));
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [global, school, status, search, page, revision]);

  async function run(operation, row) {
    if (operation === 'delete' && !window.confirm('Delete this unlinked enquiry?')) return;
    setBusy(true);
    try {
      if (operation === 'apply') {
        const { data } = await api.post(url + '/' + row._id + '/apply', { franchise, version: row.updatedAt });
        toast.success('Application submitted for review.');
        onApply(data.data);
        return;
      }
      if (operation === 'delete') await api.delete(url + '/' + row._id, { params });
      else {
        const body = { franchise, version: row.updatedAt, name: row.name, email: row.email, mobile: row.mobile, city: row.city,
          state: row.state, schoolClass: row.schoolClass, source: row.source, message: row.message, status: row.status, note: row.note };
        if (row._id) await api.put(url + '/' + row._id, body);
        else {
          await api.post(url, body);
          setPage(1); setSearch(''); setStatus('');
        }
      }
      setList(null);
      setDraft(null);
      setRevision(n => n + 1);
      toast.success(operation === 'delete' ? 'Enquiry deleted.' : 'Enquiry saved.');
    } catch (error) { toast.error(errorMessage(error)); }
    finally { setBusy(false); }
  }

  const input = (label, key, type = 'text', required = true) => <label>{label}
    <input className={field} name={key} value={draft[key] || ''} type={type} required={required} maxLength={key === 'note' ? 500 : 100}
      pattern={key === 'mobile' ? '[0-9]{10}' : undefined} onChange={e => setDraft({ ...draft, [key]: e.target.value })} />
  </label>;
  const available = classes.filter(c => !global || (c.franchise?._id || c.franchise) === school);
  return <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800">
    <div className="flex flex-wrap gap-3">
      {global && <select className={field + ' max-w-xs'} aria-label="School" value={school} onChange={e => {
        setList(null); setSchool(e.target.value); setPage(1);
      }}><option value="">Choose school</option>{schools.map(s => <option key={s._id} value={s._id}>{s.name}</option>)}</select>}
      <input className={field + ' max-w-xs'} placeholder="Search enquiries" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <select className={field + ' max-w-44'} aria-label="Enquiry status" value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All statuses</option>{options([...statuses, 'converted'])}
      </select>
      <Button disabled={busy || (global && !school)} onClick={() => setDraft({ status: 'new', source: 'walk_in' })}>New enquiry</Button>
    </div>
    {list?.total === 0 && <p>No matching enquiries.</p>}
    {list?.data.map(row => <div key={row._id} className="grid items-center gap-2 border-t pt-3 md:grid-cols-4">
      <div className="break-words"><strong>{row.name}</strong><p>{row.email}</p><p>{row.mobile}</p></div>
      <div>{row.requestedClass || 'Class needed'}<p>{[row.city, row.state].filter(Boolean).join(', ')}</p></div>
      <div>{row.status.replaceAll('_', ' ')} · {row.source.replaceAll('_', ' ')}
        {!!row.followUps?.length && <details><summary className="cursor-pointer">Activity ({row.followUps.length})</summary>
          {row.followUps.map(f => <p key={f._id} className="break-words">{new Date(f.date).toLocaleDateString()} · {f.notes}</p>)}</details>}
      </div>
      <div className="flex flex-wrap gap-2">
        {row.application ? <Button variant="secondary" onClick={() => onApply(row.application)}>Application · {row.application.status}</Button>
          : row.status !== 'converted' && <>
            <Button disabled={busy} variant="secondary" onClick={() => setDraft({ ...row,
              schoolClass: available.find(c => c.name === row.requestedClass)?._id || '' })}>Edit</Button>
            {!['closed', 'not_interested'].includes(row.status) && <Button disabled={busy} onClick={() => run('apply', row)}>Start application</Button>}
            {user.role !== 'admission_officer' && <Button variant="ghost" disabled={busy} onClick={() => run('delete', row)}>Delete</Button>}
          </>}
      </div>
    </div>)}
    {list?.total > 10 && <Pagination currentPage={page} totalPages={Math.ceil(list.total / 10)}
      totalItems={list.total} itemsPerPage={10} showItemsPerPage={false} onPageChange={setPage} />}
    <Modal open={!!draft} size="lg" title={draft?._id ? 'Update enquiry' : 'New admission enquiry'} onClose={() => !busy && setDraft(null)}>
      {draft && <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); run('save', draft); }}>
        {input('Student full name', 'name')}{input('Student email', 'email', 'email')}{input('Contact mobile', 'mobile', 'tel')}
        <label>Requested class<select required className={field} value={draft.schoolClass || ''} onChange={e => setDraft({ ...draft, schoolClass: e.target.value })}>
          <option value="">Select class</option>{available.map(c => <option value={c._id} key={c._id}>{c.name}</option>)}</select></label>
        {input('City', 'city')}{input('State', 'state')}
        <label>Source<select className={field} value={draft.source} onChange={e => setDraft({ ...draft, source: e.target.value })}>
          {options(['walk_in', 'phone', 'website', 'email', 'referral', 'social_media', 'student_portal', 'other'])}</select></label>
        <label>Stage<select className={field} value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })}>{options(statuses)}</select></label>
        {input('Message', 'message', 'text', false)}{input('Follow-up note', 'note', 'text', false)}
        <Button type="submit" disabled={busy}>Save enquiry</Button>
      </form>}
    </Modal>
  </section>;
}
