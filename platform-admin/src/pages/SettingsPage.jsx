import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { Link } from 'react-router-dom';
import CompanyNotices from '../components/CompanyNotices';
import ConsoleLayout from '../components/ConsoleLayout';
import { platformApi } from '../api/platformApi';

const fields = [
  ['companyName','Company name'], ['productName','Product name'], ['primaryDomain','Primary domain'],
  ['appDomain','School app domain'], ['adminConsoleDomain','Company console domain'],
  ['supportEmail','Support email','email'], ['supportPhone','Support phone','tel'],
  ['defaultTrialDays','Default trial days','number']
];

export default function SettingsPage() {
  const [config, setConfig] = useState();
  const [mode, setMode] = useState('');
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await platformApi.getConfig();
      setConfig(data.data);
      setMode(data.mode);
      setHistory(data.history);
    } catch { setError('Could not load the current configuration. Reload to try again.'); }
    finally { setBusy(false); }
  };
  useEffect(() => { load(); }, []);
  const save = async event => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { data } = await platformApi.updateConfig(config);
      setConfig(data.data);
      toast.success('Company settings saved');
      await load();
    } catch (err) { setError(err.response?.data?.message || 'Could not save the settings'); }
    finally { setBusy(false); }
  };
  const update = name => e => {
    const { type, checked, value } = e.target;
    setConfig(old => ({ ...old, [name]: type === 'checkbox' ? checked :
      type === 'number' && value !== '' ? Number(value) : value }));
  };

  return <ConsoleLayout title="Company settings" subtitle="School onboarding, platform contact details and in-app announcements">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <section className="card p-5 space-y-4 min-w-0" aria-label="Company configuration">
        <div className="flex gap-3 flex-wrap justify-between items-center">
          <h2 className="font-bold">Company profile</h2>
          <button type="button" className="btn-secondary" disabled={busy} onClick={load}>Reload settings</button>
        </div>
        {config && <form className="space-y-4" onSubmit={save}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {fields.map(([name,label,type = 'text']) =>
              <label key={name} className="label">{label}
                <input className="input" name={name} value={config[name] ?? ''} required maxLength={150}
                  type={type} {...(type === 'number' && { min: 0, max: 3650, step: 1 })} onChange={update(name)} />
              </label>)}
          </div>
          <p className="text-xs text-slate-600">Trial defaults apply to new plans only. Updating a hostname here does not provision DNS or TLS.</p>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input type="checkbox" checked={!!config.allowSelfRegistration} onChange={update('allowSelfRegistration')} />
            Allow public student and parent registration
          </label>
          <div className="rounded-lg bg-amber-50 p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={!!config.maintenanceMode} onChange={update('maintenanceMode')} />
              Show a maintenance advisory in the school app
            </label>
            <label className="label">Maintenance message
              <textarea className="input" required maxLength={350} value={config.maintenanceMessage}
                onChange={update('maintenanceMessage')} />
            </label>
            <p className="text-xs">The banner updates within a minute. Users keep access.</p>
          </div>
          <button className="btn-primary w-full" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save company settings'}</button>
        </form>}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {config && <>
          <h3 className="font-semibold">Service settings</h3>
          <p className="text-sm">Company payments · {mode}<br />Currency · INR<br />Reporting time zone · Asia/Kolkata</p>
          <p className="text-xs text-slate-600">The server controls gateway mode. Existing invoice, tax and reporting rules use INR and Indian Standard Time.</p>
          <div className="flex flex-wrap gap-4 text-sm text-brand-700 underline">
            <Link to="/integrations">Provider checks</Link><Link to="/team">Access and roles</Link>
            <Link to="/billing">Billing</Link><Link to="/finance">Tax and accounts</Link>
          </div>
          <h3 className="font-semibold">Recent settings changes</h3>
          {!history.length && <p className="text-sm text-slate-500">No recorded changes</p>}
          <ol className="divide-y">
            {history.map(row => <li className="py-2 text-xs" key={row.revision}>
              <strong>Revision {row.revision}</strong> · {row.actor?.name || 'Former operator'} · {new Date(row.at).toLocaleString()}
              <p className="mt-1 text-slate-600">{row.fields.map(key => fields.find(([name]) => name === key)?.[1] ||
                ({ maintenanceMode: 'Maintenance advisory', maintenanceMessage: 'Maintenance message',
                  allowSelfRegistration: 'Public registration' })[key]).join(', ')}</p>
            </li>)}
          </ol>
        </>}
      </section>
      <CompanyNotices />
    </div>
  </ConsoleLayout>;
}
