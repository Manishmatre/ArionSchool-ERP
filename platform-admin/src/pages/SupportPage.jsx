import EscalationRule, { TicketAlert } from '../components/EscalationRule';
import { RenewalNotice } from '../components/Renewals';
import { useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { useAuth, can } from '../context/AuthContext';
import api from '../api/platformApi';
import { SchoolCheckout } from '../components/CompanyPayments';
import ConsoleLayout from '../components/ConsoleLayout';

const fail = err => toast.error(err.response?.data?.message || 'Could not complete the support request.');
const date = value => new Date(value).toLocaleString('en-IN');
const attachment = <label className="label">Attachment · PDF, JPG or PNG up to 3 MiB
  <input type="file" name="attachment" accept=".pdf,.jpg,.jpeg,.png" className="block w-full mt-1" /></label>;
const labels = { unresolved: 'Unresolved', all: 'All tickets', open: 'Open', progress: 'In progress', waiting: 'Waiting on school', resolved: 'Resolved', overdue: 'First reply overdue', mine: 'Assigned to me', escalated: 'Escalated' };
const fields = form => {
  const body = new FormData(form);
  if (!body.get('attachment')?.size) body.delete('attachment');
  return body;
};
const upload = { headers: { 'Content-Type': 'multipart/form-data' } };

export default function SupportPage() {
  const { user } = useAuth();
  const customer = user.customer;
  const write = can(user, 'support.manage');
  const manager = write && can(user, 'support.all');
  const base = customer ? '/company-help' : '/platform-admin/support';
  const [options, setOptions] = useState();
  const [result, setResult] = useState();
  const [ticket, setTicket] = useState();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState('unresolved');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [query] = useSearchParams();
  const requested = query.get('ticket');
  const [selected, setSelected] = useState(() => /^[0-9a-f]{24}$/i.test(requested) ? requested : '');
  const refresh = () => setReload(n => n + 1);
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      api.get(base, { params: { filter, search, page } }).then(r => { if (current) setResult(r.data); }).catch(fail);
    }, 180);
    return () => { current = false; clearTimeout(timer); };
  }, [base, filter, search, page, reload]);
  useEffect(() => {
    let active = true;
    api.get(base + '/options').then(r => { if (active) setOptions(r.data.data); }).catch(fail);
    if (selected) api.get(base + '/' + selected).then(r => { if (active) setTicket(r.data.data); })
      .catch(error => { if (active) { setTicket(null); fail(error); } });
    return () => { active = false; };
  }, [base, selected, reload]);
  async function save(payload, newTicket = false) {
    setBusy(true);
    try {
      if (newTicket) {
        const res = await api.post(base, payload, upload);
        setCreating(false); setSearch(''); setFilter('unresolved'); setPage(1);
        setSelected(res.data.id);
      } else {
        const multipart = payload instanceof FormData;
        if (multipart) payload.set('version', ticket.__v);
        await api.patch(base + '/' + selected, multipart ? payload : { ...payload, version: ticket.__v }, multipart ? upload : {});
      }
      toast.success(newTicket ? 'Ticket opened' : 'Ticket updated');
      refresh();
    } catch (err) { fail(err); } finally { setBusy(false); }
  }
  async function download(post) {
    try {
      const { data } = await api.get(base + '/' + selected + '/files/' + post.attachment, { responseType: 'blob' });
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(data); anchor.download = post.fileName;
      anchor.click(); setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    } catch (err) { fail(err); }
  }
  async function saveSla(e) {
    e.preventDefault();
    const data = Object.fromEntries([...new FormData(e.currentTarget)].map(([key, value]) => [key, Number(value)]));
    try { await api.put(base + '/sla', data); toast.success('Targets saved for new tickets'); refresh(); }
    catch (err) { fail(err); }
  }
  return <ConsoleLayout title={customer ? 'My school tickets' : 'Customer support'}
    subtitle="Support conversations and response deadlines" actions={<button className="btn-secondary" onClick={refresh}>Refresh</button>}>
    {customer && ['school_admin','school_owner'].includes(user.role) && <><RenewalNotice reload={reload} /><SchoolCheckout refresh={refresh} reload={reload} /></>}
    {user.role === 'super_admin' && options && <details className="card p-4 mb-4">
      <summary className="cursor-pointer font-semibold text-sm">First response targets</summary>
      <form className="flex flex-wrap gap-3 items-end mt-3" onSubmit={saveSla}>
        {['normal','high','urgent'].map(key => <label key={key} className="label capitalize">{key} hours
          <input name={key} type="number" min={1} max={720} required className="input mt-1 max-w-32 block" defaultValue={options.sla[key]} /></label>)}
        <button className="btn-secondary">Save targets</button>
      </form></details>}
    {user.role === 'super_admin' && options?.escalation && <EscalationRule key={options.escalation.__v} options={options} refresh={refresh} />}
    <div className="grid lg:grid-cols-3 gap-4 items-start">
      <section className="card p-4 space-y-3">
        <div className="flex justify-between flex-wrap gap-2 items-center"><strong>{result?.total ?? '…'} tickets</strong>
          {(manager || customer) && <button className="btn-primary" onClick={() => { setSelected(''); setTicket(null); setCreating(true); }}>New ticket</button>}</div>
        <input className="input" placeholder="Search subjects" aria-label="Search tickets" maxLength={100} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
        <select className="input" aria-label="Filter tickets" value={filter} onChange={e => { setFilter(e.target.value); setPage(1); }}>
          {Object.entries(labels).filter(([key]) => !customer || !['mine','escalated'].includes(key)).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        {result?.data.map(item => <button key={item._id} className={'w-full block text-left rounded-xl p-3 text-sm hover:bg-slate-100 ' + (item._id === selected ? 'bg-indigo-50' : 'bg-slate-50')}
          onClick={() => { setTicket(null); setCreating(false); setSelected(item._id); refresh(); }}>
          <strong className="block break-words">{item.subject}</strong>
          <span className="text-xs text-slate-600">{item.school?.name} · {labels[item.status]} · {item.priority}</span>
          {!item.firstReplyAt && item.status !== 'resolved' && +new Date(item.dueAt) < Date.now() && <span className="block text-rose-700 text-xs">Response overdue</span>}
        </button>)}
        {result?.total === 0 && <p className="text-sm text-slate-500">No tickets match.</p>}
        {(result?.total > 15 || page > 1) && <div className="flex items-center justify-between">
          <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>{page}
          <button className="btn-secondary" disabled={page * 15 >= result.total} onClick={() => setPage(page + 1)}>Next</button></div>}
      </section>
      <section className="card p-5 lg:col-span-2 space-y-4 min-w-0">
        {creating ? <form className="space-y-4" onSubmit={e => { e.preventDefault(); save(fields(e.currentTarget), true); }}>
          <h2 className="font-bold text-lg">Open a ticket</h2>
          {!customer && <label className="label">School<select required className="input" name="school"><option value="">Choose school</option>
            {options?.schools?.map(s => <option key={s._id} value={s._id}>{s.name} ({s.code})</option>)}</select></label>}
          <label className="label">Subject<input className="input" name="subject" required maxLength={150} /></label>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="label">Category<select className="input" name="category">{['access','billing','technical','training','other'].map(key => <option key={key}>{key}</option>)}</select></label>
            <label className="label">Priority<select className="input" name="priority">{['normal','high','urgent'].map(key => <option key={key}>{key}</option>)}</select></label>
          </div>
          <label className="label">Description<textarea className="input" name="message" maxLength={4000} required rows={5} /></label>
          {attachment}
          <div className="flex gap-3"><button disabled={busy} className="btn-primary">Create ticket</button>
            <button type="button" className="btn-secondary" onClick={() => setCreating(false)}>Cancel</button></div>
        </form> : !ticket ? <p className="text-slate-500 text-sm py-12 text-center">{selected ? 'Loading ticket…' : 'Select a ticket to read the conversation.'}</p> : <>
          <div><h2 className="text-lg font-bold break-words">{ticket.subject}</h2>
            <p className="text-sm text-slate-600">{ticket.school?.name} · {ticket.category} · {labels[ticket.status]} · {ticket.priority}</p>
            <p className="text-xs mt-2 text-slate-500">{ticket.firstReplyAt ? 'First response ' + date(ticket.firstReplyAt) : 'Response due ' + date(ticket.dueAt)}
              {!customer && ' · ' + (ticket.assignee?.name || 'Unassigned')}{ticket.escalatedAt && ' · Escalated'}</p>
            {!customer && <TicketAlert ticket={ticket} owner={user.role === 'super_admin' && options?.mailEnabled} refresh={refresh} />}
          </div>
          {write && <div className="flex flex-wrap gap-3 items-end text-sm">
            {manager && <label>Assign to<select className="input" aria-label="Assign to" disabled={busy} value={ticket.assignee?._id || ''}
              onChange={e => save({ action: 'assign', agent: e.target.value })}><option value="" disabled>Choose agent</option>
              {options?.agents?.map(u => <option key={u._id} value={u._id}>{u.name}</option>)}</select></label>}
            <label>Status<select className="input" disabled={busy} value={ticket.status} aria-label="Ticket status"
              onChange={e => save({ action: 'status', status: e.target.value })}>
              {['open','progress','waiting','resolved'].map(key => <option key={key} value={key} disabled={key === 'resolved' && !ticket.firstReplyAt}>{labels[key]}</option>)}</select></label>
            {!ticket.escalatedAt && ticket.status !== 'resolved' && <button className="btn-secondary" disabled={busy} onClick={() => save({ action: 'escalate' })}>Escalate</button>}
          </div>}
          {ticket.events.map(post => <article key={post._id} className={'p-4 rounded-xl ' + (post.kind === 'note' ? 'bg-amber-50' : 'bg-slate-50')}>
            <div className="text-xs text-slate-600"><strong>{post.name}</strong> · {post.kind === 'note' ? 'Internal note' : post.kind} · {date(post.at)}</div>
            <p className="whitespace-pre-wrap break-words text-sm mt-2">{post.text}</p>
            {post.attachment && <button onClick={() => download(post)} className="mt-2 text-brand-700 underline text-sm">{post.fileName}</button>}
          </article>)}
          {customer && ticket.status === 'resolved' && !ticket.rating && <div className="flex flex-wrap items-center gap-2 text-sm">Rate support
            {[1,2,3,4,5].map(n => <button className="btn-secondary" key={n} disabled={busy} onClick={() => save({ action: 'rating', rating: n })}>{n} ★</button>)}</div>}
          {(customer || write) && <form key={ticket._id + ticket.__v} className="space-y-3" onSubmit={e => { e.preventDefault(); save(fields(e.currentTarget)); }}>
            <label className="label">Message<textarea name="message" className="input mt-1" required maxLength={4000} rows={3} /></label>{attachment}
            <div className="flex flex-wrap items-center gap-3"><select className="input max-w-xs" name="action" aria-label="Message visibility">
              <option value="reply">{customer ? 'Reply to support' : 'Reply to school'}</option>{write && <option value="note">Internal note</option>}</select>
              <button className="btn-primary" disabled={busy}>Send message</button></div>
          </form>}
        </>}
      </section>
    </div>
  </ConsoleLayout>;
}
