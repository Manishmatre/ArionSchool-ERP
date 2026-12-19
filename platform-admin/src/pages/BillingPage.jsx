import { RenewalQueue } from '../components/Renewals';
import { AddOnPrices } from '../components/SubscriptionAddOns';
import { DiscountDialog, Promotions, rupees } from '../components/Promotions';
import { Link, useSearchParams } from 'react-router-dom';
import { can, useAuth } from '../context/AuthContext';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiCreditCard, FiFileText, FiPlus, FiEdit2, FiX, FiCheckCircle } from 'react-icons/fi';
import ConsoleLayout from '../components/ConsoleLayout';
import { CreditNotes, TaxSettings } from '../components/CompanyTax';
import CompanyRefunds from '../components/CompanyRefunds';
import { OrderLedger } from '../components/CompanyPayments';
import api, { platformApi } from '../api/platformApi';

export default function BillingPage() {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState('subscriptions');
  const [query] = useSearchParams();
  const school = query.get('school');
  const [taxSchool, setTaxSchool] = useState(null);
  const [credits, setCredits] = useState(null);
  const [refundOrder, setRefundOrder] = useState(null);
  const refunds = order => { setRefundOrder(order); setTab('refunds'); };
  const [orders, setOrders] = useState({ data: [] });
  const [orderPage, setOrderPage] = useState(1);
  const [records, setSubs] = useState([]);
  const [ledger, setInvoices] = useState([]);
  const subs = school ? records.filter(s => s.school?._id === school) : records;
  const invoices = school ? ledger.filter(i => i.schoolId === school) : ledger;
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  const [decision, setDecision] = useState(null);
  const [reason, setReason] = useState('');
  const restoring = decision?.effectiveStatus === 'cancelled';
  const [editSub, setEditSub] = useState(null);
  const [subForm, setSubForm] = useState({ planId: '', status: 'active', currentPeriodEnd: '', studentQuotaOverride: '' });

  const [invoiceModalSub, setInvoiceModalSub] = useState(null);
  const [discount, setDiscount] = useState(null);
  const [invForm, setInvForm] = useState({});

  const load = async () => {
    setLoading(true);
    try {
      const [subRes, invRes, planRes, orderRes] = await Promise.all([
        platformApi.getSubscriptions(),
        platformApi.getInvoices(),
        platformApi.getPlans(),
        api.get('/platform-admin/orders', { params: { page: orderPage, school: school || undefined } })
      ]);
      setOrders(orderRes.data);
      setSubs(subRes.data?.data || []);
      setInvoices(invRes.data?.data || []);
      setPlans(planRes.data?.data || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load billing data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [orderPage, school]);
  const requestOnline = async sub => {
    if (saving || !window.confirm('Request ' + rupees(sub.amountPaise) + ' from ' + sub.school.name + ' through their school help desk?')) return;
    setSaving(true);
    try {
      await api.post('/platform-admin/subscriptions/' + sub.school._id + '/orders', { version: sub.updatedAt, amountPaise: sub.amountPaise });
      toast.success('Order available in the school help desk');
      setTab('orders');
      if (orderPage === 1) await load();
      else setOrderPage(1);
    } catch (err) { toast.error(err.response?.data?.message || 'Could not request payment.'); }
    finally { setSaving(false); }
  };

  const openEditSub = (s) => {
    setEditSub(s);
    setSubForm({
      planId: s.plan?._id || '',
      status: s.status || 'active',
      autoRenew: s.autoRenew,
      version: s.updatedAt,
      gracePeriodDays: s.gracePeriodDays ?? 7,
      trialEndsAt: s.trialEndsAt?.slice(0, 10) || '',
      currentPeriodEnd: s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toISOString().split('T')[0] : '',
      studentQuotaOverride: s.studentQuotaOverride ?? ''
    });
  };

  const handleUpdateSub = async (e) => {
    e.preventDefault();
    try {
      const updates = { ...subForm, gracePeriodDays: Number(subForm.gracePeriodDays) };
      for (const key of ['currentPeriodEnd', 'trialEndsAt']) {
        if (updates[key] === (editSub[key]?.slice(0, 10) || '')) delete updates[key];
      }
      await platformApi.updateSubscription(editSub.school._id, updates);
      toast.success('Subscription updated');
      setEditSub(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed');
    }
  };

  const decide = async e => {
    e.preventDefault();
    if (saving || !reason.trim()) return;
    setSaving(true);
    try {
      const { data } = await platformApi.changeLifecycle(decision.school._id, {
        action: restoring ? 'restore' : 'cancel', reason: reason.trim(), version: decision.updatedAt
      });
      toast.success('Subscription status · ' + data.data.effectiveStatus);
      setDecision(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Subscription action failed');
      if (err.response?.status === 409) {
        setDecision(null);
        await load();
      }
    } finally { setSaving(false); }
  };

  const openRecordInvoice = (s) => {
    setInvoiceModalSub(s);
    setInvForm({
      amount: s.amountPaise / 100, version: s.updatedAt,
      paymentMethod: 'bank_transfer',
      paymentReference: '',

    });
  };

  const handleRecordInvoice = async (e) => {
    e.preventDefault();
    if (saving || !window.confirm('Record this confirmed payment and activate the plan period?')) return;
    setSaving(true);
    try {
      const response = await platformApi.recordInvoice(invoiceModalSub.school._id, invForm);
      toast.success(response.data.replay ? 'This payment was already recorded.' : 'Invoice recorded and subscription activated');
      setInvoiceModalSub(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record invoice');
    } finally { setSaving(false); }
  };

  const totalCollected = invoices.filter(i => i.status === 'paid').reduce((sum, i) => sum + Math.round(Number(i.amount || 0) * 100), 0) / 100;

  return (
    <ConsoleLayout
      title="SaaS Billing, Subscriptions & Invoices"
      subtitle="Track school licenses, student quota utilization, renewals, and Razorpay/manual invoices"
    >
      {school && <div className="mb-4 flex flex-wrap items-center gap-3 text-sm"><Link className="btn-secondary" to={'/schools/' + school}>{subs[0]?.school?.name || 'School profile'}</Link><Link className="text-brand-700 underline" to="/billing">Show all schools</Link></div>}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
        <div className="inline-flex flex-wrap bg-white border border-slate-200 p-1 rounded-xl">
          <button
            onClick={() => setTab('subscriptions')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
              tab === 'subscriptions' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FiCreditCard className="w-3.5 h-3.5" />
            <span>Subscriptions ({subs.length})</span>
          </button>
          <button
            onClick={() => setTab('invoices')}
            className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition ${
              tab === 'invoices' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FiFileText className="w-3.5 h-3.5" />
            <span>Invoices Ledger ({invoices.length})</span>
          </button>
          <button onClick={() => refunds(null)} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (tab === 'refunds' ? 'bg-brand-600 text-white' : 'text-slate-600')}>Refunds</button>
          <button onClick={() => setTab('orders')} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (tab === 'orders' ? 'bg-brand-600 text-white' : 'text-slate-600')}>Payment orders</button>
          <button onClick={() => setTab('renewals')} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (tab === 'renewals' ? 'bg-brand-600 text-white' : 'text-slate-600')}>Renewals</button>
          <button onClick={() => setTab('promotions')} className={'px-4 py-2 rounded-lg text-xs font-bold ' + (tab === 'promotions' ? 'bg-brand-600 text-white' : 'text-slate-600')}>Promotions</button>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl text-xs font-bold text-emerald-800">
          Gross collections ₹{totalCollected.toLocaleString('en-IN')}
        </div>
      </div>

      {taxSchool && <TaxSettings school={taxSchool} close={() => setTaxSchool(null)} />}
      {credits && <CreditNotes invoice={credits} owner={user.role === 'super_admin'} close={() => setCredits(null)} />}
      {discount && <DiscountDialog sub={discount} reload={load} close={() => setDiscount(null)} />}
      {tab === 'renewals' ? <RenewalQueue key={school || 'all'} school={school} write={can(user, 'finance.write')} openBilling={() => { setTab('subscriptions'); if (school) load(); }} />
        : tab === 'refunds' ? <CompanyRefunds key={refundOrder?._id || school || 'all'} school={school} order={refundOrder}
          clear={() => refunds(null)} orders={() => setTab('orders')} owner={user.role === 'super_admin'} write={can(user, 'finance.write')} />
        : tab === 'promotions' ? <Promotions plans={plans} manage={user.role === 'super_admin'} /> : tab === 'orders' ? <OrderLedger refund={refunds} ledger={orders} page={orderPage} go={setOrderPage} reload={load} write={can(user, 'finance.write')} /> : tab === 'subscriptions' ? (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th className="py-3.5 px-4 font-bold">School Tenant</th>
                  <th className="py-3.5 px-4 font-bold">Plan</th>
                  <th className="py-3.5 px-4 font-bold">Seat Utilization</th>
                  <th className="py-3.5 px-4 font-bold">Valid Until</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                  <th className="py-3.5 px-4 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">Loading subscriptions...</td></tr>
                ) : subs.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">No subscriptions recorded.</td></tr>
                ) : (
                  subs.map((s) => {
                    const quota = s.studentQuotaOverride ?? s.plan?.maxStudents ?? 0;
                    const pct = quota > 0 ? Math.min(100, Math.round(((s.currentStudents || 0) / quota) * 100)) : 0;
                    return (
                      <tr key={s._id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">{s.school?.name || 'Deleted'}</p>
                          <p className="text-[11px] text-slate-400 font-mono">{s.school?.code}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-800">{s.plan?.name || '-'}</p>
                          <p className="text-[11px] text-slate-500">₹{Number(s.plan?.price || 0).toLocaleString('en-IN')} / {s.plan?.billingCycle}</p>
                          <AddOnPrices items={s.addOns} />
                          {s.discount && <p className="text-emerald-700 font-semibold">{s.discount.code} · Next {rupees(s.amountPaise)}</p>}
                          {can(user, 'finance.write') && s.school && s.plan?.price > 0 && (s.discount || (!['cancelled','suspended'].includes(s.effectiveStatus) &&
                            !(s.plan.billingCycle === 'lifetime' && s.status === 'active'))) &&
                            <button className="underline text-brand-700 mt-1" onClick={() => setDiscount(s)}>{s.discount ? 'Remove discount' : 'Apply code'}</button>}
                        </td>
                        <td className="py-3.5 px-4 min-w-[160px]">
                          <div className="flex justify-between text-[11px] font-semibold mb-1">
                            <span>{s.currentStudents || 0} students</span>
                            <span className="text-slate-400">{quota === 0 ? 'Unlimited' : `of ${quota}`}</span>
                          </div>
                          {quota > 0 && (
                            <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full ${pct > 85 ? 'bg-rose-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} />
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700">
                          {(s.status === 'trial' ? s.trialEndsAt : s.currentPeriodEnd) ? new Date(s.status === 'trial' ? s.trialEndsAt : s.currentPeriodEnd).toLocaleDateString('en-IN') : '-'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            s.effectiveStatus === 'active' ? 'bg-emerald-100 text-emerald-700' :
                            ['trial','grace'].includes(s.effectiveStatus) ? 'bg-amber-100 text-amber-800' : 'bg-rose-100 text-rose-700'
                          }`}>
                            {s.effectiveStatus}
                          </span>
                          {s.graceEndsAt && <p className="text-xs mt-2">Grace ends {new Date(s.graceEndsAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</p>}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {can(user, 'finance.write') && s.school && s.plan?.price > 0 && !['cancelled', 'suspended'].includes(s.effectiveStatus) && !(s.plan.billingCycle === 'lifetime' && s.status === 'active') && <>
                            {user.role === 'super_admin' && <button className="btn-secondary text-xs" onClick={() => setTaxSchool(s.school._id)}>GST settings</button>}
                            {orders.configured && <button disabled={saving} onClick={() => requestOnline(s)} className="btn-secondary text-xs">Request online payment</button>}
                            <button onClick={() => openRecordInvoice(s)} className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[11px] inline-flex items-center gap-1">
                              <FiPlus className="w-3 h-3" /> Record Payment
                            </button></>}
                            {user.role === 'super_admin' && s.school && <button
                              className="btn-secondary whitespace-nowrap text-xs" onClick={() => { setDecision(s); setReason(''); }}>
                              {s.effectiveStatus === 'cancelled' ? 'Restore subscription' : 'Cancel subscription'}
                            </button>}
                            {user.role === 'super_admin' && s.school && s.effectiveStatus !== 'cancelled' && <button aria-label="Edit subscription" onClick={() => openEditSub(s)} className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700">
                              <FiEdit2 className="w-3.5 h-3.5" />
                            </button>}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px]">
                  <th className="py-3.5 px-4 font-bold">Invoice #</th>
                  <th className="py-3.5 px-4 font-bold">School & Plan</th>
                  <th className="py-3.5 px-4 font-bold">Amount</th>
                  <th className="py-3.5 px-4 font-bold">Method / Ref</th>
                  <th className="py-3.5 px-4 font-bold">Date</th>
                  <th className="py-3.5 px-4 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center text-slate-400">No invoices generated yet.</td></tr>
                ) : (
                  invoices.map((inv, idx) => (
                    <tr key={inv._id || idx} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-slate-900">{inv.schoolName}</p>
                        <p className="text-[11px] text-slate-500">{inv.planName}</p>
                        <AddOnPrices items={inv.addOns} />
                        {inv.discount && <p>{inv.discount.code} · Saved {rupees(inv.discount.saving)}</p>}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-700">
                        ₹{Number(inv.amount || 0).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="uppercase font-semibold text-slate-700">{inv.paymentMethod}</span>
                        {inv.paymentReference && <p className="text-[11px] font-mono text-slate-400">{inv.paymentReference}</p>}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {new Date(inv.paidAt || inv.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-100 text-emerald-700">
                          <FiCheckCircle className="w-3 h-3" /> {inv.status}
                        </span>
                        {inv.status === 'paid' && inv.paidAt && inv.currency === 'INR' && inv.amount > 0 && inv.paymentMethod !== 'waived' &&
                          <button className="mt-2 block text-brand-700 underline" onClick={() => setCredits(inv)}>Tax and credit notes</button>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {decision && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
        <form role="dialog" aria-modal="true" aria-labelledby="lifecycle-title" onSubmit={decide}
          className="bg-white rounded-2xl p-6 space-y-4 max-w-md shadow-xl text-sm">
          <h2 className="text-lg font-bold" id="lifecycle-title">{restoring ? 'Restore subscription' : 'Cancel subscription'} · {decision.school.name}</h2>
          <p>{restoring
            ? 'Restore the original status and dates. Expired or suspended terms still restrict access. Automatic renewal stays off.'
            : 'School access stops immediately and automatic renewal turns off. Recorded payments are preserved. No refund will be issued.'}</p>
          <label className="label">Decision reason<textarea maxLength={500} required rows={3} className="input mt-2" value={reason} onChange={e => setReason(e.target.value)} /></label>
          <div className="flex flex-wrap justify-end gap-2"><button type="button" className="btn-secondary" disabled={saving} onClick={() => setDecision(null)}>Go back</button>
            <button className="btn-primary" disabled={saving || !reason.trim()}>{restoring ? 'Confirm restoration' : 'Confirm cancellation'}</button>
          </div>
        </form>
      </div>}

      {/* Edit Subscription Modal */}
      {editSub && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full max-h-[92vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">Edit Subscription — {editSub.school?.name}</h3>
              <button onClick={() => setEditSub(null)}><FiX className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleUpdateSub} className="mt-4 space-y-4">
              <div>
                <label className="label">Subscription Plan</label>
                <select className="input" value={subForm.planId} onChange={(e) => setSubForm({ ...subForm, planId: e.target.value })}>
                  {plans.filter(p => p.isActive || p._id === editSub.plan?._id).map((p) => <option key={p._id} value={p._id}>{p.name} (₹{p.price})</option>)}
                </select>
              </div>
              <div>
                <label className="label">Status</label>
                <select className="input" value={subForm.status} onChange={(e) => setSubForm({ ...subForm, status: e.target.value })}>
                  <option value="active">Active</option>
                  <option value="trial">Trial</option>
                  <option value="past_due">Past Due</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>
              <div>
                {subForm.status === 'trial' ? <label className="label">Trial end date<input type="date" className="input" value={subForm.trialEndsAt} onChange={e => setSubForm({ ...subForm, trialEndsAt: e.target.value })} /></label>
                  : ['active','past_due'].includes(subForm.status) && plans.find(p => p._id === subForm.planId)?.billingCycle !== 'lifetime' &&
                  <label className="label">Period end date<input type="date" className="input" value={subForm.currentPeriodEnd} onChange={e => setSubForm({ ...subForm, currentPeriodEnd: e.target.value })} /></label>}
                <label className="label mt-3">Grace period in days<input required type="number" min="0" max="365" className="input mt-1" value={subForm.gracePeriodDays} onChange={e => setSubForm({ ...subForm, gracePeriodDays: e.target.value })} /></label>
                <label className="text-sm flex gap-2 mt-2"><input type="checkbox" checked={!!subForm.autoRenew} onChange={e => setSubForm({ ...subForm, autoRenew: e.target.checked })} />Automatically prepare renewal requests (no auto-debit)</label>
              </div>
              <div>
                <label className="label">Custom Student Quota Override (blank = plan default)</label>
                <input type="number" className="input" value={subForm.studentQuotaOverride} onChange={(e) => setSubForm({ ...subForm, studentQuotaOverride: e.target.value })} placeholder="e.g. 2500" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditSub(null)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Save Subscription</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment / Issue Invoice Modal */}
      {invoiceModalSub && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">Record SaaS Payment</h3>
              <button onClick={() => setInvoiceModalSub(null)}><FiX className="w-5 h-5 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500 mt-1">School: {invoiceModalSub.school?.name}</p>
            <AddOnPrices items={invoiceModalSub.addOns} />
            {invoiceModalSub.discount && <p className="text-sm my-2">{invoiceModalSub.discount.code} · {rupees(invoiceModalSub.discount.gross)} less {rupees(invoiceModalSub.discount.saving)}</p>}
            <form onSubmit={handleRecordInvoice} className="mt-4 space-y-4">
              <div>
                <label className="label">Amount Received (INR) *</label>
                <input readOnly aria-label="Payment amount" type="number" className="input" value={invForm.amount} onChange={(e) => setInvForm({ ...invForm, amount: e.target.value })} />
              </div>
              <div>
                <label className="label">Payment Method</label>
                <select className="input" value={invForm.paymentMethod} onChange={(e) => setInvForm({ ...invForm, paymentMethod: e.target.value })}>
                  <option value="upi">UPI Direct</option>
                  <option value="bank_transfer">NEFT / RTGS Bank Transfer</option>
                  <option value="cheque">Cheque</option>
                  <option value="manual">Manual / Cash</option>
                </select>
              </div>
              <div>
                <label className="label">Transaction / UTR Reference</label>
                <input required aria-label="Payment reference" minLength={3} maxLength={100} className="input font-mono" value={invForm.paymentReference} onChange={(e) => setInvForm({ ...invForm, paymentReference: e.target.value })} placeholder="pay_xxx / UTR12345" />
              </div>
              <div>
                <p className="text-xs text-slate-600">Manually confirm one {invoiceModalSub.plan.billingCycle} plan period. Check settlement with the provider before posting.</p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setInvoiceModalSub(null)} className="btn-secondary">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary">Issue Invoice & Activate</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ConsoleLayout>
  );
}
