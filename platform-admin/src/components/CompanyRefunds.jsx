import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';
import { rupees } from './Promotions';

const base = '/platform-admin/refunds';
const labels = { requested: 'Awaiting approval', submitting: 'Submitting', unknown: 'Confirmation missing',
  pending: 'Provider pending', processed: 'Processed', failed: 'Failed', withdrawn: 'Withdrawn' };
const fail = err => toast.error(err.response?.data?.message || 'Could not confirm the request. Refresh the refund history.');
const time = date => new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST';

export default function CompanyRefunds({ order, school, owner, write, clear, orders }) {
  const [result, setResult] = useState();
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');
  const [key, setKey] = useState(() => crypto.randomUUID());
  const reset = () => { setStatus(''); setPage(1); setVersion(v => v + 1); };
  useEffect(() => {
    let live = true;
    setResult(undefined);
    api.get(base, { params: { order: order?._id, school: school || undefined, status, page } })
      .then(({ data }) => { if (live) setResult(data); })
      .catch(err => { if (live) { fail(err); setResult(null); } });
    return () => { live = false; };
  }, [order, school, page, status, version]);

  async function request(event) {
    event.preventDefault();
    if (busy) return;
    const [whole, fraction = ''] = amount.split('.');
    const amountPaise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || !Number.isSafeInteger(amountPaise) || amountPaise < 1 ||
      amountPaise > result.balance.remaining || !reason.trim()) return toast.error('Check the amount and reason.');
    setBusy(true);
    try {
      await api.post('/platform-admin/orders/' + order._id + '/refunds', {
        invoice: order.invoice, requestId: key, amountPaise, reason: reason.trim()
      });
      setKey(crypto.randomUUID());
      setAmount(''); setReason('');
      toast.success('Refund request saved. No funds have moved.');
      reset();
    } catch (err) { fail(err); setVersion(v => v + 1); }
    finally { setBusy(false); }
  }

  async function act(item, action) {
    if (busy) return;
    if (action !== 'reconcile' && !window.confirm((action === 'withdraw' ? 'Withdraw this request for ' :
      'Submit a Razorpay test refund of ') + rupees(item.amountPaise) + ' for ' + item.invoice + '?')) return;
    setBusy(true);
    try {
      const { data } = await api.post(base + '/' + item._id + '/' + action,
        { invoice: item.invoice, amountPaise: item.amountPaise });
      toast.info('Refund · ' + labels[data.status]);
      reset();
    } catch (err) { fail(err); setVersion(v => v + 1); }
    finally { setBusy(false); }
  }

  return <section className="card p-5 space-y-4 text-sm">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="font-bold text-lg">Refunds</h2>
        <p className="text-slate-600">A refund keeps the original invoice and subscription term intact.</p></div>
      <div className="flex flex-wrap gap-2">
        {order && <button disabled={busy} className="btn-secondary" onClick={clear}>All refunds</button>}
        <button disabled={busy} className="btn-secondary" onClick={orders}>View payment orders</button>
        <button disabled={busy} className="btn-secondary" onClick={() => setVersion(v => v + 1)}>Refresh refunds</button>
      </div>
    </header>
    {order && result?.balance && <div className="bg-slate-50 rounded-xl p-4 space-y-3 break-words">
      <p><strong>{order.school?.name}</strong> · {order.invoice} · {order.payment}</p>
      <div className="flex flex-wrap gap-x-6 gap-y-1">
        <span>Paid {rupees(order.amountPaise)}</span><span>Processed {rupees(result.balance.processed)}</span>
        <span>Reserved {rupees(result.balance.reserved)}</span><strong>Available {rupees(result.balance.remaining)}</strong>
      </div>
      {write && !order.issue && !result.balance.reserved && result.balance.remaining > 0 &&
        <form onSubmit={request} className="flex items-end flex-wrap gap-3">
          <label className="w-40">Refund amount (₹)<input className="input mt-1" inputMode="decimal" maxLength={14}
            value={amount} onChange={e => setAmount(e.target.value)} required /></label>
          <label className="flex-1 min-w-44">Refund reason<input className="input mt-1" maxLength={360}
            value={reason} onChange={e => setReason(e.target.value)} required /></label>
          <button className="btn-primary" disabled={busy}>Request refund</button>
        </form>}
      {order.issue && <p className="text-amber-800">{order.issue}</p>}
      {result.balance.reserved > 0 && <p>Resolve the open request before requesting another refund.</p>}
    </div>}
    <label className="block max-w-xs">Refund status
      <select className="input mt-1" disabled={busy} value={status} onChange={e => { setStatus(e.target.value); setPage(1); }}>
        <option value="">All statuses</option>
        {Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    {result === undefined ? <p>Loading refunds…</p> : !result ? <p>Refund history unavailable. Try refreshing.</p>
      : !result.data.length ? <p>No matching refunds. Select a paid order to review its refundable balance.</p>
      : result.data.map(item => <article key={item._id} className="border-t border-slate-200 pt-4 space-y-2 break-words">
        <div className="flex gap-3 justify-between flex-wrap">
          <strong>{item.school?.name || 'Former school'} · {rupees(item.amountPaise)}</strong>
          <strong className="text-brand-700">{labels[item.status]}</strong>
        </div>
        <p className="text-slate-600">{item.invoice} · {item.payment} · {item.providerId || item.receipt}</p>
        <p>{item.reason}</p>
        <details><summary className="cursor-pointer font-semibold">Request history</summary>
          <ol>{item.history.map((h, i) => <li className="py-1" key={i}>
            {time(h.at)} · {labels[h.status]} · {h.actor?.name || h.source}
          </li>)}</ol>
        </details>
        {['requested','unknown','pending','submitting'].includes(item.status) && <div className="flex items-center flex-wrap gap-2">
          {!item.enabled && <span className="text-amber-800">Test merchant unavailable. Submission and lookup are blocked.</span>}
          {write && item.status === 'requested' && <button className="btn-secondary" disabled={busy}
            onClick={() => act(item, 'withdraw')}>Withdraw request</button>}
          {write && item.enabled && item.submittedAt && <button className="btn-secondary" disabled={busy}
            onClick={() => act(item, 'reconcile')}>Check refund status</button>}
          {owner && item.enabled && ['requested','unknown'].includes(item.status) &&
            <button className="btn-danger" disabled={busy} onClick={() => act(item, 'submit')}>
              {item.status === 'requested' ? 'Submit test refund' : 'Retry same test refund'}
            </button>}
        </div>}
      </article>)}
    {result && (page > 1 || result.pages > 1) && <div className="flex gap-3 items-center">
      <button disabled={busy || page <= 1} onClick={() => setPage(page - 1)} className="btn-secondary">Previous</button>
      Page {page} of {Math.max(page, result.pages)}
      <button disabled={busy || page >= result.pages} onClick={() => setPage(page + 1)} className="btn-secondary">Next</button>
    </div>}
  </section>;
}
