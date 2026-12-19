import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../api/platformApi';
import { rupees } from './Promotions';

const time = date => new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST';
const endpoint = '/platform-admin/renewals';
const labels = { upcoming: 'Upcoming', due: 'Due within 24 hours', grace: 'In grace', overdue: 'Overdue',
  pending: 'Awaiting payment', failed: 'Payment failed', review: 'Needs review', settled: 'Settled', closed: 'Closed' };
const fail = err => toast.error(err.response?.data?.message || 'Could not load renewal information.');

export function RenewalNotice({ reload }) {
  const [item, setItem] = useState(null);
  useEffect(() => {
    let live = true;
    api.get('/company-help/renewal').then(r => { if (live) setItem(r.data.data); })
      .catch(err => { if (live) { setItem(null); fail(err); } });
    return () => { live = false; };
  }, [reload]);
  const [busy, setBusy] = useState(false);
  async function request() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await api.post('/company-help/renewal', { plan: item.plan, ends: item.ends, amountPaise: item.amountPaise });
      setItem(result.data.data);
      toast.success('Request added to the company renewal queue');
    } catch (err) { fail(err); } finally { setBusy(false); }
  }
  if (!item) return null;
  return <section className="card p-4 space-y-2 mb-4 text-sm">
    <h2 className="font-bold">{item.trial ? 'Trial ending' : 'Subscription renewal'} · {labels[item.status]}</h2>
    <p>{item.plan} · {rupees(item.amountPaise)} · Term ends {time(item.ends)}</p>
    <p>Grace ends {time(item.graceEnds)}. {item.status === 'review' ? 'Contact billing before paying again.' :
      item.status === 'failed' ? 'Retry the existing payment request or contact billing for help.' :
      'Use an available payment request or contact billing to renew.'}</p>
    <p className="text-slate-500">{item.automatic ? 'Your renewal has been prepared.' : 'Manual renewal is selected.'} Payment requires confirmation. No automatic debit is scheduled.</p>
    {item.requestedAt ? <p>Renewal requested {time(item.requestedAt)}</p> : <button disabled={busy} className="btn-secondary" onClick={request}>Request renewal</button>}
  </section>;
}

export function RenewalQueue({ school, write, openBilling }) {
  const [result, setResult] = useState();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    setResult(undefined);
    api.get(endpoint, { params: { school: school || undefined, status, page } })
      .then(r => { if (live) setResult(r.data); })
      .catch(err => { if (live) { fail(err); setResult(null); } });
    return () => { live = false; };
  }, [school, status, page, revision]);
  async function scan() {
    if (busy) return;
    setBusy(true);
    try {
      const { data: { data } } = await api.post(endpoint + '/refresh');
      if (data.failed) toast.error(data.failed + ' renewal checks failed. Retry the scan.');
      else toast.success('Checked ' + data.checked + ' renewal records');
      setPage(1);
      setRevision(n => n + 1);
    } catch (error) { fail(error); }
    finally { setBusy(false); }
  }
  return <section className="card p-5 space-y-4">
    <div className="flex items-center flex-wrap gap-3">
      <h2 className="font-bold text-lg mr-auto">Renewal queue</h2>
      <select className="input max-w-52" aria-label="Renewal status" value={status} onChange={e => { setPage(1); setStatus(e.target.value); }}>
        <option value="">All open</option>
        {Object.entries(labels).map(([key,value]) => <option key={key} value={key}>{value}</option>)}
      </select>
      <button className="btn-secondary" onClick={() => setRevision(n => n + 1)}>Reload list</button>
      {write && <button disabled={busy} className="btn-primary" onClick={scan}>{busy ? 'Checking…' : 'Check renewals'}</button>}
    </div>
    <p className="text-sm text-slate-600">Includes trials and terms ending within 30 days. The service checks every 15 minutes. Reminders appear in the school help desk. No automatic debits are made.</p>
    {result === undefined ? <p>Loading renewals…</p> : !result ? <p role="alert">Unable to load renewals.</p> : !result.data.length ? <p>No matching renewals.</p> :
      result.data.map(item => <article key={item._id} className="flex flex-wrap items-center gap-4 border-t pt-4 text-sm">
        <div className="mr-auto">
          <strong>{item.school?.name || 'Former school'} · {item.school?.code}</strong>
          <p>{item.plan} · {item.trial ? 'Trial' : 'Subscription'} · {rupees(item.amountPaise)}</p>
          <p>{item.automatic ? 'Automatic request' : item.requestedAt ? 'Requested by school' : 'Reminder only'} · {labels[item.status]}</p>
          {item.invoice && <p>{item.invoice}</p>}
          {item.order && <p>{item.order}</p>}
        </div>
        <div>
          <p>Term ends {time(item.ends)}</p>
          <p>Grace ends {time(item.graceEnds)}</p>
          <details><summary className="cursor-pointer text-brand-700">Reminder history ({item.notices.length})</summary>
            {item.notices.map(n => <p key={n.stage}>{n.stage} · {time(n.at)} · {rupees(n.amountPaise)}</p>)}</details>
        </div>
        {item.school && (school ? <button className="btn-secondary" onClick={openBilling}>Review subscription</button> :
          <Link className="btn-secondary" to={'/billing?school=' + item.school._id} onClick={openBilling}>Review subscription</Link>)}
      </article>)}
    {result?.pages > 1 && <div className="flex items-center gap-3 text-sm">
      <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
      Page {result.page} of {result.pages}
      <button className="btn-secondary" disabled={page >= result.pages} onClick={() => setPage(page+1)}>Next</button>
    </div>}
  </section>;
}
