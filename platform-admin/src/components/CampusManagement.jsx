import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

const base = id => '/platform-admin/schools/' + id + '/campus';
const label = campus => campus.name + ' · ' + campus.code;
const fail = error => error.response?.data?.message || 'Could not reach the server. Please retry.';

function Campuses({ id, group, busy, submit }) {
  const [code, setCode] = useState('');
  const [candidate, setCandidate] = useState(null);
  const [finding, setFinding] = useState(false);
  const main = group.main === id;
  async function lookup(event) {
    event.preventDefault();
    setCandidate(null);
    setFinding(true);
    try { setCandidate((await api.get(base(id) + '/find', { params: { code } })).data.data); }
    catch (error) { toast.error(fail(error)); }
    finally { setFinding(false); }
  }
  function change(campus, attach) {
    if (!attach && !window.confirm('Detach ' + label(campus) + '? Pending moves for this branch will be revoked.')) return;
    submit(() => api.request({ url: base(id) + '/branches/' + campus._id, method: attach ? 'PUT' : 'DELETE',
      data: { code: campus.code } }), attach ? 'Branch linked' : 'Branch detached', () => { setCandidate(null); setCode(''); });
  }
  const campuses = [...group.campuses].sort((a,b) => Number(b._id === group.main) - Number(a._id === group.main));
  return <>
    <div><h3 className="font-semibold">Campus group · {campuses.length} of {group.capacity} in use</h3>
      <p className="text-sm text-slate-600">Each campus keeps its own logins, records, settings and subscription. The main campus plan limits the group size.</p></div>
    {campuses.map(c => <div key={c._id} className="flex flex-wrap items-center gap-2 border-t pt-3 text-sm">
      <div className="mr-auto"><Link className="font-semibold text-brand-700" to={'/schools/' + c._id + '?tab=Campuses'}>{label(c)}</Link>
        <p className="text-slate-500">{[c._id === group.main ? 'Main campus' : 'Branch', c.address?.city, c.status].filter(Boolean).join(' · ')}</p></div>
      <Link className="btn-secondary" to={'/schools/' + c._id + '?tab=Settings'}>Settings</Link>
      <Link className="btn-secondary" to={'/schools/' + c._id + '?tab=Users'}>Administrators</Link>
      {main && c._id !== id && <button disabled={busy} className="btn-danger" onClick={() => change(c, false)}>Detach branch</button>}
    </div>)}
    {!main ? <p className="text-sm">Open the main campus to link or detach branches.</p>
      : campuses.length >= group.capacity ? <Link to={'/billing?school=' + id} className="text-brand-700 underline text-sm">Campus limit reached. Review the subscription</Link> :
      <form className="space-y-3 border-t pt-4" onSubmit={lookup}>
        <div className="flex flex-wrap items-end gap-2">
          <label className="label">Existing school code<input className="input mt-1" required maxLength={32} value={code}
            disabled={busy || finding} onChange={e => { setCode(e.target.value); setCandidate(null); }} /></label>
          <button className="btn-secondary" disabled={busy || finding}>Find campus</button>
        </div>
        {candidate && <div className="flex flex-wrap items-center gap-4 text-sm">
          <strong>{label(candidate)} · {candidate.address?.city} · {candidate.status}</strong>
          <button className="btn-primary" type="button" disabled={busy || candidate.status !== 'active'} onClick={() => change(candidate, true)}>Link branch</button>
        </div>}
      </form>}
  </>;
}

