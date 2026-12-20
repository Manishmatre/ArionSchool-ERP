import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import {
  FiImage, FiUpload, FiCheck, FiSave, FiEye, FiSettings,
  FiFileText, FiAward, FiCreditCard, FiCheckCircle, FiRefreshCw
} from 'react-icons/fi';
import api from '../../api/axios';
import { useBranding } from '../../context/BrandingContext';

const PRESET_STYLES = {
  certificate: [
    {
      id: 'classic-guilloche',
      name: 'Classic Guilloche Parchment',
      description: 'Traditional ornate certificate border with subtle ivory parchment texture',
      borderColor: '#b45309',
      bgColor: '#fffbeb',
      accentColor: '#d97706',
      bgPattern: 'radial-gradient(circle, #fef3c7 10%, #fffbeb 90%)'
    },
    {
      id: 'royal-crimson',
      name: 'Royal Crimson & Gold',
      description: 'Prestigious academic border with deep crimson ribbon and gold filigree',
      borderColor: '#991b1b',
      bgColor: '#fef2f2',
      accentColor: '#dc2626',
      bgPattern: 'linear-gradient(135deg, #fff1f2 0%, #fee2e2 100%)'
    },
    {
      id: 'imperial-slate',
      name: 'Imperial Navy & Silver',
      description: 'Modern corporate institutional design with sharp navy corner accents',
      borderColor: '#1e3a8a',
      bgColor: '#eff6ff',
      accentColor: '#2563eb',
      bgPattern: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)'
    },
    {
      id: 'emerald-honor',
      name: 'Emerald Academic Honor',
      description: 'Distinguished botanical frame with emerald green crest detailing',
      borderColor: '#065f46',
      bgColor: '#ecfdf5',
      accentColor: '#059669',
      bgPattern: 'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)'
    }
  ],
  marksheet: [
    {
      id: 'modern-academic',
      name: 'Modern Academic Slate',
      description: 'Clean CCE evaluation table with deep navy headers and dual watermarks',
      borderColor: '#1e3a8a',
      bgColor: '#f8fafc',
      accentColor: '#2563eb',
      bgPattern: 'linear-gradient(to bottom, #ffffff 0%, #f1f5f9 100%)'
    },
    {
      id: 'classic-cream',
      name: 'Parchment Watermark',
      description: 'Official examination report card with central institutional watermark',
      borderColor: '#78350f',
      bgColor: '#fffdf5',
      accentColor: '#b45309',
      bgPattern: 'radial-gradient(circle, #fffbeb 20%, #fef3c7 100%)'
    },
    {
      id: 'cbse-green',
      name: 'CBSE Standard Board Style',
      description: 'Compliant with national grading matrix and 9-point scholastic scale',
      borderColor: '#047857',
      bgColor: '#f0fdf4',
      accentColor: '#059669',
      bgPattern: 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)'
    }
  ],
  idcard: [
    {
      id: 'tech-badge',
      name: 'Modern Smart Campus Badge',
      description: 'High-contrast institutional navy with barcode strip and RFID indicator',
      borderColor: '#1e3a8a',
      bgColor: '#ffffff',
      accentColor: '#2563eb',
      bgPattern: 'linear-gradient(135deg, #1e3a8a 0%, #1e40af 100%)'
    },
    {
      id: 'royal-crimson-card',
      name: 'Royal Crimson ID',
      description: 'Bold header bar with student portrait window and emergency contact grid',
      borderColor: '#991b1b',
      bgColor: '#ffffff',
      accentColor: '#dc2626',
      bgPattern: 'linear-gradient(135deg, #991b1b 0%, #b91c1c 100%)'
    },
    {
      id: 'emerald-academy-card',
      name: 'Emerald Academy Badge',
      description: 'Prestigious green tone with bus route pass and library barcode indicator',
      borderColor: '#065f46',
      bgColor: '#ffffff',
      accentColor: '#059669',
      bgPattern: 'linear-gradient(135deg, #065f46 0%, #047857 100%)'
    },
    {
      id: 'oxford-slate-card',
      name: 'Oxford Slate Executive',
      description: 'Minimalist charcoal aesthetic favored by international schools',
      borderColor: '#334155',
      bgColor: '#ffffff',
      accentColor: '#475569',
      bgPattern: 'linear-gradient(135deg, #1e293b 0%, #334155 100%)'
    }
  ]
};

