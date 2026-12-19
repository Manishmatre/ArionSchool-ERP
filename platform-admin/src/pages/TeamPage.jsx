import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../api/platformApi';
import TeamRoles, { Grants } from '../components/TeamRoles';
import ConsoleLayout from '../components/ConsoleLayout';

const base = '/platform-admin/team';
const fail = err => toast.error(err.response?.data?.message || 'Could not complete this operation.');
const labels = { overview: 'View business dashboard', reports: 'Read and export company reports', 'reports.schedule': 'Manage scheduled reports and downloads',
  support: 'View assigned tickets', 'support.manage': 'Respond and update tickets', 'support.all': 'See all tickets and assign with manage access',
  sales: 'View assigned sales leads', 'sales.all': 'See all leads and assign with edit access', 'sales.edit': 'Update sales pipeline',
  finance: 'View subscription billing', 'finance.write': 'Record payments, expenses and refund requests', health: 'View system health' };

export function ActivatePage({ school = false }) {
  const login = (import.meta.env.VITE_ERP_APP_URL || 'http://localhost:3000').replace(/\/$/, '') + '/login';
  const [token] = useState(() => location.hash.slice(1));
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async event => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (form.get('password') !== form.get('repeat')) return toast.error('Passwords must match.');
    setBusy(true);
    try {
      await api.post(school ? '/platform-admin/public/campus-activate' : '/platform-admin/public/activate', { token, password: form.get('password') });
      history.replaceState(null, '', location.pathname);
      setDone(true);
    } catch (error) { fail(error); } finally { setBusy(false); }
  };
  return <main className="min-h-screen grid place-items-center bg-slate-950 p-4">
    <section className="card p-7 max-w-md w-full space-y-5">
      <p className="text-brand-700 font-semibold">{school ? 'School administrator' : 'ArionexTech · Company portal'}</p>
      <h1 className="text-xl font-bold">{done ? 'Account activated' : 'Activate your account'}</h1>
      {!done && (!token ? <p>Open your private invitation to set a password.</p> :
        <form onSubmit={submit} className="space-y-4">
          <label className="label">New password<input name="password" type="password" className="input mt-1" autoComplete="new-password" minLength={10} maxLength={72} required /></label>
          <label className="label">Confirm password<input name="repeat" type="password" className="input mt-1" autoComplete="new-password" required /></label>
          <button disabled={busy} className="btn-primary">Activate account</button>
        </form>)}
      {school ? <a className="block text-brand-700" href={login} referrerPolicy="no-referrer">Sign in to school</a>
        : <Link className="block text-brand-700" to="/login">Sign in</Link>}
    </section>
  </main>;
}

