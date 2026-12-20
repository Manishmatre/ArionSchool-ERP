import { useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { FiActivity, FiArrowUpRight, FiPlus, FiRefreshCw } from 'react-icons/fi';
import { ResponsiveContainer, ComposedChart, Bar, Line, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import ConsoleLayout from '../components/ConsoleLayout';
import { platformApi } from '../api/platformApi';
import { Dates, today, inr } from './ReportsPage';

import { accessible, useAuth } from '../context/AuthContext';
function Link({ to, children, ...props }) {
  const { user } = useAuth();
  return accessible(user, to.split('?')[0]) ? <RouterLink to={to} {...props}>{children}</RouterLink>
    : <div {...props}>{children}</div>;
}
const number = n => n.toLocaleString('en-IN');
const time = iso => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });

export default function DashboardPage() {
  const { user } = useAuth();
  const [query, setQuery] = useSearchParams();
  const from = query.get('from') || today(-29);
  const to = query.get('to') || today();
  const [reload, setReload] = useState(0);
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    let live = true, running = false;
    const load = async () => {
      if (!live || running) return;
      running = true; setLoading(true);
      try {
        const response = await platformApi.getOverview({ from, to });
        if (live) { setData(response.data.data); setError(''); }
      } catch (err) {
        if (live) setError(err.response?.data?.message || 'Unable to refresh company data.');
      } finally { running = false; if (live) setLoading(false); }
    };
    load();
    const active = () => { if (!document.hidden) load(); };
    const timer = setInterval(active, 30000);
    document.addEventListener('visibilitychange', active);
    return () => { live = false; clearInterval(timer); document.removeEventListener('visibilitychange', active); };
  }, [from, to, reload]);

  const report = kind => '/reports?' + new URLSearchParams({ kind, from, to });
  const m = data?.metrics;
  const health = data?.systemHealth;
  const tile = (label, value, destination, hint) => (
    <Link key={label} to={destination.startsWith('/') ? destination : report(destination)}
      className="card p-4 hover:border-brand-500 transition group min-w-0">
      <span className="flex justify-between items-center gap-1 text-sm font-medium text-slate-600">{label}<FiArrowUpRight className="text-slate-400 group-hover:text-brand-600 shrink-0" /></span>
      <strong className="block text-2xl font-bold tracking-tight my-1 break-words tabular-nums">{value}</strong>
      {hint && <span className="text-xs text-slate-500">{hint}</span>}
    </Link>
  );
  return <ConsoleLayout title="Company dashboard" subtitle="ArionSchool ERP by ArionexTech" actions={
    <button aria-label="Refresh data" className="btn-secondary px-3" onClick={() => setReload(n => n + 1)} disabled={loading}><FiRefreshCw className={loading ? 'animate-spin' : ''} />Refresh</button>}>
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-bold text-lg">Business activity</h2>
          <p className="text-xs text-slate-500">IST · {data ? 'Updated ' + time(data.asOf) + ' · Refreshes every 30s' : 'Company data'}</p></div>
        <Dates from={from} to={to} apply={(from, to) => { setData(null); setQuery({ from, to }); setReload(n => n + 1); }} />
      </div>
      {error && <p role="alert" className="p-4 bg-amber-50 text-amber-900 rounded-xl">{error} {data && 'Showing the last successful update.'}</p>}
      {!m && !error && <p role="status" className="text-sm py-14 text-center">Loading company activity…</p>}
      {m && <>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {tile('Revenue collected', inr(m.periodRevenue), 'revenue', inr(m.totalRevenue) + ' all time')}
          {tile('New registrations', number(m.registrations), 'registrations', 'Schools in this period')}
          {tile('Renewals paid', number(m.renewals), 'renewals', 'Repeat payments')}
          {tile('Trial conversions', number(m.conversions), 'conversions', 'Confirmed on invoice')}
        </div>
        <div className="grid lg:grid-cols-3 gap-4">
          <section className="card p-5 lg:col-span-2 min-w-0">
            <div className="flex justify-between gap-2 flex-wrap items-center mb-5">
              <h3 className="font-bold text-sm">Collections and registrations</h3>
              <div className="flex gap-3 text-xs"><Link className="text-brand-700" to={report('revenue')}>● Collected INR</Link><Link className="text-teal-700" to={report('registrations')}>● Schools</Link></div>
            </div>
            <div className="h-60"><ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data.monthlySeries} margin={{ top: 10, left: 4, right: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0"/>
                <XAxis dataKey="date" minTickGap={25} fontSize={11} tickFormatter={v => v.slice(5)} />
                <YAxis width={50} fontSize={11} tickFormatter={n => n.toLocaleString('en-IN', { notation: 'compact' })} />
                <YAxis yAxisId="count" orientation="right" width={26} allowDecimals={false} fontSize={11}/>
                <Tooltip formatter={(v, name) => [name === 'Collected' ? inr(v) : v, name]} />
                <Bar name="Collected" dataKey="revenue" fill="#6366f1" radius={[5,5,0,0]} maxBarSize={50} />
                <Line name="Schools" yAxisId="count" dataKey="schools" stroke="#0d9488" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer></div>
          </section>
          <section className="card p-5">
            <h3 className="text-sm font-bold mb-3">Payments in this period</h3>
            {['pending','failed'].map(key => <Link key={key} className="flex justify-between border-b py-3 text-sm hover:text-brand-700" to={report(key)}>
              <span className="capitalize">{key} ({m[key]})</span><strong>{inr(m[key + 'Amount'])}</strong>
            </Link>)}
            <h3 className="text-sm font-bold mt-6 mb-2">Recurring revenue today</h3>
            <Link className="block rounded-xl bg-indigo-50 text-indigo-950 p-4 space-y-2 text-sm" to={report('recurring')}>
              <div className="flex flex-wrap justify-between">MRR <strong>{inr(m.estimatedMrr)}</strong></div>
              <div className="flex flex-wrap justify-between">ARR <strong>{inr(m.estimatedArr)}</strong></div>
            </Link>
            <p className="text-xs text-slate-500 mt-3">Active recurring plans at current prices. Excludes trials, lifetime and overdue periods.</p>
          </section>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Schools today</h2>
          {accessible(user, '/schools') && <Link className="btn-primary" to="/schools?provision=1"><FiPlus />Provision School</Link>}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
          {tile('Registered schools', number(m.totalSchools), 'schools', m.pendingSchools + ' pending')}
          {tile('Active schools', number(m.activeSchools), 'active', 'Campus status')}
          {tile('Trial schools', number(m.trialSchools), 'trial', 'With current access')}
          {tile('Suspended schools', number(m.suspendedSchools), 'suspended')}
          {tile('Expired subscriptions', number(m.expiredSchools), 'expired', 'After applicable grace')}
          {tile('Upcoming renewals', number(m.upcoming), 'upcoming', 'Within 30 days')}
          {tile('Total students', number(m.totalStudents), 'usage', number(m.activeStudents) + ' active')}
          {tile('Total staff', number(m.totalStaff), 'usage', number(m.activeStaff) + ' active')}
          {tile('Support tickets open', number(m.openTickets), '/support', number(m.overdue) + ' overdue first replies')}
          {tile('Sales leads', number(m.totalLeads), user.role === 'super_admin' ? '/leads' : '/sales', number(m.newLeads) + ' awaiting follow-up')}
          <section className="card p-4 text-sm xl:col-span-2 space-y-2">
            <h3 className="font-bold flex items-center gap-2"><FiActivity className="text-teal-600" /> System health</h3>
            <p>Database {health.database} · {health.databaseBytes == null ? 'Storage unavailable' : (health.databaseBytes / 1048576).toFixed(2) + ' MiB including indexes'}</p>
            <p className="text-xs text-slate-500">API v{health.systemVersion} · {health.memoryUsedMb} MiB RAM · {Math.floor(health.uptimeSeconds / 60)} minutes uptime</p>
          </section>
        </div>
        <section className="card p-5"><h3 className="font-bold text-sm mb-3">Company activity in this period</h3>
          {data.recentActivity.length === 0 && <p className="text-sm text-slate-500">No company activity recorded.</p>}
          {data.recentActivity.map(event => <div key={event._id} className="flex items-center gap-3 flex-wrap text-xs py-3 border-t">
            <strong>{event.user?.name || 'Former employee'}</strong>
            <span className="break-all">{event.eventType === 'sign_in' ? 'Signed in' : event.httpMethod + ' ' + event.path + ' · ' + event.statusCode}</span>
            <time className="text-slate-500 ml-auto">{time(event.occurredAt)}</time>
          </div>)}
        </section>
      </>}
    </div>
  </ConsoleLayout>;
}
