import SubscriptionAddOns, { AddOnPrices } from '../components/SubscriptionAddOns';
import CampusManagement from '../components/CampusManagement';
import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import ConsoleLayout from '../components/ConsoleLayout';
import { platformApi } from '../api/platformApi';
import { moduleName } from '../moduleNames';

const tabs = ['Overview', 'Subscription', 'Usage', 'Users', 'Campuses', 'Billing', 'Activity', 'Integrations', 'Support', 'Settings'];
const date = value => value ? new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) + ' IST' : '—';
const limit = value => value === 0 ? 'Unlimited' : value ?? '—';
const address = a => [a?.street, a?.city, a?.state, a?.pincode, a?.country].filter(Boolean).join(', ');

function Facts({ rows }) {
  return <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    {rows.map(([key, value]) => <div key={key} className="min-w-0"><dt className="text-xs text-slate-500">{key}</dt>
      <dd className="mt-1 break-words font-semibold text-slate-900">{value === '' || value == null ? '—' : value}</dd></div>)}
  </dl>;
}

function FileUsage({ usage }) {
  const bytes = n => n.toLocaleString('en-IN') + ' bytes';
  const remaining = usage.limit === null ? null : Math.max(0, usage.limit - usage.bytes);
  return <section className="space-y-3 border-t pt-4">
    <h3 className="font-bold">Tracked file storage</h3>
    <p className="text-sm">{usage.files} stored {usage.files === 1 ? 'file' : 'files'} · {bytes(usage.bytes)} allocated{usage.limit ? ' of ' + usage.limit / 1e9 + ' GB' : ' · No assigned plan limit'}</p>
    {usage.limit > 0 && <progress aria-label="Allocated file storage" className="w-full h-2 accent-brand-600" value={usage.bytes} max={usage.limit} />}
    <Facts rows={[['School uploads',bytes(usage.upload)],['Generated files',bytes(usage.generated)],
      ['Help desk files',bytes(usage.support)],['In progress',bytes(usage.reserved)],['Needs reconciliation',bytes(usage.review)],
      ['Available',remaining === null ? 'No plan limit' : bytes(remaining)]]} />
    {remaining === 0 && <p className="text-sm text-amber-800">File limit reached. Clear managed files or update this subscription.</p>}
    <p className="text-sm text-slate-500">Counts source bytes tracked since file metering began. Pending uploads hold capacity. Legacy files and provider transformations are excluded.</p>
  </section>;
}

