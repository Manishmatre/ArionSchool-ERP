import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  FiX, FiSend, FiCopy, FiCheck, FiMail, FiMessageSquare,
  FiExternalLink, FiShare2, FiDollarSign, FiUser
} from 'react-icons/fi';
import { FaWhatsapp } from 'react-icons/fa';
import { TbCurrencyRupee } from 'react-icons/tb';
import { Button, TextField, SelectField, Badge, Card } from '../ui';
import { formatCurrency } from '../../utils/dashboard';
import { createRazorpayPaymentLink } from '../../api/razorpayApi';

const ShareFeePaymentLinkModal = ({ isOpen, onClose, student, defaultAmount = 0 }) => {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [parentEmail, setParentEmail] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  // Notification channels
  const [notifyChannels, setNotifyChannels] = useState({
    email: true,
    sms: true,
    whatsapp: true
  });

  const [loading, setLoading] = useState(false);
  const [generatedResult, setGeneratedResult] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (student) {
      const pEmail = student.parentInfo?.email || student.contactInfo?.email || student.parent?.email || '';
      const pPhone = student.parentInfo?.phone || student.contactInfo?.phone || student.parent?.mobile || '';
      const due = defaultAmount || student.fees?.pendingAmount || 5000;

      setAmount(String(due));
      setParentEmail(pEmail);
      setParentPhone(pPhone);
      setDescription(`School Fee Payment for ${student.personalInfo?.firstName || 'Student'}`);
      setGeneratedResult(null);
      setCopied(false);
    }
  }, [student, defaultAmount, isOpen]);

  if (!isOpen || !student) return null;

  const handleToggleChannel = (channel) => {
    setNotifyChannels(prev => ({ ...prev, [channel]: !prev[channel] }));
  };

  const handleGenerateLink = async (e) => {
    e.preventDefault();
    const payAmount = Number(amount);
    if (isNaN(payAmount) || payAmount <= 0) {
      toast.error('Please enter a valid fee amount');
      return;
    }

    setLoading(true);
    try {
      const payload = {
        studentId: student._id,
        amount: payAmount,
        description,
        notify: notifyChannels
      };

      const res = await createRazorpayPaymentLink(payload);
      const data = res?.data?.data || null;

      if (data) {
        setGeneratedResult(data);
        toast.success('Razorpay payment link generated successfully!');
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to generate payment link');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyLink = () => {
    if (!generatedResult?.paymentLink) return;
    navigator.clipboard.writeText(generatedResult.paymentLink);
    setCopied(true);
    toast.success('Payment link copied to clipboard!');
    setTimeout(() => setCopied(false), 3000);
  };

  const handleOpenWhatsApp = () => {
    if (generatedResult?.whatsappUrl) {
      window.open(generatedResult.whatsappUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const studentName = `${student.personalInfo?.firstName || ''} ${student.personalInfo?.lastName || ''}`.trim() || 'Student';
  const className = student.schoolClass?.name || 'Class 10';
  const rollNo = student.rollNumber || '—';
  const admNo = student.admissionNumber || student.studentId || '—';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-primary-100 text-primary-700">
              <TbCurrencyRupee className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Generate Online Payment Link
              </h3>
              <p className="text-[11px] text-slate-500">
                Razorpay fee link with 1-click Email, SMS, and WhatsApp dispatch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {/* Student Profile Strip */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary-600 text-white flex items-center justify-center font-bold text-sm">
                {student.personalInfo?.firstName?.[0] || 'S'}
              </div>
              <div>
                <p className="font-bold text-xs text-slate-900">{studentName}</p>
                <p className="text-[11px] text-slate-500">
                  {className} · Roll #{rollNo} · {admNo}
                </p>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Due</span>
              <span className="font-black text-sm text-rose-600">
                {formatCurrency(student.fees?.pendingAmount || 0)}
              </span>
            </div>
          </div>

          {!generatedResult ? (
            /* Link Generation Form */
            <form onSubmit={handleGenerateLink} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amount to Collect (₹) *
                  </label>
                  <TextField
                    type="number"
                    min="1"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 5000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Payment Particulars / Purpose
                  </label>
                  <TextField
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Term 1 Tuition Fee"
                  />
                </div>
              </div>

              {/* Notification Channels */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Dispatch Payment Link Via:
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition ${
                    notifyChannels.whatsapp
                      ? 'border-emerald-400 bg-emerald-50/60 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}>
                    <input
                      type="checkbox"
                      checked={notifyChannels.whatsapp}
                      onChange={() => handleToggleChannel('whatsapp')}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <FaWhatsapp className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold">WhatsApp</span>
                  </label>

                  <label className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition ${
                    notifyChannels.email
                      ? 'border-blue-400 bg-blue-50/60 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}>
                    <input
                      type="checkbox"
                      checked={notifyChannels.email}
                      onChange={() => handleToggleChannel('email')}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <FiMail className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold">Email Notice</span>
                  </label>

                  <label className={`p-2.5 rounded-xl border flex items-center gap-2 cursor-pointer transition ${
                    notifyChannels.sms
                      ? 'border-purple-400 bg-purple-50/60 text-purple-900'
                      : 'border-slate-200 bg-white text-slate-600'
                  }`}>
                    <input
                      type="checkbox"
                      checked={notifyChannels.sms}
                      onChange={() => handleToggleChannel('sms')}
                      className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                    />
                    <FiMessageSquare className="w-4 h-4 text-purple-600" />
                    <span className="text-xs font-bold">SMS Text</span>
                  </label>
                </div>

                {notifyChannels.email && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Parent Email</label>
                    <TextField
                      type="email"
                      value={parentEmail}
                      onChange={(e) => setParentEmail(e.target.value)}
                      placeholder="parent@example.com"
                    />
                  </div>
                )}

                {(notifyChannels.sms || notifyChannels.whatsapp) && (
                  <div className="pt-1">
                    <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Parent Mobile (10-digit)</label>
                    <TextField
                      type="tel"
                      value={parentPhone}
                      onChange={(e) => setParentPhone(e.target.value)}
                      placeholder="9876543210"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
                <Button variant="secondary" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  icon={FiSend}
                  loading={loading}
                  disabled={loading}
                >
                  {loading ? 'Generating Link...' : 'Generate Razorpay Link & Send'}
                </Button>
              </div>
            </form>
          ) : (
            /* Generated Link Display & 1-Click Actions */
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-3">
                <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs uppercase tracking-wider">
                  <FiCheckCircle className="w-4 h-4 text-emerald-600" />
                  Razorpay Link Generated Successfully
                </div>

                <div className="p-2.5 rounded-lg bg-white border border-emerald-300 flex items-center justify-between gap-2">
                  <input
                    type="text"
                    readOnly
                    value={generatedResult.paymentLink}
                    className="w-full text-xs font-mono text-slate-800 bg-transparent outline-none truncate"
                  />
                  <Button
                    size="xs"
                    variant={copied ? 'success' : 'outline'}
                    icon={copied ? FiCheck : FiCopy}
                    onClick={handleCopyLink}
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  {generatedResult.emailSent && (
                    <Badge variant="success" size="xs">
                      <FiMail className="w-3 h-3 mr-1 inline" /> Email Sent to Parent
                    </Badge>
                  )}
                  {generatedResult.smsSent && (
                    <Badge variant="primary" size="xs">
                      <FiMessageSquare className="w-3 h-3 mr-1 inline" /> SMS Alert Queued
                    </Badge>
                  )}
                  <Badge variant="warning" size="xs">
                    Valid for UPI, Card, NetBanking
                  </Badge>
                </div>
              </div>

              {/* 1-Click WhatsApp Direct Launcher */}
              <div className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-lg bg-emerald-500 text-white">
                    <FaWhatsapp className="w-5 h-5" />
                  </span>
                  <div>
                    <p className="font-bold text-xs text-slate-900">Direct WhatsApp Notification</p>
                    <p className="text-[11px] text-slate-500">
                      Open WhatsApp Web or App with pre-filled school fee receipt notice
                    </p>
                  </div>
                </div>

                <Button
                  variant="success"
                  size="sm"
                  icon={FaWhatsapp}
                  onClick={handleOpenWhatsApp}
                >
                  Send via WhatsApp
                </Button>
              </div>

              <div className="pt-2 flex justify-between items-center border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setGeneratedResult(null)}
                  className="text-xs font-semibold text-primary-600 hover:underline"
                >
                  Generate another link
                </button>
                <Button variant="secondary" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ShareFeePaymentLinkModal;
