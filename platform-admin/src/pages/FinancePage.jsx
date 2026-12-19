import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiDownload, FiPlus } from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConsoleLayout from '../components/ConsoleLayout';
import { can, useAuth } from '../context/AuthContext';
import { Dates, today } from './ReportsPage';
import { rupees } from '../components/Promotions';
import api from '../api/platformApi';

const domain = '/platform-admin/finance/';
const day = value => new Date(+new Date(value) + 19800000).toISOString().slice(0, 10);
const date = value => new Date(value).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium' });
const error = err => toast.error(err.response?.data?.message || 'Could not confirm the operation. Refresh and check the entry.');
const statuses = { draft: 'Draft', posted: 'Posted', reversed: 'Reversed', discarded: 'Discarded' };
const types = { collection: 'Collections', refund: 'Refunds', expense: 'Expenses paid', reversal: 'Reversals', net: 'Net movement' };
const fields = { vendor: 'Payee', reference: 'Payment reference', amount: 'Amount paid (₹)', paidOn: 'Payment date' };

function ExpenseForm({ item, lists, action, close, save, busy }) {
  const reverse = action === 'reverse';
  const [values, setValues] = useState(() => item ? { ...item, amount: (item.amountPaise / 100).toFixed(2), paidOn: day(item.paidOn) }
    : { paidOn: today(), amount: '', purpose: '', vendor: '', reference: '', category: '', method: '' });
  const change = key => ({ value: values[key] || '', required: true, className: 'input mt-1',
    onChange: e => setValues({ ...values, [key]: e.target.value }) });
  function submit(e) {
    e.preventDefault();
    if (reverse) return save(item, action, { reason: values.reason });
    const { reference, vendor, amount, paidOn, purpose, category, method } = values;
    const [whole, fraction = ''] = amount.split('.');
    const amountPaise = 100 * Number(whole) + Number(fraction.padEnd(2, '0'));
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(amount) || !amountPaise) return toast.error('Enter a positive amount with up to two decimal places.');
    save(item, action, { vendor, reference, amountPaise, paidOn, purpose, category, method });
  }
  return <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
    <form role="dialog" aria-modal="true" aria-labelledby="expense-heading" onSubmit={submit}
      className="bg-white rounded-2xl w-full max-w-xl max-h-[92vh] overflow-y-auto p-6 space-y-4 text-sm">
      <h2 id="expense-heading" className="font-bold text-lg">{reverse ? 'Reverse expense' : item ? 'Edit expense draft' : 'New expense'}</h2>
      {reverse ? <>
        <p>{item.vendor} · {item.reference} · {rupees(item.amountPaise)}</p>
        <p>The original entry stays on {date(item.paidOn)}. The correction appears today. No funds are transferred.</p>
        <label className="block">Reversal reason<textarea autoFocus maxLength={360} {...change('reason')} /></label>
      </> : <>
        <div className="grid gap-3 sm:grid-cols-2">
          {Object.entries(fields).map(([key, label]) => <label key={key}>{label}
            <input {...change(key)} type={key === 'paidOn' ? 'date' : 'text'} max={key === 'paidOn' ? today() : undefined}
              inputMode={key === 'amount' ? 'decimal' : undefined} maxLength={key === 'reference' ? 64 : 120}
              autoFocus={key === 'vendor'} />
          </label>)}
          {['category', 'method'].map(key => <label key={key}>{key === 'category' ? 'Category' : 'Payment method'}
            <select {...change(key)}>
              <option value="">Choose…</option>
              {(key === 'category' ? lists.categories : lists.methods).map(val => <option key={val}>{val}</option>)}
            </select>
          </label>)}
        </div>
        <label className="block">Business purpose<textarea maxLength={360} {...change('purpose')} /></label>
        <p className="text-xs text-slate-600">Use the unique reference from the payment record. Drafts stay out of the cash book until posted.</p>
      </>}
      <div className="flex gap-3 justify-end">
        <button className="btn-secondary" type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className={reverse ? 'btn-danger' : 'btn-primary'} disabled={busy}>{reverse ? 'Confirm reversal' : 'Save draft'}</button>
      </div>
    </form>
  </div>;
}

