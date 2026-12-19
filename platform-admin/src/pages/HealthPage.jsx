import { useEffect, useState } from 'react';
import Operations from '../components/Operations';
import ConsoleLayout from '../components/ConsoleLayout';
import api from '../api/platformApi';
const mb = bytes => (bytes / 1048576).toFixed(1) + ' MiB';
export default function HealthPage() {
  const [data, setData] = useState();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  async function refresh() {
    setBusy(true);
    try { setData((await api.get('/platform-admin/health')).data.data); }
    catch { setData(null); } finally { setBusy(false); setRevision(old => old + 1); }
  }
  useEffect(() => { refresh(); }, []);
  return <ConsoleLayout title="System health" subtitle="Application server and database" actions={<button className="btn-secondary" onClick={refresh} disabled={busy}>Refresh</button>}>
    {!data ? <p role="status">{busy ? 'Checking services…' : 'Health check unavailable. Retry when connected.'}</p> : <>
      <p className="mb-4 text-slate-600">Checked {new Date(data.at).toLocaleString()}</p>
      <dl className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries({ 'API version': data.version, 'Database ping': data.latencyMs + ' ms', 'Process uptime': data.uptimeSeconds + ' s',
          'Process memory': mb(data.rss), 'Heap in use': mb(data.heap), 'Database including indexes': data.allocatedBytes == null ? 'Unavailable' : mb(data.allocatedBytes),
          Collections: data.collections, Documents: data.documents }).map(([label, value]) => <div className="card p-5" key={label}>
            <dt className="text-sm text-slate-500">{label}</dt><dd className="font-bold text-xl">{value ?? 'Unavailable'}</dd></div>)}
      </dl></>}
    {revision > 0 && <Operations revision={revision} />}
  </ConsoleLayout>;
}
