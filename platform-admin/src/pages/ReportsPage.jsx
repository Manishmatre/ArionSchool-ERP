import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiDownload, FiArrowLeft } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ReportSchedules from '../components/ReportSchedules';
import { can, useAuth } from '../context/AuthContext';
import ConsoleLayout from '../components/ConsoleLayout';
import { platformApi } from '../api/platformApi';

const labels = {
  schools: 'All schools', active: 'Active schools', suspended: 'Suspended schools', trial: 'Trials',
  expired: 'Expired subscriptions', subscriptions: 'Subscriptions', recurring: 'Recurring revenue',
  upcoming: 'Renewals due in 30 days', usage: 'Student and staff usage', registrations: 'Registrations',
  revenue: 'Payments collected', pending: 'Pending payments', failed: 'Failed payments',
  renewals: 'Renewals paid', conversions: 'Trial conversions', leads: 'Sales leads', support: 'Tickets opened'
};
const periods = ['registrations','renewals','conversions','pending','failed','revenue','leads','support'];
export const today = (offset = 0) => new Date(Date.now() + 19800000 + offset * 86400000).toISOString().slice(0, 10);
export const inr = value => '₹' + Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function Dates({ from, to, apply }) {
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  useEffect(() => { setStart(from); setEnd(to); }, [from, to]);
  return <form className="flex flex-wrap gap-2 items-end" onSubmit={event => { event.preventDefault(); apply(start, end); }}>
    <label className="text-xs text-slate-600">From<input type="date" className="input mt-1 py-2" required value={start} max={end || today()} onChange={event => setStart(event.target.value)} /></label>
    <label className="text-xs text-slate-600">Through<input type="date" className="input mt-1 py-2" required value={end} min={start} max={today()} onChange={event => setEnd(event.target.value)} /></label>
    <button className="btn-secondary py-2">Apply dates</button>
  </form>;
}

export default function ReportsPage() {
  const [query, setQuery] = useSearchParams();
  const { user } = useAuth();
  const scheduling = can(user, 'reports.schedule');
  const view = scheduling && ['schedules','history'].includes(query.get('view')) ? query.get('view') : 'reports';
  const switchView = (view, schedule) => setQuery({ kind, from, to, view, ...(schedule && { schedule }) });
  const kind = Object.hasOwn(labels, query.get('kind')) ? query.get('kind') : 'schools';
  const from = query.get('from') || today(-29);
  const to = query.get('to') || today();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const [reload, setReload] = useState(0);
  const period = periods.includes(kind);
  const params = { search, page, ...(period ? { from, to } : {}) };
  useEffect(() => {
    if (view !== 'reports') return;
    let live = true;
    setData(null); setError('');
    const timer = setTimeout(() => {
      platformApi.report(kind, params).then(response => { if (live) setData(response.data.data); })
        .catch(err => { if (live) setError(err.response?.data?.message || 'Could not retrieve report.'); });
    }, 180);
    return () => { live = false; clearTimeout(timer); };
  }, [kind, search, page, from, to, reload, view]);
  async function download() {
    setPending(true);
    try {
      const response = await platformApi.report(kind, { ...params, format: 'csv' });
      const anchor = document.createElement('a');
      anchor.href = URL.createObjectURL(response.data);
      anchor.download = 'arion-' + kind + '.csv';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(anchor.href), 1000);
    } catch { toast.error('Download failed. Retry the report.'); }
    finally { setPending(false); }
  }
  return <ConsoleLayout title="Company reports" subtitle="ArionexTech · Business operations">
    {scheduling && <nav className="flex gap-2 flex-wrap mb-4" aria-label="Company reporting">
      {Object.entries({ reports: 'Reports', schedules: 'Schedules', history: 'Run history' }).map(([id, name]) =>
        <button key={id} aria-current={id === view ? 'page' : undefined} className={view === id ? 'btn-primary' : 'btn-secondary'}
          onClick={() => switchView(id)}>{name}</button>)}
    </nav>}
    {view !== 'reports' ? <ReportSchedules key={view + query.get('schedule')} {...{ labels, periods, kind, search, switchView }}
      history={view === 'history'} schedule={query.get('schedule')} /> : <>
    {can(user, 'overview') && <Link to={'/?' + new URLSearchParams({ from, to })} className="inline-flex items-center gap-2 text-brand-700 text-sm"><FiArrowLeft />Dashboard</Link>}
    <div className="card mt-4 p-5 space-y-4">
      <div className="flex flex-wrap gap-4 items-end">
        <label className="text-xs text-slate-600">Report<select className="input mt-1 py-2" value={kind} onChange={e => {
          setPage(1); setSearch(''); setQuery({ kind: e.target.value, from, to });
        }}>{Object.entries(labels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        {period ? <Dates from={from} to={to} apply={(from, to) => { setPage(1); setQuery({ kind, from, to }); }} />
          : <span className="text-sm text-slate-500 pb-2">Current snapshot</span>}
        <button className="btn-primary ml-auto" disabled={!data?.total || pending} onClick={download}><FiDownload />{pending ? 'Preparing…' : 'Export CSV'}</button>
      </div>
      <input aria-label="Search report" className="input max-w-sm" placeholder="Search the whole report" maxLength={100} value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
      {error ? <p role="alert">{error} <button className="btn-secondary" onClick={() => setReload(n => n + 1)}>Retry</button></p>
        : !data ? <p role="status">Loading report…</p> : <>
          <div className="overflow-x-auto"><table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600"><tr>{data.columns.map(key => <th key={key} className="p-3">{key.replace(/([a-z])([A-Z])/g, '$1 $2')}</th>)}</tr></thead>
            <tbody>{data.rows.map((row, i) => <tr className="border-b border-slate-100" key={i}>{data.columns.map(key =>
              <td key={key} className="p-3">{key.endsWith('INR') ? inr(row[key]) : row[key] ?? '—'}</td>)}</tr>)}</tbody>
          </table></div>
          {!data.rows.length && <p className="text-center py-6 text-slate-500">No records match these filters.</p>}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="mr-auto">{data.total} records · Page {page} of {Math.max(1, Math.ceil(data.total / data.limit))}</span>
            <button className="btn-secondary" onClick={() => setPage(page - 1)} disabled={page === 1}>Previous</button>
            <button className="btn-secondary" onClick={() => setPage(page + 1)} disabled={page * data.limit >= data.total}>Next</button>
          </div></>}
    </div>
    </>}
  </ConsoleLayout>;
}