function Administrators({ school, group, busy, submit, refresh }) {
  const id = school._id;
  const primary = school.admin;
  const choices = school.admins.filter(a => a._id !== primary?._id && a.isActive && a.role === 'school_admin');
  const other = group.campuses.filter(c => c._id !== id && c.status === 'active');
  const [sourceUser, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [account, setAccount] = useState('');
  const [keep, setKeep] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  function transfer(e) {
    e.preventDefault();
    const candidate = choices.find(a => a._id === account);
    if (!candidate || !window.confirm('Make ' + candidate.name + ' primary for ' + school.name + '? ' +
        (primary ? primary.name + (keep ? ' will retain access.' : ' will be disabled.') : ''))) return;
    submit(() => api.post(base(id) + '/primary', { primary: primary?._id || null, account, keepPrevious: keep }),
      'Administrator assigned', refresh);
  }
  function invite(e) {
    e.preventDefault();
    const payload = sourceUser ? { source: id, sourceUser, email } : { name, email };
    submit(() => api.post(base(sourceUser ? target : id) + '/invitations', payload), 'Private invitation created',
      () => { setSource(''); setTarget(''); setName(''); setEmail(''); });
  }
  function revise(item, revoke) {
    if (revoke && !window.confirm('Revoke the invitation for ' + item.email + '?')) return;
    submit(() => api.request({ url: base(item.school) + '/invitations/' + item._id,
      method: revoke ? 'DELETE' : 'PATCH', data: { revision: item.revision } }),
    revoke ? 'Invitation revoked' : 'Previous link replaced');
  }
  return <>
    <div><h3 className="font-semibold">Primary administrator</h3>
      <p className="text-sm">{primary ? primary.name + ' · ' + primary.email : 'Unassigned'}</p></div>
    {choices.length ? <form onSubmit={transfer} className="space-y-3">
      <label className="label block">New primary administrator<select aria-label="New primary administrator" required className="input mt-1" value={account} onChange={e => setAccount(e.target.value)}>
        <option value="">Select an active administrator</option>
        {choices.map(a => <option key={a._id} value={a._id}>{a.name} · {a.email}</option>)}
      </select></label>
      {primary?.isActive && <label className="block text-sm"><input type="checkbox" checked={keep} onChange={e => setKeep(e.target.checked)} /> Keep the previous administrator active</label>}
      <p className="text-xs text-slate-600">Both accounts must sign in again. Existing permissions stay with each account. The registered school contact stays unchanged.</p>
      <button className="btn-primary" disabled={busy || !account}>Transfer primary access</button>
    </form> : <p className="text-sm text-slate-500">Activate another school administrator here to transfer primary access.</p>}
    <form onSubmit={invite} className="border-t pt-4 space-y-3">
      <h3 className="font-semibold">Invite a school administrator</h3>
      {other.length > 0 && choices.length > 0 && <label className="label block">Assignment<select aria-label="Assignment" className="input mt-1" value={sourceUser}
        onChange={e => { setSource(e.target.value); setEmail(''); setTarget(''); }}>
        <option value="">New administrator for {school.name}</option>
        {choices.map(a => <option key={a._id} value={a._id}>Reassign {a.name} · {a.email}</option>)}
      </select></label>}
      {sourceUser && <p className="text-sm text-slate-600">Activation disables the original login. The new campus gets a separate administrator account. School data and custom grants stay behind.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {sourceUser ? <label className="label">Destination campus<select aria-label="Destination campus" className="input mt-1" required value={target} onChange={e => setTarget(e.target.value)}>
          <option value="">Choose a campus</option>{other.map(c => <option key={c._id} value={c._id}>{label(c)}</option>)}
        </select></label> : <label className="label">Administrator name<input className="input mt-1" required maxLength={90} value={name} onChange={e => setName(e.target.value)} /></label>}
        <label className="label">New login email<input type="email" required maxLength={180} className="input mt-1" value={email} onChange={e => setEmail(e.target.value)} /></label>
      </div>
      <p className="text-xs text-slate-500">Share the private link directly with the verified recipient. The link expires in 48 hours.</p>
      <button className="btn-primary" disabled={busy}>Create private invitation</button>
    </form>
    {group.invitations.map(item => <div key={item._id} className="flex flex-wrap gap-2 items-center border-t pt-3 text-sm">
      <div className="mr-auto break-all"><strong>{item.name} · {item.email}</strong>
        <p>{item.source && 'Reassignment to ' + group.campuses.find(c => c._id === item.school)?.name + ' · '}
          {new Date(item.expiresAt) <= new Date() ? 'Expired ' : 'Expires '}{new Date(item.expiresAt).toLocaleString()}</p></div>
      <button disabled={busy} className="btn-secondary" onClick={() => revise(item, false)}>Replace link</button>
      <button disabled={busy} className="btn-danger" onClick={() => revise(item, true)}>Revoke</button>
    </div>)}
  </>;
}

export default function CampusManagement({ school, tab, refresh }) {
  const [group, setGroup] = useState();
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [link, setLink] = useState('');
  useEffect(() => {
    let live = true;
    setError('');
    api.get(base(school._id), { params: { page } }).then(result => {
      if (live) setGroup(result.data.data);
    }).catch(e => { if (live) setError(fail(e)); });
    return () => { live = false; };
  }, [school._id, page, reload]);

  async function submit(operation, message, after) {
    if (busy) return;
    setBusy(true);
    try {
      const { data } = await operation();
      setLink(data.token ? window.location.origin + '/school-invite#' + data.token : '');
      setPage(1);
      setReload(n => n + 1);
      toast.success(message);
      after?.();
    } catch (e) { toast.error(fail(e)); }
    finally { setBusy(false); }
  }
  const props = { id: school._id, school, group, busy, submit, refresh };
  return <section className="space-y-4 border-t pt-4">
    {link && <div role="status" className="space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
      <label className="label block">Private activation link<input readOnly className="input mt-1" value={link} onFocus={e => e.target.select()} /></label>
      <p>Save this link now. Replacing it invalidates the previous one.</p>
      <div className="flex gap-2">
        <button className="btn-secondary" onClick={async () => {
          try { await navigator.clipboard.writeText(link); toast.success('Link copied'); }
          catch { toast.error('Select the activation link and copy it manually.'); }
        }}>Copy link</button>
        <button className="btn-secondary" onClick={() => setLink('')}>Dismiss</button>
      </div>
    </div>}
    {error ? <p role="alert">{error} <button className="btn-secondary" onClick={() => setReload(n => n+1)}>Retry</button></p>
      : !group ? <p>Loading campus management…</p> : <>
        {tab === 'Users' ? <Administrators {...props} /> : <Campuses {...props} />}
        <div className="border-t pt-4">
          <h3 className="font-semibold">Campus and access history</h3>
          {!group.events.length && <p className="text-sm text-slate-500">No changes recorded.</p>}
          {group.events.map(e => <div key={e._id} className="py-2 text-sm break-words">
            <strong>{e.action}</strong> · {e.summary}
            <p className="text-xs text-slate-500">{e.actorName} · {new Date(e.createdAt).toLocaleString()}</p>
          </div>)}
          {group.pages > 1 && <div className="flex items-center gap-3 text-sm">
            <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
            Page {group.page} of {group.pages}
            <button className="btn-secondary" disabled={page >= group.pages} onClick={() => setPage(page + 1)}>Next</button>
          </div>}
        </div>
      </>}
  </section>;
}
