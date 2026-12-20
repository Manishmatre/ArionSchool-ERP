import EnquirySource from '../components/EnquirySource';
import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import api from '../api/platformApi';
import { useAuth, can } from '../context/AuthContext';
import SalesPerformance, { AttachProposal, SalesFile } from '../components/SalesPerformance';
import ConsoleLayout from '../components/ConsoleLayout';
const stages = ['new','contacted','demo_scheduled','proposal_sent','negotiation','lost'];
const stage = row => row.status === 'proposal_sent' && row.pipeline === 'negotiation' ? 'negotiation' : row.status;
const choices = values => values.map(value => <option key={value} value={value}>{value.replaceAll('_',' ')}</option>);
const time = value => new Date(value).toLocaleString();
const inputDate = value => value ? new Date(+new Date(value) - new Date(value).getTimezoneOffset() * 60000).toISOString().slice(0,16) : '';
const base = '/platform-admin/sales';

export default function SalesPage() {
  const { user } = useAuth();
  const [performance, setPerformance] = useState(false);
  const [query, setQuery] = useState({ search: '', stage: 'all', page: 1 });
  const [result, setResult] = useState();
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState();
  const [type, setType] = useState('call');
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => api.get(base, { params: query }).then(r => { if (live) setResult(r.data); })
      .catch(() => toast.error('Could not load sales leads')), 180);
    return () => { live = false; clearTimeout(timer); };
  }, [query]);
  async function log(row, changes) {
    setBusy(true);
    try {
      await api.patch(base + '/' + row._id, { ...changes, version: row.__v });
      toast.success('Sales activity saved'); setQuery({ ...query }); setType('call');
    } catch (err) { toast.error(err.response?.data?.message || 'Update failed'); }
    finally { setBusy(false); }
  }
  return <ConsoleLayout title="Sales pipeline" subtitle="Follow-ups, assignments and sales activity" actions={<button className="btn-secondary" onClick={() => setPerformance(v => !v)}>{performance ? 'Back to pipeline' : 'Targets and commissions'}</button>}>
    {performance ? <SalesPerformance /> : <section className="card p-4">
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <button className="btn-secondary" onClick={() => setQuery({ ...query })}>Refresh</button>
        <input type="search" className="input max-w-sm" placeholder="Search school leads" value={query.search} maxLength={100}
          onChange={e => setQuery({ ...query, search: e.target.value, page: 1 })} />
        <select aria-label="Sales stage" className="input max-w-xs" value={query.stage} onChange={e => setQuery({ ...query, stage: e.target.value, page: 1 })}>
          {choices(['all','due',...stages,'converted'])}</select>
        {user.role === 'super_admin' && <Link className="btn-secondary" to="/leads">Lead intake and conversion</Link>}</div>
      {!result ? <p>Loading pipeline…</p> : !result.data.length ? <p>No leads match.</p> : result.data.map(row =>
        <article key={row._id} className="border-t py-4 text-sm">
          <button className="flex items-center w-full flex-wrap gap-3 text-left" onClick={() => { setType('call'); setOpen(open === row._id ? '' : row._id); }}>
            <strong className="mr-auto text-brand-700">{row.schoolName}</strong><span>{stage(row).replaceAll('_',' ')}</span>
            <span>{row.assignedTo?.name || 'Unassigned'}</span>{row.nextFollowUp && row.status !== 'converted' && <span>Follow up {time(row.nextFollowUp)}</span>}
          </button>
          {open === row._id && <div className="mt-4 p-4 space-y-3 rounded-xl bg-slate-50" key={row.__v}>
            <EnquirySource lead={row} />
            <p>{row.contactName} · {row.email} · {row.phone} · {row.source}</p><p>{row.notes}</p>
            {row.convertedSchool && <p>Onboarded as {row.convertedSchool.name} ({row.convertedSchool.code})</p>}
            {row.interactions?.map(event => <p key={event._id} className="text-xs border-t pt-2 break-words">
              {time(event.at)} · {event.name} · {event.type} · {event.note} {event.quote != null && '₹' + event.quote}
              {event.document && <SalesFile lead={row._id} item={event} />}</p>)}
            {can(user, 'sales.edit') && row.status !== 'converted' && <>
              {can(user, 'sales.all') && <label className="label">Assign salesperson
                <select aria-label="Assign salesperson" disabled={busy} className="input mt-1" value={row.assignedTo?._id || ''} onChange={e => log(row,{ type: 'assignment', assignedTo: e.target.value })}>
                  <option disabled value="">Choose an active employee</option>
                  {result.people.map(person => <option key={person._id} value={person._id}>{person.name}</option>)}
                </select></label>}
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={e => {
                e.preventDefault();
                const form = Object.fromEntries(new FormData(e.currentTarget));
                log(row, { ...form, type, quote: Number(form.quote), nextFollowUp: form.nextFollowUp && new Date(form.nextFollowUp).toISOString() });
              }}>
                <label>Activity<select className="input" value={type} onChange={e => setType(e.target.value)}>{choices(['call','meeting','demo','proposal','quotation','negotiation','note'])}</select></label>
                <label>Stage<select name="stage" className="input" defaultValue={stage(row)}>{choices(stages)}</select></label>
                <label>Next contact or demo<input name="nextFollowUp" type="datetime-local" className="input" defaultValue={inputDate(row.nextFollowUp)} /></label>
                {['quotation','proposal'].includes(type) && <label>Amount in INR<input name="quote" className="input" type="number" min="0" step=".01" required /></label>}
                <label className="sm:col-span-2">Notes<textarea className="input" name="note" maxLength={2000} required /></label>
                <button className="btn-primary" disabled={busy}>Log activity</button></form>
              <AttachProposal lead={row} refresh={() => setQuery({ ...query })} />
            </>}
          </div>}
        </article>)}
      {result && <div className="flex flex-wrap items-center gap-3 text-sm mt-4"><span className="mr-auto">{result.total} leads · Page {query.page}</span>
        <button className="btn-secondary" disabled={query.page === 1} onClick={() => setQuery({ ...query, page: query.page - 1 })}>Previous</button>
        <button className="btn-secondary" disabled={query.page * 15 >= result.total} onClick={() => setQuery({ ...query, page: query.page + 1 })}>Next</button></div>}
    </section>}
  </ConsoleLayout>;
}
