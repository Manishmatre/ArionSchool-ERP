import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

const root = '/platform-admin/promotions';
const day = time => new Date(+new Date(time) + 19800000).toISOString().slice(0,10);
const fail = err => toast.error(err.response?.data?.message || 'Could not complete this operation.');
export const rupees = paise => '₹' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 });

export function Promotions({ plans, manage }) {
  const [listing, setListing] = useState(null);
  const [reload, setReload] = useState(0);
  const [search, setSearch] = useState('');
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => {
      api.get(root, { params: { page, search, archived } })
        .then(({ data }) => { if (live) setListing(data); })
        .catch(err => { if (live) { fail(err); setListing(null); } });
    }, 180);
    return () => { live = false; clearTimeout(timer); };
  }, [page, search, archived, reload]);

  function edit(row) {
    setForm(row ? { _id: row._id, revision: row.revision, code: row.code, plan: row.plan?._id || '', type: row.type,
      value: row.value / 100, limit: row.limit, from: day(row.from), to: day(+new Date(row.until) - 1) }
      : { code: '', plan: '', type: 'percent', value: '', limit: '', from: day(Date.now()), to: '' });
  }
  async function save(row, remove) {
    if (busy || (remove && !window.confirm('Archive ' + row.code + '? Existing reservations will still be honored.'))) return;
    setBusy(true);
    try {
      if (remove) await api.delete(root + '/' + row._id, { data: { revision: row.revision } });
      else {
        const payload = { ...row, limit: Number(row.limit) };
        if (row._id) await api.patch(root + '/' + row._id, payload);
        else await api.post(root, payload);
      }
      setForm(null);
      setSearch('');
      setPage(1);
      setArchived(false);
      setReload(n => n + 1);
      toast.success(remove ? 'Code archived' : 'Promotion saved');
    } catch (error) {
      fail(error);
      if (error.response?.status === 409) setReload(n => n+1);
    } finally { setBusy(false); }
  }
  const bind = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  return <section className="card p-5 space-y-4">
    <div className="flex items-center flex-wrap gap-3">
      <h2 className="text-lg font-bold mr-auto">Promotional codes</h2>
      <input className="input max-w-52" aria-label="Search promotion codes" placeholder="Find a code" maxLength={32} value={search}
        onChange={e => { setSearch(e.target.value); setPage(1); }} />
      <label className="text-sm"><input type="checkbox" checked={archived} onChange={e => { setArchived(e.target.checked); setPage(1); }} /> Archived only</label>
      {manage && <button className="btn-primary" disabled={busy} onClick={() => edit()}>New promotion</button>}
    </div>
    <p className="text-sm text-slate-600">Apply a code from Subscriptions for one invoice per school. Reservations use a slot immediately and keep their agreed price after the offer closes.</p>
    {form && <form className="rounded-xl border p-4 space-y-4" onSubmit={e => { e.preventDefault(); save(form, false); }}>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <label className="label">Promotion code<input className="input mt-1 uppercase" required minLength={3} maxLength={32}
          disabled={!!form._id} {...bind('code')} /></label>
        <label className="label">Eligible plan<select className="input mt-1" aria-label="Eligible plan" {...bind('plan')}>
          <option value="">All INR plans</option>{plans.filter(p => p.isActive || p._id === form.plan).map(p =>
            <option key={p._id} value={p._id}>{p.name}</option>)}</select></label>
        <label className="label">Discount type<select className="input mt-1" aria-label="Discount type" {...bind('type')}>
          <option value="percent">Percentage</option><option value="fixed">Fixed amount in INR</option></select></label>
        <label className="label">Discount {form.type === 'percent' ? '(%)' : '(INR)'}<input className="input mt-1" type="number" required min="0.01"
          max={form.type === 'percent' ? '99.99' : '999999999.99'} step="0.01" {...bind('value')} /></label>
        <label className="label">Maximum uses<input type="number" className="input mt-1" required min="1" max="10000000" {...bind('limit')} /></label>
        <label className="label">Start date (IST)<input type="date" className="input mt-1" required {...bind('from')} /></label>
        <label className="label">Last date (IST)<input type="date" className="input mt-1" required min={form.from} {...bind('to')} /></label>
      </div>
      <div className="flex gap-2"><button disabled={busy} className="btn-primary">Save promotion</button>
        <button type="button" className="btn-secondary" onClick={() => setForm(null)}>Cancel</button></div>
    </form>}
    {!listing ? <button className="btn-secondary" onClick={() => setReload(n => n+1)}>Reload codes</button> :
      !listing.data.length ? <p>No matching codes.</p> : listing.data.map(row => <article key={row._id} className="border-t py-3 flex flex-wrap items-center gap-4 text-sm">
        <div className="mr-auto"><strong>{row.code}</strong> · {row.type === 'fixed' ? rupees(row.value) : row.value / 100 + '%'} off · {row.plan?.name || 'All INR plans'}
          <p className="text-slate-500">{day(row.from)} to {day(+new Date(row.until)-1)} IST · {row.archived ? 'Archived' :
            new Date(row.until) <= new Date() ? 'Closed' : new Date(row.from) > new Date() ? 'Scheduled' :
              row.reserved + row.used >= row.limit ? 'Fully allocated' : 'Available'}</p></div>
        <p>{row.used} used · {row.reserved} reserved · {row.limit} maximum</p>
        {manage && !row.archived && <><button disabled={busy} className="btn-secondary" onClick={() => edit(row)}>Edit</button>
          <button disabled={busy} className="btn-danger" onClick={() => save(row, true)}>Archive</button></>}
      </article>)}
    {listing?.pages > 1 && <div className="flex items-center gap-3 text-sm">
      <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page-1)}>Previous</button>
      Page {listing.page} of {listing.pages}
      <button className="btn-secondary" disabled={page >= listing.pages} onClick={() => setPage(page+1)}>Next</button>
    </div>}
  </section>;
}

export function DiscountDialog({ sub, close, reload }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const remove = !!sub.discount;
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const result = await api.request({ method: remove ? 'DELETE' : 'PUT',
        url: '/platform-admin/subscriptions/' + sub.school._id + '/discount',
        data: { code, version: sub.updatedAt } });
      toast.success('Next payment · ' + rupees(result.data.data.amountPaise));
      close();
      await reload();
    } catch (error) {
      fail(error);
      if (error.response?.status === 409) await reload();
    } finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
    <form role="dialog" aria-label="Invoice discount" className="card p-6 space-y-4 max-w-md w-full" onSubmit={submit}>
      <h2 className="font-bold">Next invoice · {sub.school.name}</h2>
      <p className="text-sm">{sub.plan.name} · Current amount {rupees(sub.amountPaise)}</p>
      {remove ? <p>Remove {sub.discount.code} and restore the price to {rupees(sub.amountPaise + sub.discount.saving)}?</p> :
        <label className="label block">Promotional code<input required minLength={3} maxLength={32} className="input uppercase mt-2"
          value={code} onChange={e => setCode(e.target.value)} /></label>}
      <p className="text-sm text-slate-500">This changes the base price for the next invoice only. Add-ons are charged separately. No payment will be taken.</p>
      <div className="flex gap-2"><button className="btn-primary" disabled={busy}>{remove ? 'Remove reservation' : 'Reserve discount'}</button>
        <button type="button" className="btn-secondary" onClick={close}>Cancel</button></div>
    </form>
  </div>;
}
