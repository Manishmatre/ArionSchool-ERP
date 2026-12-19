import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';
import { rupees } from './Promotions';
import { today } from '../pages/ReportsPage';

const root = '/platform-admin/finance/';
const date = value => new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';
const parts = { taxable: 'Taxable', cgst: 'CGST', sgst: 'SGST', utgst: 'UTGST', igst: 'IGST', tax: 'Total tax' };
function decimal(value) {
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ''] = value.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
function useRecord(path) {
  const [record, setRecord] = useState();
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const refresh = () => { setRecord(undefined); setVersion(v => v + 1); };
  useEffect(() => {
    let live = true;
    api.get(path).then(r => { if (live) setRecord(r.data); })
      .catch(err => { if (live) setRecord({ error: err.response?.data?.message || 'Could not load record.' }); });
    return () => { live = false; };
  }, [path, version]);
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    try { await fn(); }
    catch (err) {
      toast.error(err.response?.data?.message || 'Could not confirm the operation. Check the record.');
      if (err.response?.status === 409) refresh();
    } finally { setBusy(false); }
  }
  return { record, busy, run, refresh };
}

function Frame({ record, busy, refresh, title, close, children }) {
  return <div className="fixed inset-0 z-50 p-4 bg-slate-900/60 flex items-center justify-center">
    <section role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl p-6 bg-white text-sm space-y-4">
      <div className="flex justify-between gap-3 items-center">
        <h2 className="font-bold text-lg">{title}</h2>
        <button className="btn-secondary" disabled={busy} onClick={close}>Close</button>
      </div>
      {!record ? <p>Loading…</p> : record.error ?
        <p>{record.error} <button className="btn-secondary" onClick={refresh}>Retry</button></p> : children}
    </section>
  </div>;
}

const labels = { issuer: 'Supplier name', gstin: 'Supplier GSTIN', issuerAddress: 'Supplier address',
  recipient: 'Recipient name', recipientGstin: 'Recipient GSTIN if registered', recipientAddress: 'Recipient address',
  place: 'Place of supply code', code: 'Service accounting code', rate: 'Total GST rate (%)' };