export default function TeamPage() {
  const [result, setResult] = useState();
  const [form, setForm] = useState();
  const [invite, setInvite] = useState('');
  const [mail, setMail] = useState('off');
  const [events, setEvents] = useState();
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const load = () => api.get(base).then(r => setResult(r.data)).catch(fail);
  useEffect(() => { load(); }, []);
  async function save(record, action) {
    if (['disable','invite'].includes(action) && !window.confirm(action === 'disable' ?
      'Disable this account and revoke its sessions and invitations?' : 'Invalidate the previous link and issue a fresh invitation?')) return;
    setBusy(true);
    try {
      const response = record._id ? await api.patch(base + '/' + record._id, { ...record, action }) : await api.post(base, record);
      setForm(null);
      setMail(response.data.mail || 'off');
      setInvite(response.data.token ? location.origin + '/activate#' + response.data.token : '');
      toast.success('Team updated');
      await load();
    } catch (error) { fail(error); } finally { setBusy(false); }
  }
  const users = result?.data.filter(person => [person.name, person.email, person.department, person.job, person.status, ...(person.roles || [])]
    .some(field => field.toLowerCase().includes(search.toLowerCase())));
  const edit = value => {
    setInvite(''); setEvents(null);
    setForm(value && { ...value, roles: value.roles?.length ? value.roles : value.job ? [value.job] : [], roleRevision: result.roleRevision });
  };
  const selectRoles = roles => {
    const permissions = [...new Set(roles.flatMap(role => result.templates[role]))];
    setForm({ ...form, job: roles[0] || '', roles, permissions });
  };
  return <ConsoleLayout title="Company team" subtitle="Employee access and activity" actions={
    <button className="btn-primary" disabled={!result} onClick={() => edit({ job: '', permissions: [] })}>Invite employee</button>}>
    <div className="space-y-4">
      {result && !form && !invite && <TeamRoles result={result} labels={labels} reload={load} />}
      {invite && <section className="card p-5 space-y-3 border-brand-300" role="dialog" aria-label="Invitation ready">
        <h2 className="font-bold">Private invitation</h2><p className="text-sm">Share this one-time link securely. It expires in 48 hours. {mail === 'accepted'
          ? 'The mail server accepted this invitation. Inbox delivery is unconfirmed.'
          : mail === 'unconfirmed' ? 'Email sending could not be confirmed. Use the private link.'
          : mail === 'unconfigured' ? 'Email setup is incomplete. No email was sent.' : 'No email was sent.'}</p>
        <input className="input" aria-label="Activation link" value={invite} readOnly onFocus={e => e.target.select()} />
        <button className="btn-secondary" onClick={() => setInvite('')}>Close invitation</button>
      </section>}
      {form && <form className="card p-5 space-y-4" onSubmit={e => { e.preventDefault(); save(form, 'edit'); }}>
        <h2 className="font-bold">{form._id ? 'Edit employee' : 'Invite a company employee'}</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {['name','email','department','designation'].map(key => <label key={key} className="label capitalize">{key}
            <input name={key} type={key === 'email' ? 'email' : 'text'} required className="input mt-1" value={form[key] || ''}
              disabled={!!form._id && key === 'email'} onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>)}
          <label className="label">Role template<select name="job" className="input mt-1" required value={form.job}
            onChange={e => selectRoles(e.target.value ? [e.target.value] : [])}>
            <option value="">Choose role</option>{Object.keys(result.templates).map(job => <option key={job}>{job}</option>)}
          </select></label>
        </div>
        {form.job && <>
          <fieldset className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
            <legend className="font-semibold mb-2">Additional roles</legend>
            {Object.keys(result.templates).filter(role => role !== form.job).map(role =>
              <label className="flex gap-2 items-start" key={role}>
                <input type="checkbox" checked={form.roles.includes(role)} onChange={e =>
                  selectRoles(e.target.checked ? [...form.roles, role] : form.roles.filter(name => name !== role))} />{role}
              </label>)}
          </fieldset>
          <p className="text-xs text-slate-600">Changing the role selection restores the combined defaults. Review individual exceptions below before saving.</p>
          <Grants labels={labels} grants={result.grants} value={form.permissions} change={permissions => setForm({ ...form, permissions })} />
        </>}
        <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{form._id ? 'Save employee' : 'Create invitation'}</button>
          <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button></div>
      </form>}
      {events && <section className="card p-5"><button className="btn-secondary float-right" onClick={() => setEvents(null)}>Close history</button>
        <h2 className="font-bold mb-4">{events.name} · Recent activity</h2>{!events.data.length && !events.access.length && <p>No recorded activity.</p>}
        {events.access.map(row => <div className="py-2 border-t text-sm" key={row._id}>
          <p>{new Date(row.at).toLocaleString()} · {row.actor?.name || 'Former employee'} · {row.action}</p>
          {!!row.roles.length && <p>{row.roles.join(' · ')}</p>}
          {(row.before.length > 0 || row.after.length > 0) && <p className="text-slate-500">{row.before.join(', ') || 'None'} → {row.after.join(', ') || 'None'}</p>}
        </div>)}
        {events.data.map(row => <p className="py-2 border-t text-sm break-all" key={row._id}>{new Date(row.occurredAt).toLocaleString()} · {row.eventType === 'sign_in' ? 'Signed in' : [row.httpMethod, row.path, row.statusCode].join(' ')}</p>)}
      </section>}
      <section className="card p-5">
        <input className="input max-w-md mb-4" aria-label="Search team" placeholder="Search employees, roles and departments" value={search} onChange={e => setSearch(e.target.value)} />
        {!result ? <button className="btn-secondary" onClick={load}>Reload team</button> : !users.length ? <p>No employees found.</p> : users.map(person =>
          <article key={person._id} className="flex items-center flex-wrap gap-4 border-t py-4 text-sm">
            <div className="mr-auto"><strong>{person.name}</strong> · {person.status}<p className="text-slate-500 break-all">{person.email}</p></div>
            <div><p>{person.roles?.length ? person.roles.join(' · ') : person.job}</p><span className="text-slate-500">{person.department} · {person.designation}</span></div>
            <button className="btn-secondary" onClick={() => edit(person)}>Edit</button>
            <button className="btn-secondary" onClick={() => api.get(base + '/' + person._id + '/activity').then(r => { edit(null); setEvents({ name: person.name, data: r.data.data, access: r.data.access }); }).catch(fail)}>Activity</button>
            {person.status !== 'active' && <button disabled={busy} className="btn-secondary" onClick={() => save(person, 'invite')}>Reinvite</button>}
            {person.status !== 'inactive' && <button disabled={busy} className="btn-danger" onClick={() => save(person, 'disable')}>Deactivate</button>}
          </article>)}
      </section>
    </div>
  </ConsoleLayout>;
}