export default function DefaultTemplateDesignPanel({ type = 'certificate', onSaved }) {
  const { branding, refreshBranding } = useBranding();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);

  // Form states
  const [selectedStyle, setSelectedStyle] = useState('classic-guilloche');
  const [customBgUrl, setCustomBgUrl] = useState('');
  const [principalSigUrl, setPrincipalSigUrl] = useState('');
  const [schoolStampUrl, setSchoolStampUrl] = useState('');
  const [signatoryTitle, setSignatoryTitle] = useState('Principal / Head of Institution');

  // Print options
  const [printOptions, setPrintOptions] = useState({
    showStudentPhoto: true,
    showSchoolLogo: true,
    showPrincipalSignature: true,
    showExamControllerSignature: true,
    showSchoolStamp: true,
    showBarcodeQr: true,
    showIssueDate: true,
    showAadhaarNumber: false
  });

  const presets = PRESET_STYLES[type] || PRESET_STYLES.certificate;

  useEffect(() => {
    if (branding?.document) {
      const doc = branding.document;
      setSignatoryTitle(doc.authorizedSignatoryTitle || 'Principal / Head of Institution');
      setPrincipalSigUrl(doc.principalSignatureUrl || '');
      setSchoolStampUrl(doc.schoolStampUrl || '');

      if (type === 'certificate') {
        setSelectedStyle(doc.certificateStyle || 'classic-guilloche');
        setCustomBgUrl(doc.certificateBgUrl || '');
      } else if (type === 'marksheet') {
        setSelectedStyle(doc.marksheetStyle || 'modern-academic');
        setCustomBgUrl(doc.marksheetBgUrl || '');
      } else if (type === 'idcard') {
        setSelectedStyle(doc.idCardStyle || 'tech-badge');
        setCustomBgUrl(doc.idCardBgUrl || '');
      }

      if (doc.printOptions) {
        setPrintOptions(prev => ({ ...prev, ...doc.printOptions }));
      }
    }
  }, [branding, type]);

  const handleFileUpload = async (e, targetField) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('asset', file);

    setUploadingBg(true);
    try {
      const res = await api.post('/branding/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data?.success && res.data?.url) {
        const uploadedUrl = res.data.url;
        if (targetField === 'bg') {
          setCustomBgUrl(uploadedUrl);
          toast.success('Background image uploaded successfully!');
        } else if (targetField === 'signature') {
          setPrincipalSigUrl(uploadedUrl);
          toast.success('Authorized signature uploaded!');
        } else if (targetField === 'stamp') {
          setSchoolStampUrl(uploadedUrl);
          toast.success('Official school stamp uploaded!');
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploadingBg(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        document: {
          authorizedSignatoryTitle: signatoryTitle,
          principalSignatureUrl: principalSigUrl,
          schoolStampUrl: schoolStampUrl,
          printOptions
        }
      };

      if (type === 'certificate') {
        payload.document.certificateStyle = selectedStyle;
        payload.document.certificateBgUrl = customBgUrl;
      } else if (type === 'marksheet') {
        payload.document.marksheetStyle = selectedStyle;
        payload.document.marksheetBgUrl = customBgUrl;
      } else if (type === 'idcard') {
        payload.document.idCardStyle = selectedStyle;
        payload.document.idCardBgUrl = customBgUrl;
      }

      const res = await api.put('/branding', payload);
      if (res.data?.success) {
        toast.success(`Default ${type} template design saved successfully!`);
        if (refreshBranding) refreshBranding();
        if (onSaved) onSaved(res.data.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save template configuration');
    } finally {
      setSaving(false);
    }
  };

  const currentPreset = presets.find(p => p.id === selectedStyle) || presets[0];
  const schoolName = branding?.identity?.schoolName || 'Arion International Academy';
  const schoolLogo = branding?.visual?.logoUrl || '/arionschool-logo.png';

  return (
    <div className="space-y-6">
      {/* ── Top Header Notice ── */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
            {type === 'certificate' ? <FiAward /> : type === 'marksheet' ? <FiFileText /> : <FiCreditCard />}
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide">
              System Default {type.toUpperCase()} Template Engine
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Customize your institution's background frame, authorized signatures, and print visibility.
              All certificates and ID cards generated across this school automatically use these settings.
            </p>
          </div>
        </div>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded-lg shadow-sm transition-all"
        >
          {saving ? <FiRefreshCw className="animate-spin" /> : <FiSave />}
          Save Template Settings
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ── LEFT: Live Visual Document Preview (7 Cols) ── */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                <FiEye className="text-blue-600" />
                Live Document Preview (Generated Output)
              </span>
              <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                100% Production Ready
              </span>
            </div>

            {/* Document Preview Canvas Mock */}
            {type === 'certificate' ? (
              <div
                className="relative rounded-lg p-8 border-4 text-center shadow-md overflow-hidden min-h-[360px] flex flex-col justify-between"
                style={{
                  borderColor: currentPreset.borderColor,
                  background: customBgUrl ? `url(${customBgUrl}) center/cover no-repeat` : currentPreset.bgPattern
                }}
              >
                {/* School Header */}
                <div>
                  {printOptions.showSchoolLogo && (
                    <img src={schoolLogo} alt="Logo" className="w-14 h-14 mx-auto object-contain mb-2 drop-shadow-sm" />
                  )}
                  <h2 className="text-xl font-extrabold text-slate-900 tracking-wide uppercase">
                    {schoolName}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-600 uppercase tracking-widest mt-1">
                    AFFILIATED TO CBSE • NEW DELHI • RECOGNIZED CAMPUS
                  </p>
                  <div className="w-32 h-0.5 bg-amber-500 mx-auto my-3" />
                  <h4 className="text-sm font-bold text-amber-700 tracking-wider uppercase">
                    Certificate of Academic Excellence
                  </h4>
                </div>

                {/* Body Content */}
                <div className="my-4 px-4">
                  <p className="text-xs text-slate-600 italic">This is proudly awarded to</p>
                  <h3 className="text-lg font-black text-slate-900 underline decoration-amber-400 underline-offset-4 my-1">
                    AARAV VIKRAM SHARMA
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed max-w-md mx-auto">
                    of <b>Class 10 - Section A</b> for outstanding scholastic achievement and meritorious conduct during the academic session 2026-2027.
                  </p>
                </div>

                {/* Footer Signatures */}
                <div className="flex items-end justify-between pt-4 border-t border-slate-200 text-left text-[11px]">
                  <div>
                    {printOptions.showIssueDate && (
                      <p className="text-slate-600">Date of Issue: <b>28-Nov-2026</b></p>
                    )}
                    <p className="text-slate-600">Cert No: <b>ARN-CRT-2026-0842</b></p>
                  </div>

                  {printOptions.showSchoolStamp && schoolStampUrl ? (
                    <img src={schoolStampUrl} alt="Stamp" className="w-16 h-16 object-contain opacity-80" />
                  ) : printOptions.showSchoolStamp ? (
                    <div className="w-14 h-14 rounded-full border-2 border-dashed border-amber-600 flex items-center justify-center text-[9px] font-bold text-amber-700 uppercase rotate-[-12deg]">
                      Seal & Stamp
                    </div>
                  ) : null}

                  <div className="text-right">
                    {printOptions.showPrincipalSignature && principalSigUrl ? (
                      <img src={principalSigUrl} alt="Signature" className="h-8 object-contain ml-auto mb-1" />
                    ) : printOptions.showPrincipalSignature ? (
                      <div className="h-6 w-24 border-b border-slate-400 ml-auto mb-1 flex items-center justify-center text-[10px] italic text-slate-400">
                        Signature
                      </div>
                    ) : null}
                    <p className="font-bold text-slate-800">{signatoryTitle}</p>
                  </div>
                </div>
              </div>
            ) : type === 'marksheet' ? (
              /* Marksheet Preview */
              <div
                className="relative rounded-lg p-6 border-2 text-center shadow-md overflow-hidden min-h-[380px] flex flex-col justify-between"
                style={{
                  borderColor: currentPreset.borderColor,
                  background: customBgUrl ? `url(${customBgUrl}) center/cover no-repeat` : currentPreset.bgPattern
                }}
              >
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 uppercase">{schoolName}</h3>
                  <p className="text-[10px] text-slate-600 font-bold uppercase tracking-wider">
                    Continuous & Comprehensive Evaluation (CCE) • Report Card
                  </p>
                  <div className="flex justify-between items-center text-[10px] bg-white bg-opacity-80 p-2 rounded border border-slate-200 mt-2 text-left">
                    <span>Student: <b>Aarav Sharma</b></span>
                    <span>Roll No: <b>12</b></span>
                    <span>Class: <b>10th - A</b></span>
                    <span>Session: <b>2026-2027</b></span>
                  </div>
                </div>

                {/* Score Matrix Table Mock */}
                <div className="my-3 overflow-hidden rounded border border-slate-300 bg-white bg-opacity-95 text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                      <tr>
                        <th className="p-1.5">Subject</th>
                        <th className="p-1.5 text-center">Max Marks</th>
                        <th className="p-1.5 text-center">Obtained</th>
                        <th className="p-1.5 text-center">Grade</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      <tr><td className="p-1.5 font-medium">English Core</td><td className="p-1.5 text-center">100</td><td className="p-1.5 text-center font-bold">92</td><td className="p-1.5 text-center font-bold text-emerald-600">A1</td></tr>
                      <tr><td className="p-1.5 font-medium">Mathematics</td><td className="p-1.5 text-center">100</td><td className="p-1.5 text-center font-bold">95</td><td className="p-1.5 text-center font-bold text-emerald-600">A1</td></tr>
                      <tr><td className="p-1.5 font-medium">Science & Tech</td><td className="p-1.5 text-center">100</td><td className="p-1.5 text-center font-bold">88</td><td className="p-1.5 text-center font-bold text-blue-600">A2</td></tr>
                      <tr><td className="p-1.5 font-medium">Social Studies</td><td className="p-1.5 text-center">100</td><td className="p-1.5 text-center font-bold">90</td><td className="p-1.5 text-center font-bold text-emerald-600">A1</td></tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-between items-center text-[11px] pt-2 border-t border-slate-200">
                  <span>Overall Result: <b className="text-emerald-700">QUALIFIED (91.25%)</b></span>
                  <span>{signatoryTitle}: <b>Verified ✓</b></span>
                </div>
              </div>
            ) : (
              /* ID Card Preview (Front & Back) */
              <div className="grid grid-cols-2 gap-4">
                {/* ID Card Front */}
                <div
                  className="rounded-xl border p-4 text-center shadow-md relative min-h-[260px] flex flex-col justify-between"
                  style={{
                    borderColor: currentPreset.borderColor,
                    background: customBgUrl ? `url(${customBgUrl}) center/cover no-repeat` : currentPreset.bgPattern
                  }}
                >
                  <div className="text-white">
                    <h4 className="text-xs font-black uppercase tracking-wider">{schoolName}</h4>
                    <p className="text-[9px] text-blue-100 font-semibold">STUDENT IDENTITY BADGE</p>
                  </div>

                  <div className="bg-white rounded-lg p-2.5 my-2 shadow-sm text-center">
                    <div className="w-16 h-16 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center mx-auto mb-1.5 border border-blue-300">
                      PHOTO
                    </div>
                    <h5 className="text-xs font-bold text-slate-900">Aarav Sharma</h5>
                    <p className="text-[10px] text-slate-600">Class 10-A • Roll #12</p>
                    <p className="text-[10px] text-blue-700 font-bold mt-0.5">ID: ARN-STU-2026-0042</p>
                  </div>

                  <div className="text-[9px] text-white flex justify-between font-medium">
                    <span>Blood: O+</span>
                    <span>Valid: 2026-2027</span>
                  </div>
                </div>

                {/* ID Card Back */}
                <div className="rounded-xl border border-slate-300 bg-white p-4 text-left shadow-md flex flex-col justify-between min-h-[260px]">
                  <div>
                    <h6 className="text-[10px] font-bold text-slate-800 uppercase border-b pb-1">Emergency & Guardian</h6>
                    <div className="text-[10px] text-slate-600 space-y-1 mt-2">
                      <p>Father: <b>Dr. Vikram Sharma</b></p>
                      <p>Emergency Phone: <b>+91 98765 43210</b></p>
                      <p>Bus Route: <b>Route 04 (Civil Lines)</b></p>
                      <p>Address: <b>Napier Town, Jabalpur (M.P.)</b></p>
                    </div>
                  </div>

                  <div className="border-t pt-2 text-center">
                    <div className="h-6 bg-slate-200 rounded flex items-center justify-center text-[9px] font-mono text-slate-700 tracking-widest">
                      ||| | |||| | ||||| | ||
                    </div>
                    <p className="text-[8px] text-slate-500 mt-1">Authorized Institutional Badge</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Customizer Options & Background Image (5 Cols) ── */}
        <div className="lg:col-span-5 space-y-5">
          {/* 1. Background Image Upload & Presets */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <FiImage className="text-blue-600" />
              Template Background Image
            </h4>

            {/* Upload Custom BG */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Upload Custom School Background / Watermark Frame
              </label>
              <div className="flex items-center gap-3">
                <label className="flex-1 cursor-pointer border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50 rounded-lg p-3 text-center transition-all">
                  <FiUpload className="mx-auto text-slate-400 mb-1" />
                  <span className="text-xs text-slate-600 font-medium block">
                    {uploadingBg ? 'Uploading...' : 'Click to Upload Image (PNG/JPG)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, 'bg')}
                    className="hidden"
                  />
                </label>
                {customBgUrl ? (
                  <button
                    onClick={() => setCustomBgUrl('')}
                    className="text-xs text-rose-600 hover:underline px-2"
                  >
                    Clear Custom
                  </button>
                ) : null}
              </div>
            </div>

            {/* Built-In Curated Presets */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Or Select From Pre-Designed Institutional Styles
              </label>
              <div className="grid grid-cols-1 gap-2.5">
                {presets.map((p) => {
                  const isSelected = selectedStyle === p.id && !customBgUrl;
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedStyle(p.id);
                        setCustomBgUrl('');
                      }}
                      className={`cursor-pointer border rounded-lg p-3 flex items-center justify-between transition-all ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/50 shadow-sm'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-7 h-7 rounded border shadow-xs"
                          style={{ borderColor: p.borderColor, backgroundColor: p.bgColor }}
                        />
                        <div>
                          <p className="text-xs font-bold text-slate-800">{p.name}</p>
                          <p className="text-[11px] text-slate-500 line-clamp-1">{p.description}</p>
                        </div>
                      </div>
                      {isSelected && <FiCheck className="text-blue-600 text-base flex-shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Print Elements & Field Toggles */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
              <FiSettings className="text-blue-600" />
              Print Elements Visibility
            </h4>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { key: 'showSchoolLogo', label: 'School Crest / Logo' },
                { key: 'showStudentPhoto', label: 'Student Photo' },
                { key: 'showPrincipalSignature', label: 'Principal Signature' },
                { key: 'showSchoolStamp', label: 'Official School Stamp' },
                { key: 'showBarcodeQr', label: 'Barcode / QR Verification' },
                { key: 'showIssueDate', label: 'Date of Issue' }
              ].map(({ key, label }) => (
                <label key={key} className="flex items-center gap-2 p-2 rounded hover:bg-slate-50 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={printOptions[key]}
                    onChange={(e) => setPrintOptions(prev => ({ ...prev, [key]: e.target.checked }))}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-slate-700 font-medium">{label}</span>
                </label>
              ))}
            </div>

            {/* Signature & Stamp Uploads */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Principal Signature
                </label>
                <label className="block cursor-pointer border border-dashed border-slate-300 hover:border-blue-500 rounded p-2 text-center text-[10px] text-slate-600 bg-slate-50">
                  {principalSigUrl ? '✓ Signature Uploaded' : 'Upload PNG'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, 'signature')}
                    className="hidden"
                  />
                </label>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  School Stamp / Crest
                </label>
                <label className="block cursor-pointer border border-dashed border-slate-300 hover:border-blue-500 rounded p-2 text-center text-[10px] text-slate-600 bg-slate-50">
                  {schoolStampUrl ? '✓ Stamp Uploaded' : 'Upload PNG'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload(e, 'stamp')}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <button
              onClick={handleSave}
              disabled={saving}
              className="w-full mt-3 flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs py-2.5 rounded-lg shadow-sm transition-all"
            >
              {saving ? <FiRefreshCw className="animate-spin" /> : <FiSave />}
              Save Design & Background for All {type.toUpperCase()}s
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