function ProfileForm({ record, save, busy }) {
  const { data, campus, history } = record;
  const [active, setActive] = useState(data?.active || false);
  const address = campus.address || {};
  const initial = data?.terms || { recipient: campus.name,
    recipientAddress: [address.street, address.city, address.state, address.pincode].filter(Boolean).join(', ') };
  const [form, setForm] = useState({ ...initial, rate: initial.rateBps ? String(initial.rateBps / 100) : '' });
  const input = key => ({ className: 'input mt-1', required: key !== 'recipientGstin', value: form[key] || '',
    onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const submit = e => {
    e.preventDefault();
    const rateBps = decimal(form.rate);
    if (active && (!rateBps || rateBps > 10000)) return toast.error('Use a positive approved rate with up to two decimal places.');
    save({ ...form, revision: data?.revision || 0, active, rateBps });
  };
  return <form onSubmit={submit} className="space-y-4">
    <p><strong>{campus.name}</strong> · {data?.active ? 'Enabled for new invoices' : 'No active GST profile'}</p>
    <p className="text-slate-600">Use finance-approved details for standard GST-inclusive subscriptions. The plan price stays the same. Earlier invoices retain their original tax details.</p>
    <label className="flex gap-2 items-center font-semibold"><input type="checkbox" checked={active}
      onChange={e => setActive(e.target.checked)} /> Apply GST to new invoices</label>
    {active && <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(labels).map(([key, label]) => <label key={key}>{label}
        <input {...input(key)} maxLength={key === 'place' ? 2 : key === 'code' ? 6 : key.toLowerCase().includes('gstin') ? 15 : 320} />
      </label>)}
      <label>Tax components<select {...input('regime')}><option value="">Choose…</option>
        {['IGST','CGST+SGST','CGST+UTGST'].map(mode => <option key={mode}>{mode}</option>)}
      </select></label>
    </div>}
    {(active || data?.active) && <>
      <label className="block">Approval reference<input {...input('approval')} maxLength={240} /></label>
      <button className="btn-primary" disabled={busy}>{active ? 'Save tax settings' : 'Disable GST'}</button>
    </>}
    {history.length > 0 && <details><summary className="cursor-pointer font-semibold">Recent tax settings</summary>
      {history.map(row => <p key={row._id} className="py-1">{date(row.at)} · {row.actor?.name || 'Former operator'} ·
        {' '}{row.active ? row.terms.regime + ' ' + row.terms.rateBps / 100 + '%' : 'Disabled'} · {row.approval}</p>)}
    </details>}
  </form>;
}

export function TaxSettings({ school, close }) {
  const path = root + 'tax/' + school;
  const state = useRecord(path);
  const save = body => state.run(async () => {
    await api.put(path, body);
    toast.success('Tax settings updated for future invoices.');
    close();
  });
  return <Frame title="GST settings" close={close} {...state}><ProfileForm {...state} save={save} /></Frame>;
}

function Split({ amounts }) {
  return amounts && <div className="flex flex-wrap gap-x-5 gap-y-1 my-2">
    {Object.entries(parts).map(([key, label]) => amounts[key] || key === 'taxable' || key === 'tax' ?
      <span key={key}>{label} {rupees(amounts[key])}</span> : null)}
  </div>;
}

export function CreditNotes({ invoice, owner, close }) {
  const path = root + 'credits/' + invoice._id;
  const state = useRecord(path);
  const { record, run, refresh, busy } = state;
  const data = record?.data;
  const last = data?.notes.filter(n => !n.voidedAt).at(-1);
  const [voiding, setVoiding] = useState(null);
  function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    const amountPaise = decimal(values.amount);
    if (!voiding && (!amountPaise || amountPaise > data.remaining)) return toast.error('Check the credit amount.');
    run(async () => {
      await api.post(path + (voiding ? '/' + voiding._id + '/void' : ''),
        { ...values, amountPaise, revision: data.revision, invoiceNumber: data.invoiceNumber });
      toast.success(voiding ? 'Void recorded.' : 'Credit note recorded.');
      setVoiding(null); refresh();
    });
  }
  const download = () => run(async () => {
    const response = await api.get(path, { params: { format: 'csv' }, responseType: 'blob' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(response.data);
    link.download = 'credits-' + data.invoiceNumber + '.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
  const terms = data?.tax?.terms;
  return <Frame title="Tax and credit notes" close={close} {...state}>
    {data && <>
      <p className="break-words"><strong>{invoice.schoolName}</strong> · {data.invoiceNumber}</p>
      <div className="rounded-xl bg-slate-50 p-4 space-y-2 break-words">
        <p><strong>Paid {rupees(data.gross)}</strong> · {data.paidOn}</p>
        {terms ? <>
          <p>{terms.issuer} · {terms.gstin} · {terms.issuerAddress}</p>
          <p>{terms.recipient} · {terms.recipientGstin || 'No recipient GSTIN'} · {terms.recipientAddress}</p>
          <p>SAC {terms.code} · Place {terms.place} · {terms.regime} {terms.rateBps / 100}%</p>
          <Split amounts={data.tax.amounts} />
        </> : <p>No GST breakdown was recorded on the original invoice.</p>}
        <p className="font-bold">Credited {rupees(data.credited)} · Available {rupees(data.remaining)}</p>
      </div>
      <p className="text-slate-600">Record approved credit documents here. Entries do not send funds, change access, issue statutory documents or submit tax returns.</p>
      {data.notes.map(n => <article key={n._id} className="border-t pt-3 space-y-1 break-words">
        <strong>{n.number} · {rupees(n.amountPaise)} · {n.day}</strong>
        <p>{n.reason}</p><Split amounts={n.amounts} />
        <p className="text-xs text-slate-500">Recorded {date(n.at)} · {n.actor?.name || 'Former operator'}</p>
        {n.voidedAt ? <p className="text-amber-800">Voided {date(n.voidedAt)} · {n.voidedBy?.name} · {n.voidReason}</p> :
          owner && n === last && !voiding && <button disabled={busy} className="btn-secondary" onClick={() => setVoiding(n)}>Void entry</button>}
      </article>)}
      {!!data.notes.length && <button className="btn-secondary" disabled={busy} onClick={download}>Export credit history</button>}
      {owner && (voiding || data.remaining > 0) && <form key={voiding?._id || data.revision} onSubmit={submit} className="space-y-3 border-t pt-4">
        {voiding ? <strong>Void {voiding.number} · {rupees(voiding.amountPaise)}</strong> : <div className="grid gap-2 sm:grid-cols-3">
          <label>Credit note number<input className="input mt-1" name="number" required maxLength={16} /></label>
          <label>Credit amount (₹)<input className="input mt-1" name="amount" required inputMode="decimal" maxLength={14} /></label>
          <label>Credit date<input className="input mt-1" name="day" type="date" required defaultValue={today()}
            min={last?.day || data.paidOn} max={today()} /></label>
        </div>}
        <label className="block">{voiding ? 'Void reason' : 'Credit reason'}<input name="reason" className="input mt-1" required maxLength={360} /></label>
        <div className="flex gap-2">
          <button disabled={busy} className={voiding ? 'btn-danger' : 'btn-primary'}>{voiding ? 'Confirm void' : 'Record credit note'}</button>
          {voiding && <button className="btn-secondary" type="button" disabled={busy} onClick={() => setVoiding(null)}>Cancel</button>}
        </div>
      </form>}
    </>}
  </Frame>;
}