function ExpenseRow({ item, write, owner, busy, edit, save }) {
  return <article className="py-4 space-y-2 break-words">
    <div className="flex flex-wrap justify-between gap-2">
      <span><strong>{item.vendor} · {rupees(item.amountPaise)}</strong> · {item.reference}</span>
      <strong className="text-brand-700">{statuses[item.status]}</strong>
    </div>
    <p className="text-slate-500">{date(item.paidOn)} · {item.category} · {item.method}</p>
    <p>{item.purpose}</p>
    {item.reversedAt && <p className="text-amber-800">Reversed {date(item.reversedAt)} · {item.reversalReason}</p>}
    <div className="flex items-start gap-2 flex-wrap">
      <details className="flex-1 min-w-40 mt-2"><summary className="cursor-pointer font-semibold">Expense history</summary>
        {item.history.map((event, i) => <div key={i} className="py-1">
          <p>{date(event.at)} · {event.actor?.name || 'Former employee'} · {event.action}</p>
          {event.previous && <p className="text-slate-500">Previous values · {event.previous.vendor} · {event.previous.reference} ·
            {' '}{date(event.previous.paidOn)} · {rupees(event.previous.amountPaise)} · {event.previous.category} ·
            {' '}{event.previous.method} · {event.previous.purpose}</p>}
        </div>)}
      </details>
      {item.status === 'draft' && write && <>
        <button disabled={busy} className="btn-secondary" onClick={() => edit({ item, action: 'edit' })}>Edit draft</button>
        <button disabled={busy} className="btn-secondary" onClick={() => save(item, 'discard')}>Discard draft</button>
        <button disabled={busy} className="btn-primary" onClick={() => save(item, 'post')}>Post expense</button>
      </>}
      {item.status === 'posted' && owner && <button disabled={busy} className="btn-secondary"
        onClick={() => edit({ item, action: 'reverse' })}>Reverse expense</button>}
    </div>
  </article>;
}

function CashBook({ result }) {
  return <>
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {Object.entries(types).map(([key, label]) => <div key={key}
        className={'p-3 rounded-xl ' + (key === 'net' ? 'bg-brand-50 text-brand-800' : 'bg-slate-50')}>
        <p className="text-xs">{label}</p><strong className="text-base break-words">{rupees(result.totals[key])}</strong>
      </div>)}
    </div>
    <p className="text-xs text-slate-600">Totals reflect all matching entries in INR. Refunds use the confirmation date. Reversals use the correction date. All dates are in IST.</p>
    {result.data.length > 0 && <div className="overflow-x-auto"><table className="w-full text-left">
      <thead><tr className="text-xs text-slate-500">{['Date', 'Entry', 'School or payee', 'Reference', 'Amount'].map(label =>
        <th key={label} className="pr-4 py-2">{label}</th>)}</tr></thead>
      <tbody>{result.data.map(row => <tr key={row.type + row._id} className="border-t border-slate-100">
        <td className="py-3 pr-4 whitespace-nowrap">{date(row.at)}</td>
        <td className="pr-4 capitalize">{row.type}<p className="text-xs text-slate-500">{row.method}</p></td>
        <td className="pr-4">{row.party}<p className="text-xs text-slate-500">{row.category}</p></td>
        <td className="pr-4">{row.reference}<p className="text-xs text-slate-500">{row.detail}</p></td>
        <td className="whitespace-nowrap font-semibold">{['expense', 'refund'].includes(row.type) ? '−' : '+'}{rupees(row.amountPaise)}</td>
      </tr>)}</tbody>
    </table></div>}
  </>;
}

