import { useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';
import { moduleName } from '../moduleNames';
import { rupees } from './Promotions';

export function AddOnPrices({ items }) {
  return items?.map(item => <p key={item.key} className="text-xs text-slate-600">{moduleName(item.key)} · {rupees(item.amountPaise)}</p>);
}

export default function SubscriptionAddOns({ school, refresh }) {
  const sub = school.subscription;
  const plan = sub.plan;
  const available = (school.supportedModules || []).filter(key => !plan?.allowedModules?.includes(key) && Array.isArray(plan?.allowedModules));
  const [prices, setPrices] = useState(() => Object.fromEntries((sub.addOns || []).map(i => [i.key, String(i.amountPaise / 100)])));
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const periods = (sub.modulePeriods || []).filter(p => !p.end || new Date(p.end) > new Date());
  const canChange = !!plan && plan.price > 0 && plan.currency === 'INR' &&
    !['cancelled','suspended'].includes(sub.status) && !(plan.billingCycle === 'lifetime' && sub.status === 'active');
  const items = Object.entries(prices).map(([key,price]) => ({ key, price }));
  const amount = Math.round(plan?.price * 100) - (sub.discount?.saving || 0) + items.reduce((sum,i) => sum + Math.round(Number(i.price) * 100), 0);
  const time = d => new Date(d).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' });
  function toggle(key) {
    const next = { ...prices };
    if (key in next) delete next[key];
    else next[key] = '';
    setPrices(next);
  }
  async function save(e) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      await api.put('/platform-admin/subscriptions/' + school._id + '/add-ons', { version: sub.updatedAt, reason, items });
      toast.success('Invoice add-ons saved');
      refresh();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Could not update add-ons.');
      if (error.response?.status === 409) refresh();
    } finally { setBusy(false); }
  }
  if (!available.length && !periods.length && !sub.addOns?.length) return null;
  return <section className="border-y py-4 space-y-3">
    <h3 className="font-bold">Module add-ons</h3>
    {periods.map(p => <p key={p.key + p.start} className="text-sm">{moduleName(p.key)} · Paid from {time(p.start)} until {p.end ? time(p.end) + ' IST' : 'the end of lifetime access'}</p>)}
    {canChange && available.length > 0 ? <form className="space-y-4" onSubmit={save}>
      <p className="text-sm text-slate-600">Choose modules for the next {plan.billingCycle} invoice. Prices are in INR for one plan period. Access starts with the paid period and follows campus settings. Removing an item keeps its paid period intact.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {available.map(key => <div key={key} className="flex flex-wrap gap-2 items-center justify-between rounded-xl border p-3">
          <label className="text-sm"><input type="checkbox" checked={key in prices} onChange={() => toggle(key)} /> {moduleName(key)}</label>
          {key in prices && <input aria-label={moduleName(key) + ' price in INR'} className="input max-w-36" type="number"
            min="0.01" max="9999999.99" step="0.01" required value={prices[key]} placeholder="INR per term"
            onChange={e => setPrices({ ...prices, [key]: e.target.value })} />}
        </div>)}
      </div>
      <label className="label block">Agreement reference or reason<input className="input mt-1" required maxLength={360} value={reason} onChange={e => setReason(e.target.value)} /></label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-bold">Next invoice {rupees(amount)}{sub.discount && ' · ' + sub.discount.code + ' on base price'}</p>
        <button disabled={busy} className="btn-primary">Save add-ons</button>
      </div>
    </form> : <AddOnPrices items={sub.addOns} />}
  </section>;
}
