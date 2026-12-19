import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/platformApi';
import { useAuth } from '../context/AuthContext';

const root = '/platform-admin/operations';
const blank = { worker: 'reports', severity: 'warning', title: '', note: '' };
const time = value => new Date(value).toLocaleString();
const needsAttention = job => job.errors > 0 || ['failed','stale','unknown'].includes(job.state);

export default function Operations({ revision }) {
  const { user } = useAuth();
  const owner = user?.role === 'super_admin';
  const [data, setData] = useState();
  const [cases, setCases] = useState();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(blank);
  const [active, setActive] = useState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let live = true;
    const load = async () => {
      try {
        const [metrics, incidents] = await Promise.all([
          api.get(root), owner && api.get(root + '/incidents', { params: { page, status } })
        ]);
        if (!live) return;
        setData(metrics.data.data);
        if (incidents) setCases(incidents.data);
        setError('');
      } catch { if (live) setError('Could not refresh worker status. Check your connection and retry.'); }
    };
    load();
    const timer = setInterval(load, 60000);
    return () => { live = false; clearInterval(timer); };
  }, [revision, page, status, owner, refresh]);

  const change = key => e => setForm({ ...form, [key]: e.target.value });
  const clear = () => { setActive(null); setForm(blank); };
  const update = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (active) await api.patch(root + '/incidents/' + active._id,
        { status: active.status === 'open' ? 'acknowledged' : 'resolved', note: form.note });
      else await api.post(root + '/incidents', form);
      setStatus('');
      setPage(1);
      clear();
      setRefresh(n => n + 1);
    } catch (err) { setError(err.response?.data?.message || 'Incident could not be saved.'); }
    finally { setBusy(false); }
  };

  if (!data) return <p className="mt-4" role="status">{error || 'Reading worker status…'}</p>;
  const warningCount = data.jobs.filter(needsAttention).length;
  return <div className="mt-6 space-y-4">
    <section className="card p-5">
      <h2 className="font-bold">Background jobs</h2>
      <p role="status" className={'mt-1 text-sm ' + (warningCount || data.open ? 'text-amber-800' : 'text-slate-600')}>
        {warningCount} workers need review · {data.open} unresolved incidents · Updated {time(data.checkedAt)}
      </p>
      <p className="text-xs mt-1 text-slate-500">Waiting counts include future scheduled notices. Errors count items in a problem state updated in the last 24 hours. History samples each worker about once per minute and records status changes.</p>
      <div className="mt-3 divide-y">
        {data.jobs.map(job => <article className="py-3 space-y-2 text-sm" key={job.id}>
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <strong>{job.name}</strong>
            <span className={'font-semibold capitalize ' + (needsAttention(job) ? 'text-amber-800' : job.state === 'disabled' ? 'text-slate-500' : 'text-teal-700')}>{job.state}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600">
            <span>{job.waiting} waiting · {job.errors} errors</span>
            <span>{job.history.length ? 'Last check ' + time(job.history[0].finishedAt) : 'No checks recorded'}</span>
          </div>
          <details>
            <summary className="cursor-pointer text-xs font-semibold text-brand-700">Counts and recent checks</summary>
            <p className="text-xs mt-2">Waiting includes {job.pending.join(', ')}. Errors include {job.failed.join(', ')}.</p>
            <ol className="text-xs my-2">
              {job.history.map(run => <li key={run._id}>{time(run.finishedAt)} · {run.state} · {run.ms} ms</li>)}
            </ol>
            {owner && <Link className="text-sm font-medium underline" to={job.path}>Open related workspace</Link>}
          </details>
        </article>)}
      </div>
    </section>
    {error && <p role="alert" className="text-rose-700">{error}</p>}
    {owner && <section className="card p-5 space-y-4" aria-label="Incident management">
      <h2 className="font-bold">Incident management</h2>
      <form className="space-y-3" onSubmit={update}>
        {active ? <h3 className="font-semibold">{active.title}</h3> : <>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="label">Affected worker
              <select className="input" value={form.worker} onChange={change('worker')}>
                {data.jobs.map(job => <option key={job.id} value={job.id}>{job.name}</option>)}
              </select>
            </label>
            <label className="label">Severity
              <select className="input" value={form.severity} onChange={change('severity')}>
                <option value="warning">Warning</option><option value="critical">Critical</option>
              </select>
            </label>
          </div>
          <label className="label">Incident title
            <input required maxLength={100} className="input" value={form.title} onChange={change('title')} />
          </label>
        </>}
        <label className="label">Incident update
          <textarea required className="input" maxLength={500} rows={2} value={form.note} onChange={change('note')} placeholder="Describe the impact and action taken. Omit secrets and student data." />
        </label>
        <div className="flex gap-3">
          <button className="btn-primary" disabled={busy} type="submit">{active ? 'Save incident update' : 'Open incident'}</button>
          {active && <button className="btn-secondary" type="button" onClick={clear}>Cancel</button>}
        </div>
      </form>
      <select aria-label="Incident filter" className="input sm:max-w-xs" value={status} onChange={e => { setPage(1); setStatus(e.target.value); }}>
        <option value="">All incidents</option><option value="open">Open</option>
        <option value="acknowledged">Acknowledged</option><option value="resolved">Resolved</option>
      </select>
      {cases && !cases.total && <p>No matching incidents</p>}
      {cases?.data.map(item => <article key={item._id} className="pt-3 border-t space-y-2 text-sm break-words">
        <strong>{item.title}</strong>
        <p className="text-xs">{item.worker} · {item.severity} · {item.status}</p>
        <ol>{item.events.map(row => <li key={row.action} className="mb-1">
          <span className="text-xs text-slate-600">{time(row.at)} · {row.actor?.name || 'Former operator'} · {row.action}</span>
          <p>{row.note}</p>
        </li>)}</ol>
        {item.status !== 'resolved' && <button className="btn-secondary" disabled={busy}
          onClick={() => { setForm(blank); setActive(item); }}>
          {item.status === 'open' ? 'Acknowledge' : 'Resolve'}
        </button>}
      </article>)}
      {cases?.total > 10 && <div className="flex justify-between">
        <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>Page {page} of {Math.ceil(cases.total / 10)}</span>
        <button disabled={page * 10 >= cases.total} onClick={() => setPage(page + 1)}>Next</button>
      </div>}
    </section>}
  </div>;
}