function Records({ columns, rows, empty }) {
  if (!rows.length) return <p className="text-slate-500">{empty}</p>;
  return <div className="overflow-x-auto"><table className="w-full text-left text-sm">
    <thead><tr>{columns.map(label => <th className="py-3 pr-5 text-xs text-slate-500" key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map(([id,...values]) => <tr key={id} className="border-t border-slate-100">
      {values.map((value, i) => <td key={columns[i]} className="py-3 pr-5">{value ?? '—'}</td>)}
    </tr>)}</tbody>
  </table></div>;
}

export default function SchoolProfilePage() {
  const { id } = useParams();
  const [query, setQuery] = useSearchParams();
  const tab = tabs.includes(query.get('tab')) ? query.get('tab') : tabs[0];
  const [data, setData] = useState();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);
  const [note, setNote] = useState('');
  const [flags, setFlags] = useState({});
  const refresh = () => setReload(n => n + 1);
  useEffect(() => {
    let live = true;
    setError('');
    setData(null);
    platformApi.getSchoolById(id).then(({ data: response }) => {
      if (!live) return;
      setData(response.data);
      setFlags(response.data.effectiveModules);
      setNote('');
    }).catch(err => { if (live) setError(err.response?.data?.message || 'Could not load school profile.'); });
    return () => { live = false; };
  }, [id, reload]);
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      if (tab === 'Settings') {
        const changed = Object.fromEntries(Object.entries(flags).filter(([key, value]) => data.allowedModules.includes(key) && value !== data.effectiveModules[key]));
        await platformApi.updateSchoolFeatures(id, changed);
        toast.success('School access updated');
      } else {
        await platformApi.reviewSchool(id, { version: data.version, previous: data.review?._id || null, verified: !data.verified, note });
        toast.success('Review recorded');
      }
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to save changes.');
    } finally { setBusy(false); }
  }
  const sub = data?.subscription;
  const plan = sub?.plan;
  const billing = <Link className="btn-secondary" to={'/billing?school=' + id}>Manage subscription and invoices</Link>;
  const review = data?.review;
  return <ConsoleLayout title={data?.name || 'School profile'} subtitle={data ? [data.code, data.address?.city, data.status].filter(Boolean).join(' · ') : 'Schools & Tenants'}
    actions={<Link className="btn-secondary" to="/schools">All schools</Link>}>
    {error ? <div role="alert">{error} <button className="btn-secondary" onClick={refresh}>Retry</button></div>
      : !data || data._id !== id ? <p>Loading school profile…</p> : <>
      {data.accessIssue && <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{data.accessIssue}</p>}
      <nav aria-label="School profile" className="mb-4 flex flex-wrap gap-2">
        {tabs.map(name => <button key={name} aria-current={name === tab ? 'page' : undefined}
          className={name === tab ? 'btn-primary' : 'btn-secondary'} onClick={() => setQuery({ tab: name })}>{name}</button>)}
      </nav>
      <section className="card p-5 sm:p-6 space-y-6 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">{tab}</h2>
          <button disabled={busy} className="text-brand-700 font-semibold" onClick={refresh}>Refresh profile</button>
        </div>
        {tab === 'Overview' && <>
          <Facts rows={[['School code',data.code],['Board',data.board],['Affiliation',data.affiliationNumber],
            ['Owner',data.owner?.name],['Email',data.owner?.email],['Mobile',data.owner?.mobile],
            ['Registered address',address(data.address)],['Primary administrator',data.admin?.name],['Created',date(data.createdAt)]]} />
          <form className="space-y-3 border-t border-slate-200 pt-5" onSubmit={save}>
            <h3 className="font-bold">{data.verified ? 'School verified' : review?.verified ? 'Details changed · review required' : 'Awaiting verification'}</h3>
            {review && <p className="break-words text-slate-600">Last review by {review.reviewer?.name || 'Former administrator'} · {date(review.createdAt)} · {review.note}</p>}
            <label className="label">Review note<input required maxLength={500} className="input mt-2" value={note} onChange={e => setNote(e.target.value)} placeholder="Record how you checked the school details or why verification is being withdrawn" /></label>
            <button disabled={busy || !note.trim()} className="btn-primary">{data.verified ? 'Withdraw verification' : 'Verify school'}</button>
          </form>
        </>}
        {tab === 'Subscription' && <>
          {sub ? <Facts rows={[['Plan',plan?.name],['Status',sub.effectiveStatus],['Cycle',plan?.billingCycle],
            ['Plan price',plan && plan.currency + ' ' + plan.price],['Grace period',sub.gracePeriodDays + ' days'],
            [sub.status === 'trial' ? 'Trial ends' : 'Current period ends',sub.status === 'trial' ? date(sub.trialEndsAt) : plan?.billingCycle === 'lifetime' ? 'Lifetime' : date(sub.currentPeriodEnd)],
            ['Grace ends',date(sub.graceEndsAt)],['Last payment',date(sub.lastPaymentAt)],['Renewal request',sub.autoRenew ? 'Automatic preparation' : 'Manual']]} /> : <p>No subscription recorded.</p>}
          {sub && billing}
          {sub && <SubscriptionAddOns school={data} refresh={refresh} />}
          <h3 className="font-bold">Recent subscription changes</h3>
          <Records columns={['When','Operator','Action','Status','Reference or reason']} rows={data.events.map(e =>
            [e._id, date(e.createdAt), e.actor?.name || 'Former operator', e.action, (e.before?.status || 'Unassigned') + ' → ' + e.after.status, e.reason])}
            empty="No recorded changes since history tracking began." />
        </>}
        {tab === 'Usage' && <>
          <Records columns={['Records','Active','Total','Plan limit','Record bytes']} rows={['students','staff','users'].map(key => [
            key, key, data.usage[key].active, data.usage[key].total,
            limit(key === 'students' ? sub?.studentQuotaOverride ?? plan?.maxStudents : key === 'staff' ? plan?.maxStaff : null),
            data.usage[key].bytes.toLocaleString('en-IN')])} />
          <p className="text-slate-600">{data.usage.bytes.toLocaleString('en-IN')} bytes of student, staff and user records in MongoDB. Files, indexes and other collections are excluded.</p>
          <Facts rows={[['Campus allowance',plan?.maxCampuses]]} />
          {data.usage.storage && <FileUsage usage={data.usage.storage} />}
        </>}
        {tab === 'Users' && <>
          <Records columns={['Administrator','Role','Email','Access']} rows={data.admins.map(u => [u._id,u.name,u.role.replaceAll('_',' '),u.email,u.isActive ? 'Active' : 'Inactive'])} empty="No school administrators assigned." />
          <Link className="btn-secondary" to={'/users?school=' + id}>Manage school administrators</Link>
        </>}
        {tab === 'Campuses' && <>
          <Facts rows={[['Registered campus',data.name],['Address',address(data.address)],['Campus code',data.code]]} />
          <Records columns={['Academic year','From','To','Current']} rows={data.sessions.map(s => [s._id,s.sessionName,date(s.startDate),date(s.endDate),s.isCurrent ? 'Yes' : 'No'])} empty="No academic years registered." />
        </>}
        {['Users', 'Campuses'].includes(tab) && <CampusManagement key={id + tab} school={data} tab={tab} refresh={refresh} />}
        {tab === 'Billing' && <>
          <Records columns={['Invoice','Plan','Amount','Status','Paid on','Reference']} rows={(sub?.invoices || []).slice().reverse().map(i => [
            i._id,i.invoiceNumber,<div>{i.planName}<AddOnPrices items={i.addOns} /></div>,i.currency + ' ' + i.amount,i.status,date(i.paidAt),i.paymentReference])} empty="No invoices for this school." />
          {sub && billing}
        </>}
        {tab === 'Activity' && <Records columns={['Latest 25 events','Role','Action','Resource','HTTP status']} rows={data.activity.map(a => [
          a._id,date(a.occurredAt),a.role,a.action || a.eventType,a.resource || '—',a.statusCode])} empty="No recorded school activity." />}
        {tab === 'Integrations' && <Facts rows={[['Subdomain',data.subdomain],['Custom domain',data.customDomain],
          ['Domain verification',!data.customDomain ? 'No custom domain' : data.domainVerified ? 'Verified' : 'Pending'],
          ['Branding',data.branding?.identity?.schoolName],['Branding updated',date(data.branding?.updatedAt)]]} />}
        {tab === 'Support' && <Records columns={['Latest 25 tickets','Priority','Status','Updated']} rows={data.tickets.map(t => [
          t._id,<Link className="text-brand-700 underline" to={'/support?ticket=' + t._id}>{t.subject}</Link>,t.priority,t.status,date(t.updatedAt)])} empty="No support tickets for this school." />}
        {tab === 'Settings' && <form onSubmit={save} className="space-y-4">
          <p className="text-slate-600">Choose the modules this school can use. Plan restrictions apply before school permissions.</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{Object.keys(flags).map(key => {
            const locked = !data.allowedModules.includes(key);
            return <label key={key} className="flex gap-3 items-center rounded-xl border border-slate-200 p-3">
              <input className="accent-brand-600" type="checkbox" disabled={locked || busy} checked={flags[key]} onChange={e => setFlags({ ...flags, [key]: e.target.checked })} />
              <span>{moduleName(key)}{locked && <small className="block text-slate-500">Excluded by plan</small>}</span>
            </label>;
          })}</div>
          <button className="btn-primary" disabled={busy || !Object.keys(flags).some(k => flags[k] !== data.effectiveModules[k])}>Save module access</button>
        </form>}
      </section>
    </>}
  </ConsoleLayout>;
}
