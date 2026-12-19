import { useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

export function Grants({ labels, grants, value, change }) {
  function update(grant, checked) {
    const selected = new Set(value);
    if (checked) {
      selected.add(grant.split('.')[0]);
      selected.add(grant);
    } else {
      for (const key of selected) if (key === grant || key.startsWith(grant + '.')) selected.delete(key);
    }
    change([...selected]);
  }
  return <fieldset className="grid sm:grid-cols-2 gap-3 text-sm">
    <legend className="font-semibold mb-2">Effective permissions</legend>
    {grants.map(grant => <label key={grant} className="flex gap-2 items-start">
      <input type="checkbox" checked={value.includes(grant)} onChange={e => update(grant, e.target.checked)} />{labels[grant]}
    </label>)}
  </fieldset>;
}

export default function TeamRoles({ result, labels, reload }) {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const endpoint = '/platform-admin/team-roles';
  async function save(role, remove) {
    const count = result.data.filter(member => member.roles?.includes(role.name)).length;
    if (remove && !window.confirm('Delete the unused role ' + role.name + '?')) return;
    if (!remove && count && !window.confirm('Update access and sign out ' + count + ' assigned employee(s)?')) return;
    const data = { name: role.name, permissions: role.permissions, revision: result.roleRevision };
    setBusy(true);
    try {
      const response = remove ? await api.delete(endpoint, { data }) :
        role.editing ? await api.patch(endpoint, data) : await api.post(endpoint, data);
      toast.success(remove ? 'Role removed.' : 'Role saved · ' + response.data.changed + ' assignments updated');
      setForm(null);
      await reload();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Unable to update this role.');
      if (e.response?.status === 409) { setForm(null); await reload(); }
    } finally { setBusy(false); }
  }
  return <section className="card p-5 space-y-4">
    <div className="flex items-center justify-between flex-wrap gap-3">
      <div><h2 className="font-bold">Custom roles</h2>
        <p className="text-sm text-slate-600">Role updates apply to all assigned employees. Individual permission exceptions stay in effect.</p></div>
      <button className="btn-secondary" disabled={busy} onClick={() => setForm({ name: '', permissions: [] })}>New role</button>
    </div>
    {form && <form className="space-y-4" aria-label="Custom role" onSubmit={e => { e.preventDefault(); save(form); }}>
      <label className="label">Role name<input className="input max-w-md block mt-1" required maxLength={60}
        disabled={form.editing} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></label>
      <Grants labels={labels} grants={result.grants} value={form.permissions} change={permissions => setForm({ ...form, permissions })} />
      <div className="flex gap-2">
        <button className="btn-primary" disabled={busy || !form.permissions.length}>Save role</button>
        <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button>
      </div>
    </form>}
    {result.custom.map(role => <div className="flex flex-wrap gap-3 items-center border-t pt-3" key={role.name}>
      <div className="flex-1 text-sm min-w-52"><strong>{role.name}</strong>
        <p className="text-slate-600">{role.permissions.map(p => labels[p]).join(' · ')}</p></div>
      <button className="btn-secondary" disabled={busy} onClick={() => setForm({ ...role, editing: true })}>Edit role</button>
      <button className="btn-secondary" disabled={busy} onClick={() => save(role, true)}>Delete role</button>
    </div>)}
    {!!result.events.length && <details><summary className="text-sm cursor-pointer font-semibold">Recent role changes</summary>
      {result.events.map(event => <p key={event._id} className="my-2 text-sm">{new Date(event.at).toLocaleString()} · {event.actor?.name}
        {' '}· {event.action} · {event.role} · {event.before.join(', ') || 'None'} → {event.after.join(', ') || 'None'}</p>)}
    </details>}
  </section>;
}
