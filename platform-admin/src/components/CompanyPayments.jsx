import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

const amount = value => (value / 100).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
const fail = err => toast.error(err.response?.data?.message || 'Could not load payment details.');

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function SchoolCheckout({ refresh, reload }) {
  const [current, setCurrent] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    api.get('/company-help/checkout').then(r => { if (live) setCurrent(r.data.data); })
      .catch(err => { if (live) { setCurrent(null); fail(err); } });
    return () => { live = false; };
  }, [reload]);

  async function pay() {
    setBusy(true);
    try {
      const { data: { data } } = await api.get('/company-help/checkout');
      if (!data?.key || data.order !== current.order) {
        setCurrent(data);
        setBusy(false);
        return toast.info('The payment request changed. Review the updated details.');
      }
      await loadCheckout();
      const options = {
        key: data.key, name: 'ArionexTech', description: data.plan, order_id: data.order, amount: data.amount, currency: 'INR',
        modal: { ondismiss: () => { setBusy(false); refresh(); } },
        handler: async result => {
          try {
            const response = await api.post('/company-help/checkout/confirm', {
              razorpay_payment_id: result.razorpay_payment_id, razorpay_order_id: result.razorpay_order_id,
              razorpay_signature: result.razorpay_signature
            });
            if (response.data.status === 'paid') toast.success('Payment recorded · ' + response.data.invoice);
            else toast.info('Confirmation pending. Check with billing before paying again.');
          } catch { toast.warning('Payment unconfirmed. Contact support before paying again.'); }
          finally { setBusy(false); refresh(); }
        }
      };
      new window.Razorpay(options).open();
    } catch {
      setBusy(false);
      toast.error('Checkout could not open. Refresh or contact support.');
    }
  }
  if (!current) return null;
  return <section className="card p-4 mb-4 text-sm flex flex-wrap gap-4 items-center justify-between">
    <div><strong>Subscription payment · {current.plan}</strong>
      <p className="text-slate-600">{current.mode === 'test' && 'Test mode · '}{amount(current.amount)} · {current.order}</p>
      {current.status === 'failed' && <p className="text-amber-800">Last attempt failed. You can retry the same order.</p>}
    </div>
    {current.key ? <button disabled={busy} className="btn-primary" onClick={pay}>
      {current.status === 'failed' ? 'Retry payment' : 'Pay subscription'}
    </button> : <span>Online checkout unavailable. Contact billing support.</span>}
  </section>;
}

export function OrderLedger({ ledger, page, go, reload, write, refund }) {
  const [busy, setBusy] = useState(false);
  const check = async order => {
    setBusy(true);
    try {
      const result = await api.post('/platform-admin/orders/' + order._id + '/reconcile');
      toast.info('Provider check · ' + result.data.status);
      await reload();
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  };
  return <section className="card p-5 space-y-4 text-sm">
    <h2 className="font-bold text-lg">Company payment orders</h2>
    <p className="text-slate-600">{ledger.configured
      ? 'Razorpay · ' + ledger.mode + ' mode. Send the school administrator to the help desk to pay an open request.'
      : 'Online checkout is unavailable. Configure the separate company merchant account to issue or reconcile orders.'}</p>
    {!ledger.data.length ? <p>No company payment orders found.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left">
        <thead><tr>{['School and plan','Order and payment','Amount','Status','Invoice or action'].map(c =>
          <th key={c} className="py-2 pr-5 text-slate-500 text-xs">{c}</th>)}</tr></thead>
        <tbody>{ledger.data.map(o => <tr key={o._id} className="border-t border-slate-100">
          <td className="py-3 pr-5">{o.school?.name || 'Former school'}<p className="text-xs">{o.planName}</p></td>
          <td className="pr-5">{o.providerId}<p className="text-xs">{o.payment}</p></td>
          <td className="pr-5">{amount(o.amountPaise)}</td>
          <td className="pr-5">{o.status}{o.issue && <p className="text-xs text-amber-800">{o.issue}</p>}</td>
          <td>{o.invoice ? <span>{o.invoice}</span> : (write && ledger.configured && <button className="btn-secondary" disabled={busy} onClick={() => check(o)}>Reconcile</button>)}
            {o.status === 'paid' && <button className="block text-brand-700 underline font-semibold mt-1"
              disabled={busy} onClick={() => refund(o)}>Review refunds</button>}</td>
        </tr>)}</tbody>
      </table></div>}
    {ledger.pages > 1 && <div className="flex gap-3 items-center">
      <button disabled={page <= 1} onClick={() => go(page - 1)} className="btn-secondary">Previous</button>
      Page {page} of {ledger.pages}
      <button disabled={page >= ledger.pages} onClick={() => go(page + 1)} className="btn-secondary">Next</button>
    </div>}
  </section>;
}
