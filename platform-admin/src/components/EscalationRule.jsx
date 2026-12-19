import { useState } from 'react';
import { toast } from 'react-toastify';
import api from '../api/platformApi';

const url = '/platform-admin/support/escalations/';
const failure = err => toast.error(err.response?.data?.message || 'Unable to check support escalations.');

export default function EscalationRule({ options, refresh }) {
  const { escalation, agents, scanner, mailEnabled } = options;
  const [enabled, setEnabled] = useState(escalation.enabled);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState('');
  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      await api.put(url + 'rule', { enabled, afterMinutes: Number(form.get('minutes')), agent: form.get('agent'),
        revision: escalation.__v, email: form.has('email') });
      toast.success('Escalation rule saved');
      refresh();
    } catch (err) { failure(err); }
    finally { setBusy(false); }
  }
  async function check() {
    setBusy(true);
    try {
      const { data } = (await api.post(url + 'check')).data;
      setLast(data.unavailable ? 'Review the escalation agent’s access.' : 'New escalations · ' + data.escalated);
      refresh();
    } catch (err) { failure(err); }
    finally { setBusy(false); }
  }
  return <details className="card p-4 mb-4 text-sm">
    <summary className="font-semibold cursor-pointer">Automatic escalation · {escalation.enabled ? 'On' : 'Off'}</summary>
    <p className="mt-3 text-slate-600">Every minute, check tickets still awaiting a first reply. Overdue tickets move to urgent priority and go to the selected agent.</p>
    <form className="mt-4 space-y-3" onSubmit={submit}>
      <label className="flex gap-2 items-center"><input type="checkbox" checked={enabled}
        onChange={e => setEnabled(e.target.checked)} /> Enable automatic escalation</label>
      {enabled && <div className="flex gap-3 flex-wrap items-end">
        <label>Minutes after deadline<input className="input mt-1" name="minutes" defaultValue={escalation.afterMinutes}
          required type="number" min="0" max="1440" /></label>
        <label>Escalate to<select name="agent" required className="input mt-1" defaultValue={escalation.agent || ''}>
          <option value="">Select agent</option>{agents.map(a => <option value={a._id} key={a._id}>{a.name}</option>)}
        </select></label>
        <label className="flex gap-2 items-center py-2"><input name="email" type="checkbox"
          defaultChecked={escalation.email} /> Request agent email alert</label>
      </div>}
      {enabled && !mailEnabled && <p className="text-amber-800">Email alerts are off on this server. The ticket will still be assigned.</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={busy}>Save escalation rule</button>
        {escalation.enabled && <button className="btn-secondary" disabled={busy} type="button" onClick={check}>Check overdue tickets</button>}
        <span role="status">{last}</span>
      </div>
    </form>
    <p className="mt-3 text-slate-600">{scanner === 'configured' ? 'A local scanner is configured. Each file requires a clean response.' :
      scanner === 'blocked' ? 'Uploads and downloads are blocked until a scanner is configured.' : 'Development only · attachments are unscanned.'}</p>
  </details>;
}

export function TicketAlert({ ticket, owner, refresh }) {
  const [busy, setBusy] = useState(false);
  const { alert } = ticket;
  if (!alert) return null;
  const resend = async () => {
    if (!window.confirm('Check the previous mail attempt before retrying. Resend this alert?')) return;
    setBusy(true);
    try { await api.post(url + ticket._id + '/resend'); refresh(); }
    catch (err) { failure(err); }
    finally { setBusy(false); }
  };
  return <p className="text-xs text-slate-600 mt-2">Agent email · {alert.status === 'accepted' ? 'Accepted by mail server' : alert.status}
    {' '}· Attempts {alert.attempts}
    {owner && !ticket.firstReplyAt && ticket.status !== 'resolved' && ['off','unconfigured','unconfirmed','unavailable'].includes(alert.status) &&
      <button disabled={busy} onClick={resend} className="underline text-brand-700 ml-2">Retry email alert</button>}
  </p>;
}
