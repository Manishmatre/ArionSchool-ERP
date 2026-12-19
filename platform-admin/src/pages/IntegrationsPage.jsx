import { useEffect, useState } from 'react';
import ConsoleLayout from '../components/ConsoleLayout';
import api from '../api/platformApi';

const colors = {
  passed: 'bg-teal-50 text-teal-800', blocked: 'bg-amber-50 text-amber-900',
  failed: 'bg-rose-50 text-rose-800', interrupted: 'bg-rose-50 text-rose-800'
};
function Result({ row }) {
  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className={'px-2 py-1 rounded font-bold capitalize ' + (colors[row.state] || 'bg-slate-100 text-slate-700')}>{row.state}</span>
        <time>{new Date(row.at).toLocaleString()}</time>
        {row.ms != null && <span>{row.ms} ms</span>}
      </div>
      <p className="text-slate-600">{row.detail}</p>
    </div>
  );
}

export default function IntegrationsPage() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState('refresh');
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const load = async id => {
    setBusy(id || 'refresh');
    setError('');
    try {
      if (id) await api.post('/platform-admin/integrations/' + id + '/check', {});
      setItems((await api.get('/platform-admin/integrations')).data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not retrieve the latest checks. Refresh before retrying.');
    } finally { setBusy(''); }
  };
  useEffect(() => { load(); }, []);
  const visible = items.filter(item => item.label.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!filter || filter === (item.issues.length ? 'blocked' : 'configured')));
  return (
    <ConsoleLayout title="Integrations" subtitle="Server configuration and recent connection checks"
      actions={<button className="btn-secondary" disabled={!!busy} onClick={() => load()}>Refresh status</button>}>
      <div className="space-y-5">
        <p className="text-sm text-slate-600 max-w-3xl">
          Configure credentials on the server and restart the API to apply changes. Each check runs on request.
          A passing connection does not confirm a payment, delivery or backup.
        </p>
        <div className="flex gap-3 flex-wrap">
          <input className="input sm:max-w-xs" type="search" placeholder="Find an integration" value={query} onChange={e => setQuery(e.target.value)} />
          <select className="input sm:max-w-xs" aria-label="Configuration filter" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">All integrations</option>
            <option value="configured">Configured</option>
            <option value="blocked">Needs configuration</option>
          </select>
        </div>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        {!visible.length && !error && <p role="status">{busy ? 'Reading server settings…' : 'No matches'}</p>}
        <div className="grid lg:grid-cols-2 gap-4">
          {visible.map(item => {
            const last = item.checks[0];
            const active = busy === item.id;
            return <article key={item.id} className="card p-5 space-y-4 min-w-0 break-words">
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <h2 className="text-base font-bold">{item.label}</h2>
                <span className={'text-xs font-semibold ' + (item.issues.length ? 'text-amber-800' : 'text-teal-800')}>
                  {item.issues.length ? 'Needs configuration' : 'Configured'}
                </span>
              </div>
              <p className="text-sm text-slate-600">{item.purpose}</p>
              {item.note && <p className="text-xs font-semibold">{item.note}</p>}
              {!!item.issues.length && <ul className="list-disc pl-4 text-xs text-amber-900 space-y-1">
                {item.issues.map(issue => <li key={issue}>{issue}</li>)}
              </ul>}
              {item.endpoint && <div className="text-xs text-slate-600">
                <p>Webhook path</p><code className="break-all">{item.endpoint}</code>
                <p className="mt-1">{item.lastEvent ? 'Latest recorded event · ' + new Date(item.lastEvent).toLocaleString() : 'No webhook event recorded'}</p>
              </div>}
              <div className="border-t pt-3" aria-live="polite">
                {last ? <Result row={last} /> : <p className="text-sm text-slate-500">No checks recorded</p>}
              </div>
              {item.checks.length > 1 && <details>
                <summary className="text-sm font-medium cursor-pointer">Previous checks</summary>
                <div className="space-y-3 mt-3">{item.checks.slice(1).map(row => <Result key={row._id} row={row} />)}</div>
              </details>}
              <button className="btn-secondary" disabled={!!busy} onClick={() => load(item.id)}>
                {active ? 'Checking…' : item.issues.length ? 'Check configuration' : last ? 'Check again' : 'Test connection'}
              </button>
            </article>;
          })}
        </div>
      </div>
    </ConsoleLayout>
  );
}