export default function FinancePage() {
  const { user } = useAuth();
  const write = can(user, 'finance.write');
  const [section, setSection] = useState('cashbook');
  const cash = section === 'cashbook';
  const [filter, setFilter] = useState({});
  const [dates, setDates] = useState({ from: today(-29), to: today() });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState();
  const [form, setForm] = useState();
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const toggle = key => { setSection(key); setFilter({}); setResult(undefined); setPage(1); };
  const change = key => e => { setPage(1); setFilter({ ...filter, [key]: e.target.value }); };
  const reload = () => setRevision(v => v + 1);
  useEffect(() => {
    const controller = new AbortController();
    setResult(undefined);
    const timer = setTimeout(() => {
      api.get(domain + section, { params: { ...filter, page, ...(cash && dates) }, signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setResult(data); })
        .catch(err => { if (!controller.signal.aborted) { error(err); setResult(null); } });
    }, 200);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [section, filter, page, cash, dates, revision]);

  async function save(item, action, values = {}) {
    if (busy) return;
    if (action === 'post' && !window.confirm('Confirm payment of ' + rupees(item.amountPaise) + ' to ' + item.vendor + '? Posting locks the expense.')) return;
    if (action === 'discard' && !window.confirm('Discard draft ' + item.reference + '? Its history will remain available.')) return;
    const endpoint = domain + 'expenses' + (item ? '/' + item._id : '');
    const data = { ...values, version: item?.__v };
    setBusy(true);
    try {
      if (action === 'edit') await api.patch(endpoint, data);
      else if (action === 'discard') await api.delete(endpoint, { data });
      else await api.post(endpoint + (item ? '/' + action : ''), data);
      toast.success(({ discard: 'Draft discarded', post: 'Expense posted', reverse: 'Reversal recorded' })[action] || 'Draft saved');
      setForm(undefined);
      setFilter({}); setPage(1); reload();
    } catch (err) {
      error(err);
      if (err.response?.status === 409 && item) { setForm(undefined); reload(); }
    } finally { setBusy(false); }
  }
  async function download() {
    setBusy(true);
    try {
      const response = await api.get(domain + 'cashbook', { params: { ...filter, ...dates, format: 'csv' }, responseType: 'blob' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(response.data);
      link.download = 'cashbook-' + dates.from + '-' + dates.to + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch { toast.error('Unable to export the cash book.'); }
    finally { setBusy(false); }
  }
  return <ConsoleLayout title="Company finance" subtitle="ArionexTech · Cash book and expenses">
    <div className="flex gap-2 items-center flex-wrap mb-4">
      {['cashbook','expenses'].map(key => <button key={key} disabled={busy} aria-pressed={key === section}
        className={key === section ? 'btn-primary' : 'btn-secondary'} onClick={() => toggle(key)}>
        {key === 'cashbook' ? 'Cash book' : 'Expenses'}</button>)}
      <Link to="/billing" className="ml-auto underline text-sm text-brand-700">Billing &amp; Invoices</Link>
    </div>
    <section className="card p-5 space-y-4 text-sm">
      <div className="flex gap-3 items-end flex-wrap">
        {cash && <Dates {...dates} apply={(from, to) => { setPage(1); setDates({ from, to }); }} />}
        <label className="text-xs flex-1 min-w-40">Search entries<input className="input mt-1" maxLength={100}
          type="search" value={filter.search || ''} onChange={change('search')} /></label>
        <label className="text-xs">{cash ? 'Entry type' : 'Expense status'}
          <select className="input mt-1" value={(cash ? filter.type : filter.status) || ''} onChange={change(cash ? 'type' : 'status')}>
            <option value="">All</option>{Object.entries(cash ? types : statuses).filter(([key]) => key !== 'net')
              .map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        {!cash && result && <label className="text-xs">Filter category<select className="input mt-1"
          value={filter.category || ''} onChange={change('category')}><option value="">All categories</option>
          {result.categories.map(key => <option key={key}>{key}</option>)}</select></label>}
        {cash ? <button className="btn-primary" disabled={busy || !result?.total} onClick={download}><FiDownload /> Export cash book</button>
          : write && <button disabled={busy || !result} className="btn-primary"
            onClick={() => setForm({ action: 'create', lists: result })}><FiPlus /> New expense</button>}
      </div>
      {result === undefined ? <p>Loading entries…</p> : result === null ?
        <button className="btn-secondary" onClick={reload}>Retry loading entries</button> : <>
          {cash ? <CashBook result={result} /> : <div className="divide-y divide-slate-100">
            {result.data.map(item => <ExpenseRow key={item._id} item={item} write={write} owner={user.role === 'super_admin'}
              busy={busy} edit={value => setForm({ ...value, lists: result })} save={save} />)}
          </div>}
          {!result.total && <p>No matching entries.</p>}
          <div className="flex gap-3 items-center flex-wrap text-slate-600">{result.total} entries
            {result.pages > 1 && <>
              <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
              Page {page} of {result.pages}
              <button className="btn-secondary" disabled={page >= result.pages} onClick={() => setPage(page + 1)}>Next</button>
            </>}
          </div>
        </>}
    </section>
    {form && <ExpenseForm {...form} busy={busy} close={() => setForm(undefined)} save={save} />}
  </ConsoleLayout>;
}
