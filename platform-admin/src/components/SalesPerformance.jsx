import { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { can, useAuth } from '../context/AuthContext';
import api from '../api/platformApi';
import { rupees } from './Promotions';

const base = '/platform-admin/sales';
const current = () => new Date(Date.now() + 19800000).toISOString().slice(0, 7);
const fail = err => toast.error(err.response?.data?.message || 'Check the sales record and try again.');

export function SalesFile({ lead, item }) {
  const [busy, setBusy] = useState(false);
  async function download() {
    setBusy(true);
    try {
      const response = await api.get(base + '/' + lead + '/documents/' + item.document, { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(response.data);
      link.download = item.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }
  return <button disabled={busy} className="ml-1 text-brand-700 underline font-semibold" onClick={download}>{item.fileName}</button>;
}

export function AttachProposal({ lead, refresh }) {
  const [busy, setBusy] = useState(false);
  async function upload(e) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    if (data.get('document').size > 3 * 1024 * 1024) return toast.error('Choose a PDF up to 3 MiB.');
    data.set('version', String(lead.__v));
    setBusy(true);
    try {
      await api.post(base + '/' + lead._id + '/documents', data, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document attached');
      refresh();
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }
  return <form onSubmit={upload} className="border-t pt-3 flex items-end flex-wrap gap-3">
    <label>Document type<select className="input mt-1" name="kind">
      <option value="proposal">Proposal</option><option value="quotation">Quotation</option><option value="agreement">Agreement</option>
    </select></label>
    <label className="flex-1 min-w-48">Sales PDF · up to 3 MiB<input type="file" name="document" className="input mt-1" accept=".pdf" required /></label>
    <button disabled={busy} className="btn-secondary">Attach document</button>
  </form>;
}

export default function SalesPerformance() {
  const { user } = useAuth();
  const owner = user.role === 'super_admin';
  const [filters, setFilters] = useState({ month: current(), status: '', employee: '', page: 1 });
  const [result, setResult] = useState();
  const [saving, setSaving] = useState(false);
  const [key, setKey] = useState(0);
  const set = patch => setFilters({ ...filters, page: 1, ...patch });
  const refresh = () => setKey(k => k + 1);
  useEffect(() => {
    let live = true;
    setResult(undefined);
    api.get(base + '/performance', { params: filters })
      .then(r => { if (live) setResult(r.data); })
      .catch(err => { if (live) { fail(err); setResult(null); } });
    return () => { live = false; };
  }, [filters, key]);
  const goal = result?.goal;
  const rate = goal?.rateBps ?? result?.teamRate;
  async function save(e, item) {
    e.preventDefault();
    if (saving) return;
    const values = Object.fromEntries(new FormData(e.currentTarget));
    if (item && !window.confirm('Record ' + values.status + ' for ' + rupees(item.amountPaise) + ' · ' + item.schoolName + '? This decision is final.')) return;
    setSaving(true);
    try {
      if (item) await api.post(base + '/commissions/' + item._id, { ...values, amountPaise: item.amountPaise });
      else await api.put(base + '/goals', { target: Number(values.target), rateBps: Math.round(Number(values.rate) * 100),
        reason: values.reason, month: filters.month, employee: filters.employee || null, revision: goal?.__v ?? -1 });
      toast.success(item ? 'Commission decision saved' : 'Sales terms saved');
      refresh();
    } catch (err) { fail(err); if (err.response?.status === 409) refresh(); }
    finally { setSaving(false); }
  }
  return <section className="card p-5 space-y-5 text-sm">
    <div className="flex flex-wrap items-end gap-3">
      <label>Sales month (IST)<input type="month" className="input mt-1" value={filters.month} min="2000-01" max="2099-12"
        onChange={e => e.target.value && set({ month: e.target.value })} /></label>
      {can(user,'sales.all') && result && <label>Salesperson<select className="input mt-1" value={filters.employee}
        onChange={e => set({ employee: e.target.value })}><option value="">Whole team</option>
        {result.people.map(person => <option key={person._id} value={person._id}>{person.name}</option>)}</select></label>}
      <label>Commission status<select className="input mt-1" value={filters.status} onChange={e => set({ status: e.target.value })}>
        <option value="">All decisions</option><option value="pending">Pending</option>
        <option value="approved">Approved</option><option value="rejected">Rejected</option>
      </select></label>
      <button className="btn-secondary" disabled={saving} onClick={refresh}>Refresh performance</button>
    </div>
    {!result ? <p>{result === null ? 'Could not load sales performance.' : 'Loading…'}</p> : <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[['New leads',result.opened],['Schools onboarded',result.converted + (goal ? ' / ' + goal.target : '')],
          ['New leads converted',result.cohort + ' of ' + result.opened],['Follow-ups due now',result.due]].map(([label, value]) =>
          <div className="bg-slate-50 rounded-xl p-4" key={label}><p className="text-slate-600 text-xs">{label}</p>
            <strong className="text-xl">{value}</strong></div>)}
      </div>
      <div className="space-y-2">
        <p><strong>{goal ? 'Target · ' + goal.target + ' schools' : 'No target set'}</strong> · {rate == null ? 'No rate set' :
          (goal ? 'Commission ' : 'Team commission ') + (rate / 100) + '%'}</p>
        <p className="text-slate-600">Targets count dated conversions. Commission applies once to the first paid invoice after discounts, including tax. The individual rate overrides the team rate. Zero disables future accrual. Approval does not transfer funds.</p>
        {owner && filters.month >= current() && <form key={goal?.__v ?? -1} onSubmit={e => save(e)} className="flex flex-wrap gap-3 items-end">
          <label className="w-36">School target<input name="target" className="input mt-1" required type="number" min="1" max="1000000" defaultValue={goal?.target} /></label>
          <label className="w-40">Commission (%)<input name="rate" className="input mt-1" required type="number" min="0" max="100"
            step=".01" defaultValue={rate == null ? '' : rate / 100} /></label>
          <label className="flex-1 min-w-40">Policy reference<input name="reason" className="input mt-1" required maxLength={300} /></label>
          <button disabled={saving} className="btn-primary">Save sales terms</button>
        </form>}
        {goal?.history && <details><summary className="cursor-pointer text-brand-700 font-semibold">Policy history</summary>
          {goal.history.map((entry, i) => <p key={i}>{new Date(entry.at).toLocaleString()} · {entry.actor?.name} · {entry.target} schools ·
            {' '}{entry.rateBps / 100}% · {entry.reason}</p>)}
        </details>}
      </div>
      <h2 className="font-bold text-lg">Commission register ({result.total})</h2>
      {!result.total && <p>No matching commissions this month.</p>}
      {result.data.map(item => <article className="space-y-2 border-t pt-4 break-words" key={item._id}>
        <strong>{item.schoolName} · {item.employee?.name} · {rupees(item.amountPaise)}</strong>
        <p>{item.number} · {rupees(item.gross)} × {item.rateBps / 100}% · {item.status}</p>
        {item.hold && <p className="text-amber-800">Credit or refund recorded. Check the invoice before any payout.</p>}
        {item.decision && <p>{item.decision} · {item.actor?.name} · {new Date(item.decidedAt).toLocaleString()}</p>}
        {owner && item.status === 'pending' && <form onSubmit={e => save(e, item)} className="flex flex-wrap items-end gap-3">
          <label>Decision<select name="status" className="input mt-1" required defaultValue="">
            <option value="">Choose…</option>{!item.hold && <option value="approved">Approve</option>}<option value="rejected">Reject</option>
          </select></label>
          <label className="flex-1 min-w-40">Review reason<input name="reason" className="input mt-1" maxLength={300} required /></label>
          <button disabled={saving} className="btn-primary">Record decision</button>
        </form>}
      </article>)}
      {result.pages > 1 && <div className="flex flex-wrap gap-2 items-center">
        <button className="btn-secondary" disabled={filters.page === 1} onClick={() => set({ page: filters.page - 1 })}>Previous</button>
        Page {filters.page} of {result.pages}
        <button className="btn-secondary" disabled={filters.page === result.pages} onClick={() => set({ page: filters.page + 1 })}>Next</button>
      </div>}
    </>}
  </section>;
}
