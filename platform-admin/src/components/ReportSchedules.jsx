import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

const endpoint = '/platform-admin/report-schedules';
const time = date => date ? new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) : '—';
const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const ranges = { today: 'Today through run time', yesterday: 'Yesterday', seven: 'Previous 7 days', thirty: 'Previous 30 days', month: 'Previous calendar month' };
const summary = s => [s.frequency === 'daily' ? 'Daily' : s.frequency === 'weekly' ? days[s.day - 1] : 'Monthly on day ' + s.day,
  s.time + ' IST', ranges[s.period] || 'Current snapshot'].join(' · ');

function Editor({ labels, periods, draft, close, save, busy }) {
  const [settings, set] = useState(draft.settings);
  const update = patch => set(prev => ({ ...prev, ...patch }));
  return <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
    <form role="dialog" aria-modal="true" aria-labelledby="report-editor" className="bg-white rounded-2xl p-6 w-full max-w-xl space-y-4 max-h-[90vh] overflow-y-auto"
      onSubmit={e => { e.preventDefault(); save(settings); }}>
      <h2 className="font-bold text-lg" id="report-editor">{draft._id ? 'Edit schedule' : 'Schedule a report'}</h2>
      <label className="label block">Schedule name<input required maxLength={90} className="input mt-1" value={settings.name}
        onChange={e => update({ name: e.target.value })} /></label>
      <label className="label block">Report type<select className="input mt-1" value={settings.kind} onChange={e => {
        const kind = e.target.value;
        update({ kind, period: periods.includes(kind) ? 'yesterday' : 'snapshot', search: '' });
      }}>{Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">Repeat<select aria-label="Repeat" className="input mt-1" value={settings.frequency}
          onChange={e => update({ frequency: e.target.value, day: 1 })}>
          <option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option>
        </select></label>
        <label className="label">Run time (IST)<input required type="time" className="input mt-1" value={settings.time} onChange={e => update({ time: e.target.value })} /></label>
        {settings.frequency === 'weekly' && <label className="label">Weekday<select aria-label="Weekday" className="input mt-1" value={settings.day}
          onChange={e => update({ day: Number(e.target.value) })}>{days.map((day, i) => <option key={day} value={i + 1}>{day}</option>)}</select></label>}
        {settings.frequency === 'monthly' && <div><label className="label">Day of month<input required className="input mt-1"
          type="number" min={1} max={31} value={settings.day || ''} onChange={e => update({ day: Number(e.target.value) })} /></label>
          <p className="text-xs text-slate-500">Shorter months use their last day.</p></div>}
        {periods.includes(settings.kind) ? <label className="label">Include<select aria-label="Include" className="input mt-1" value={settings.period}
          onChange={e => update({ period: e.target.value })}>{Object.entries(ranges).map(([key, value]) => <option key={key} value={key}>{value}</option>)}</select></label>
          : <p className="text-xs text-slate-500">This report uses the current snapshot when the job runs.</p>}
      </div>
      <label className="label block">Search filter (optional)<input className="input mt-1" value={settings.search} maxLength={100}
        onChange={e => update({ search: e.target.value })} /></label>
      <p className="text-xs text-slate-500">Download the CSV from Run history for 30 days. Only the schedule owner and company administrators can access it.</p>
      <div className="flex gap-2 justify-end">
        <button type="button" disabled={busy} className="btn-secondary" onClick={close}>Cancel</button>
        <button disabled={busy || !settings.name.trim()} className="btn-primary">Save schedule</button>
      </div>
    </form>
  </div>;
}

export default function ReportSchedules({ labels, periods, kind, search, history, switchView, schedule }) {
  const [filter, setFilter] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);
  const [results, setResults] = useState();
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision(n => n + 1);
  useEffect(() => {
    let live = true;
    setError('');
    const params = history ? { page, status: filter || undefined, schedule: schedule || undefined }
      : { page, active: filter || undefined, search: term };
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(endpoint + (history ? '/history' : ''), { params });
        if (!live) return;
        if (page > 1 && !data.data.length) setPage(Math.max(1, data.pages));
        else setResults(data);
      } catch (e) {
        if (live) setError(e.response?.data?.message || 'Could not load reports.');
      }
    }, 180);
    return () => { live = false; clearTimeout(timer); };
  }, [history, schedule, revision, filter, term, page]);
  useEffect(() => {
    if (!history || !results?.data.some(row => ['running','queued'].includes(row.status))) return;
    const timer = setTimeout(refresh, 1400);
    return () => clearTimeout(timer);
  }, [history, results]);

  async function submit(request, message, viewId) {
    if (busy) return;
    setBusy(true);
    try {
      await request();
      setDraft(null);
      toast.success(message);
      if (viewId) switchView('history', viewId);
      setFilter(''); setTerm(''); setPage(1); refresh();
    } catch (err) { toast.error(err.response?.data?.message || 'Report action failed.'); refresh(); }
    finally { setBusy(false); }
  }
  async function download(run) {
    setBusy(true);
    try {
      const response = await api.get(endpoint + '/history/' + run._id + '/download', { responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(response.data);
      link.download = 'arion-' + run.settings.kind + '-' + run._id + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { toast.error('Export unavailable. Refresh the history and check expiry.'); }
    finally { setBusy(false); }
  }
  const save = settings => submit(() => draft._id
    ? api.patch(endpoint + '/' + draft._id, { revision: draft.revision, settings })
    : api.post(endpoint, settings), 'Schedule saved');
  const add = () => setDraft({ settings: { kind, search, name: labels[kind], frequency: 'daily', day: 1, time: '08:00',
    period: periods.includes(kind) ? 'yesterday' : 'snapshot' } });
  return <section className="card p-5 mt-4 space-y-4 text-sm">
    <div className="flex flex-wrap items-center gap-3">
      {history ? <>
        <select aria-label="Run status" className="input max-w-48" value={filter} onChange={e => { setFilter(e.target.value); setPage(1); }}>
          <option value="">All runs</option>{['queued','running','ready','failed'].map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {schedule && <button className="btn-secondary" onClick={() => switchView('history')}>Show all schedules</button>}
      </> : <>
        <input className="input max-w-xs" aria-label="Search schedules" placeholder="Search schedules" maxLength={100} value={term}
          onChange={e => { setTerm(e.target.value); setPage(1); }} />
        <select aria-label="Schedule status" className="input max-w-44" value={filter} onChange={e => { setFilter(e.target.value); setPage(1); }}>
          <option value="">All schedules</option><option value="true">Active</option><option value="false">Paused</option>
        </select>
        <button className="btn-primary" onClick={add}>New schedule</button>
      </>}
      <button className="btn-secondary ml-auto" onClick={refresh}>Refresh list</button>
    </div>
    <p className="text-xs text-slate-500">{history ? 'CSV downloads expire after 30 days. Run history stays available.' : 'Times use India Standard Time. Run now generates an extra copy without changing the next run.'}</p>
    {error ? <p role="alert">{error}</p> : !results ? <p>Loading…</p> : <>
      {!results.data.length && <p className="text-slate-500 py-6 text-center">{history ? 'No report runs found.' : 'No schedules found.'}</p>}
      {results.data.map(row => {
        const cfg = row.settings;
        const path = endpoint + '/' + row._id;
        return <article key={row._id} className="border-t pt-4 flex flex-wrap gap-4 items-center justify-between">
          <div className="min-w-0 space-y-1">
            <h3 className="font-semibold break-words">{cfg.name}</h3>
            <p className="text-xs text-slate-600">{labels[cfg.kind]} · {row.owner?.name || 'Former employee'}{cfg.search && ' · Filter “' + cfg.search + '”'}</p>
            {history ? <>
              <p className="text-xs">{row.source} · {time(row.dueAt)} IST · {row.from ? row.from + ' to ' + row.to : 'Snapshot'}</p>
              <p className={row.status === 'failed' ? 'text-rose-700' : 'text-brand-700'}>{row.status}
                {row.error && ' · ' + row.error}{row.retried && ' · Retried'}
                {row.status === 'ready' && ' · ' + row.rows + ' records · Generated ' + time(row.finishedAt)}</p>
            </> : <>
              <p className="text-xs">{summary(cfg)}</p>
              <p className="text-xs font-semibold text-brand-700">{row.active ? 'Next run · ' + time(row.nextAt) + ' IST' : 'Paused'}</p>
            </>}
          </div>
          <div className="flex flex-wrap gap-2">
            {history ? <>
              {row.status === 'ready' && (Date.parse(row.expiresAt) > Date.now()
                ? <button disabled={busy} className="btn-secondary" onClick={() => download(row)}>Download CSV</button> : <span>File expired</span>)}
              {row.status === 'failed' && !row.retried && <button disabled={busy} className="btn-secondary"
                onClick={() => submit(() => api.post(endpoint + '/history/' + row._id + '/retry'), 'Retry queued', row.schedule)}>Retry</button>}
            </> : <>
              <button className="btn-secondary" onClick={() => switchView('history', row._id)}>History</button>
              <button disabled={busy} className="btn-secondary" onClick={() => setDraft(row)}>Edit</button>
              <button disabled={busy} className="btn-secondary" onClick={() => submit(() => api.patch(path, { revision: row.revision, active: !row.active }),
                row.active ? 'Schedule paused' : 'Schedule resumed')}>{row.active ? 'Pause' : 'Resume'}</button>
              <button disabled={busy} className="btn-primary" onClick={() => submit(() => api.post(path + '/run'), 'Report queued', row._id)}>Run now</button>
              <button disabled={busy} className="btn-danger" onClick={() => {
                if (window.confirm('Delete “' + cfg.name + '”? Past runs stay in history.')) submit(() => api.delete(path), 'Schedule deleted');
              }}>Delete</button>
            </>}
          </div>
        </article>;
      })}
      <div className="flex items-center gap-3 text-xs">
        <span className="mr-auto">{results.total} records · Page {page} of {Math.max(1, results.pages)}</span>
        <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
        <button className="btn-secondary" disabled={page >= results.pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </>}
    {draft && <Editor {...{ labels, periods, draft, busy, save }} close={() => setDraft(null)} />}
  </section>;
}
