import React, { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { FiSave, FiAlertTriangle, FiSettings } from 'react-icons/fi';
import CompanyNotices from '../components/CompanyNotices';
import ConsoleLayout from '../components/ConsoleLayout';
import { platformApi } from '../api/platformApi';

export default function SettingsPage() {
  const [config, setConfig] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const cRes = await platformApi.getConfig();
      setConfig(cRes.data?.data || {});
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load system settings');
    }
  };

  useEffect(() => { load(); }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await platformApi.updateConfig(config);
      toast.success('Global SaaS platform configuration updated');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save configuration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ConsoleLayout
      title="Global System Config & Broadcasts"
      subtitle="Manage school platform domains, onboarding defaults, maintenance, and school-wide announcements"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Global Platform Settings */}
        <div className="card p-6">
          <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
            <FiSettings className="text-brand-600" /> Global SaaS Configuration
          </h2>
          {!config ? (
            <p className="text-xs text-slate-400 py-8">Loading configuration...</p>
          ) : (
            <form onSubmit={handleSaveConfig} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Primary Marketing Domain</label>
                  <input className="input font-mono" value={config.primaryDomain || ''} onChange={(e) => setConfig({ ...config, primaryDomain: e.target.value })} />
                </div>
                <div>
                  <label className="label">ERP App Wildcard Domain</label>
                  <input className="input font-mono" value={config.appDomain || ''} onChange={(e) => setConfig({ ...config, appDomain: e.target.value })} />
                </div>
                <div>
                  <label className="label">Support Email</label>
                  <input className="input" value={config.supportEmail || ''} onChange={(e) => setConfig({ ...config, supportEmail: e.target.value })} />
                </div>
                <div>
                  <label className="label">Support Phone</label>
                  <input className="input" value={config.supportPhone || ''} onChange={(e) => setConfig({ ...config, supportPhone: e.target.value })} />
                </div>
                <div>
                  <label className="label">Default Free Trial Days</label>
                  <input type="number" className="input" value={config.defaultTrialDays ?? 14} onChange={(e) => setConfig({ ...config, defaultTrialDays: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="label">Razorpay Platform Mode</label>
                  <select className="input" value={config.razorpayMode || 'test'} onChange={(e) => setConfig({ ...config, razorpayMode: e.target.value })}>
                    <option value="test">Test / Sandbox</option>
                    <option value="live">Live Production</option>
                  </select>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold text-amber-900 flex items-center gap-2">
                    <FiAlertTriangle className="text-amber-600" /> Platform Maintenance Mode
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(config.maintenanceMode)}
                    onChange={(e) => setConfig({ ...config, maintenanceMode: e.target.checked })}
                    className="w-4 h-4 accent-amber-600"
                  />
                </label>
                <input
                  className="input text-xs"
                  value={config.maintenanceMessage || ''}
                  onChange={(e) => setConfig({ ...config, maintenanceMessage: e.target.value })}
                  placeholder="Maintenance banner message"
                />
              </div>

              <button type="submit" disabled={saving} className="btn-primary w-full">
                <FiSave className="w-4 h-4" />
                <span>{saving ? 'Saving Configuration...' : 'Save Global Settings'}</span>
              </button>
            </form>
          )}
        </div>

        <CompanyNotices />
      </div>
    </ConsoleLayout>
  );
}
