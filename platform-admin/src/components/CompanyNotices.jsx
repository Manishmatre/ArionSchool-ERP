import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { platformApi } from '../api/platformApi';

const empty = { title: '', message: '', link: '', priority: 'medium', recipients: 'school_admins', scheduledFor: '' };
const format = when => new Date(when).toLocaleString();
const localTime = when => {
  const time = new Date(when);
  return new Date(+time - time.getTimezoneOffset() * 60000).toISOString().slice(0,16);
};
const status = item => item.archivedAt ? 'archived' : item.status === 'sent' ? 'published' : item.status;

export default function CompanyNotices() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(0);
  const update = key => ({ target }) => setForm(old => ({ ...old, [key]: target.value }));
  const reset = () => { setForm(empty); setEditing(null); };
  const load = async () => {
    try { setItems((await platformApi.getBroadcasts()).data.data); }
    catch { toast.error('Could not load in-app announcements'); }
  };
  useEffect(() => { load(); }, []);
  const prepare = (item, copy = false) => {
    setEditing(copy ? null : item);
    setForm({ title: item.title, message: item.message, link: item.link || '', priority: item.priority,
      recipients: item.recipients, scheduledFor: !copy && item.status === 'scheduled' ? localTime(item.scheduledFor) : '' });
    document.getElementById('notice-title')?.focus();
  };
  const submit = async event => {
    event.preventDefault();
    const template = event.nativeEvent.submitter?.value === 'template';
    if (!template && !window.confirm(form.scheduledFor ? 'Schedule this in-app announcement?' : 'Publish to the selected inboxes now?')) return;
    setBusy(true);
    try {
      const data = { ...form, scheduledFor: !template && form.scheduledFor ? new Date(form.scheduledFor).toISOString() : null, template };
      if (editing) await platformApi.updateBroadcast(editing._id, { ...data, version: editing.version });
      else await platformApi.createBroadcast(data);
      toast.success(template ? 'Template saved' : data.scheduledFor ? 'Announcement scheduled' : 'Published in the app');
      reset();
      setFilter('');
      setSearch('');
      setPage(0);
      await load();
    } catch (err) { toast.error(err.response?.data?.message || 'Could not save announcement'); }
    finally { setBusy(false); }
  };
  const archive = async item => {
    if (!window.confirm('Archive this item? It will leave inboxes and any schedule will be cancelled.')) return;
    setBusy(true);
    try {
      await platformApi.deleteBroadcast(item._id);
      if (item._id === editing?._id) reset();
      await load();
    } catch { toast.error('Could not archive this item'); }
    finally { setBusy(false); }
  };

  const matches = items.filter(item => (!filter || status(item) === filter) &&
    (item.title + ' ' + item.message).toLowerCase().includes(search.trim().toLowerCase()));
  const index = Math.min(page, Math.max(0, Math.ceil(matches.length / 8) - 1));
  return (
    <section className="space-y-5 min-w-0" aria-label="In-app announcements">
      <form onSubmit={submit} className="card p-5 space-y-3">
        <h2 className="font-bold text-slate-900">{editing ? 'Edit announcement' : 'In-app announcements'}</h2>
        <p className="text-xs text-slate-600">Publish to school inboxes. Users can mute company announcements. Read counts reflect explicit acknowledgements.</p>
        <label className="label">Announcement title
          <input id="notice-title" className="input" maxLength={150} required value={form.title} onChange={update('title')} />
        </label>
        <label className="label">Announcement text
          <textarea rows={4} className="input" required maxLength={4000} value={form.message} onChange={update('message')} />
        </label>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="label">Audience
            <select className="input" value={form.recipients} onChange={update('recipients')}>
              <option value="school_admins">School administrators</option>
              <option value="students">Students</option>
              <option value="all">All school users</option>
            </select>
          </label>
          <label className="label">Priority
            <select className="input" value={form.priority} onChange={update('priority')}>
              {['low','medium','high','urgent'].map(key => <option key={key}>{key}</option>)}
            </select>
          </label>
        </div>
        <label className="label">Optional action link
          <input className="input" placeholder="https://… or /school/…" maxLength={1000} value={form.link} onChange={update('link')} />
        </label>
        <label className="label">Publish at ({Intl.DateTimeFormat().resolvedOptions().timeZone})
          <input type="datetime-local" className="input" value={form.scheduledFor} onChange={update('scheduledFor')} />
        </label>
        <div className="flex flex-wrap gap-2">
          {editing?.status !== 'template' && <button disabled={busy} className="btn-primary" type="submit">
            {form.scheduledFor ? 'Schedule announcement' : 'Publish now'}
          </button>}
          {(!editing || editing.status === 'template') && !form.scheduledFor &&
            <button disabled={busy} className="btn-secondary" type="submit" value="template">Save template</button>}
          {editing && <button disabled={busy} className="btn-secondary" type="button" onClick={reset}>Cancel edit</button>}
        </div>
      </form>
      <div className="card p-5 space-y-3">
        <div className="flex justify-between items-center gap-2">
          <h3 className="font-bold">History and templates ({matches.length})</h3>
          <button type="button" className="btn-secondary" onClick={load}>Refresh history</button>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">
          <input className="input" placeholder="Search announcements" value={search} onChange={e => { setSearch(e.target.value); setPage(0); }} />
          <select className="input" aria-label="Filter announcements" value={filter} onChange={e => { setFilter(e.target.value); setPage(0); }}>
            <option value="">All statuses</option>
            {['template','scheduled','published','failed','archived'].map(key => <option key={key}>{key}</option>)}
          </select>
        </div>
        {!matches.length && <p className="text-sm text-slate-500">No matching announcements.</p>}
        {matches.slice(index * 8, index * 8 + 8).map(item => (
          <article key={item._id} className="border-t py-3 space-y-2 text-sm break-words">
            <strong>{item.title}</strong>
            <p className="text-xs text-slate-600">{status(item)} · {item.recipients.replaceAll('_', ' ')} · {item.priority} · {format(item.archivedAt || item.sentAt || item.scheduledFor || item.updatedAt)}</p>
            <p className="whitespace-pre-wrap">{item.message}</p>
            {item.link && <p className="text-xs">{item.link}</p>}
            {item.status === 'sent' && <p>{item.readCount} marked read</p>}
            {item.failure && <p className="text-rose-700">{item.failure}</p>}
            <div className="flex flex-wrap gap-3 text-xs font-semibold text-brand-700">
              {!item.archivedAt && item.status !== 'sent' && <button disabled={busy} onClick={() => prepare(item)}>{item.status === 'failed' ? 'Review and retry' : 'Edit'}</button>}
              <button disabled={busy} onClick={() => prepare(item, true)}>{item.status === 'template' ? 'Use template' : 'Copy'}</button>
              {!item.archivedAt && <button disabled={busy} className="text-rose-700" onClick={() => archive(item)}>{item.status === 'scheduled' ? 'Cancel schedule' : 'Archive'}</button>}
            </div>
          </article>
        ))}
        {matches.length > 8 && <div className="flex items-center justify-between text-sm">
          <button disabled={!index} onClick={() => setPage(index - 1)}>Previous</button>
          <span>Page {index + 1} of {Math.ceil(matches.length / 8)}</span>
          <button disabled={(index + 1) * 8 >= matches.length} onClick={() => setPage(index + 1)}>Next</button>
        </div>}
      </div>
    </section>
  );
}
