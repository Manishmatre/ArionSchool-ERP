import SchoolPreview from '../../shared/SchoolPreview';
import React, { useState } from 'react';
import {
  FiActivity, FiArrowRight, FiCheck, FiCheckCircle, FiChevronDown, FiChevronUp, FiGlobe, FiX, FiZap
} from 'react-icons/fi';
import { getApiBaseUrl } from './utils/api';

export default function App() {
  const [subdomainInput, setSubdomainInput] = useState('');
  const [subdomainStatus, setSubdomainStatus] = useState(null); // 'available' | 'checking' | null
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState(0);
  const [demoFormData, setDemoFormData] = useState({
    name: '',
    schoolName: '',
    email: '',
    phone: '',
    studentCount: '500-1000',
    board: 'CBSE'
  });
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoError, setDemoError] = useState('');
  const [demoSuccess, setDemoSuccess] = useState('');
  const [subdomainError, setSubdomainError] = useState('');

  const handleCheckSubdomain = async (e) => {
    e.preventDefault();
    const clean = subdomainInput.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!clean) return;

    setSubdomainStatus('checking');
    setSubdomainError('');
    try {
      const response = await fetch(`${getApiBaseUrl()}/platform-admin/public/check-subdomain/${encodeURIComponent(clean)}`);
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || 'Could not check this school portal name.');
      setSubdomainStatus(payload);
    } catch (error) {
      setSubdomainStatus(null);
      setSubdomainError(error.message || 'Could not check this school portal name. Please try again.');
    }
  };

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    setDemoSubmitted(true);
    setDemoError('');
    try {
      const response = await fetch(`${getApiBaseUrl()}/platform-admin/public/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          schoolName: demoFormData.schoolName,
          contactName: demoFormData.name,
          email: demoFormData.email,
          phone: demoFormData.phone,
          studentCount: demoFormData.studentCount,
          board: demoFormData.board,
          requestedSubdomain: subdomainStatus?.available ? subdomainStatus.subdomain : ''
        })
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.message || 'We could not submit your request. Please try again.');
      setDemoSuccess(payload.message || 'Your school demo request has been received. Our team will contact you.');
      setDemoFormData({ name: '', schoolName: '', email: '', phone: '', studentCount: '500-1000', board: 'CBSE' });
    } catch (error) {
      setDemoError(error.message || 'We could not submit your request. Please try again.');
    } finally {
      setDemoSubmitted(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 font-sans selection:bg-indigo-600 selection:text-white">
      {/* 1. SCHOOL ERP ANNOUNCEMENT */}
      <div className="bg-gradient-to-r from-amber-600 via-indigo-600 to-purple-600 text-white text-xs sm:text-sm font-semibold py-2.5 px-4 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <div className="flex items-center gap-2">
            <span className="bg-white/20 backdrop-blur-md px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wide">
              ArionSchool ERP
            </span>
            <span>
              A connected platform for your school’s daily operations
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-white text-xs hidden xl:inline">
              Admissions, academics, finance, communication and reporting
            </span>
            <button
              onClick={() => setIsDemoModalOpen(true)}
              className="bg-white text-indigo-900 hover:bg-amber-100 px-3 py-1 rounded-md text-xs font-bold transition shadow-xs flex items-center gap-1"
            >
              <span>Book a Demo</span>
              <FiArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* 2. MAIN HEADER / NAVIGATION */}
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img className="w-10 h-10 shrink-0" src="/arionschool.svg" alt="" />
            <div>
              <span className="text-sm sm:text-xl font-extrabold text-slate-900 tracking-tight flex items-center gap-1.5">
                ArionSchool ERP
              </span>
              <p className="text-[10px] text-slate-600 font-medium">by ArionexTech</p>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-7 text-sm font-medium text-slate-700">
            <a href="#features" className="hover:text-indigo-700 transition">ERP Modules</a>
            <a href="#subdomains" className="hover:text-indigo-700 transition">School Subdomains</a>
            <a href="#live-previews" className="hover:text-indigo-700 transition">Interactive Demo</a>
            <a href="#pricing" className="text-amber-700 hover:text-amber-800 font-bold transition flex items-center gap-1">
              <span>Request a Demo</span>
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
            </a>
            <a href="#faq" className="hover:text-indigo-700 transition">FAQ</a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={import.meta.env.VITE_LMS_BASE_URL || 'https://app.arionschool.com'}
              className="text-xs sm:text-sm whitespace-nowrap font-semibold text-slate-700 hover:text-indigo-700 px-2 sm:px-3 py-2 rounded-lg border border-slate-200 hover:border-slate-500 transition"
            >
              <span className="hidden sm:inline">School Portal </span>Login
            </a>
            <button
              onClick={() => setIsDemoModalOpen(true)}
              className="text-xs sm:text-sm font-bold bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white px-4 py-2 rounded-lg shadow-md shadow-indigo-600/20 transition hidden sm:flex items-center gap-1.5"
            >
              <span>Get Started</span>
              <FiArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 3. HERO SECTION */}
      <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20 lg:pb-28">
        {/* Ambient Gradient Glows */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-blue-500/10 to-indigo-500/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 text-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-indigo-500/30 text-indigo-700 text-xs font-semibold mb-6 shadow-inner">
            <FiZap className="text-amber-700" />
            <span>School and campus management • Role-based access • Connected operations</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight max-w-4xl mx-auto leading-tight sm:leading-tight">
            The Intelligent School ERP Built for{' '}
            <span className="bg-gradient-to-r from-blue-700 via-indigo-600 to-purple-700 bg-clip-text text-transparent">
              Modern Educational Excellence
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-slate-700 max-w-2xl mx-auto leading-relaxed">
            Automate student admissions, multi-head Razorpay fee collection, anti-cheat exam seating,
            CBSE/State CCE report cards, RFID attendance, and Teacher AI copilot on your school's own dedicated portal.
          </p>

          {/* CTAs */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => setIsDemoModalOpen(true)}
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-700 hover:from-indigo-500 hover:to-purple-500 text-white font-bold text-sm shadow-xl shadow-indigo-600/30 transition flex items-center justify-center gap-2 group"
            >
              <span>Request a School Demo</span>
              <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
            </button>
            <a
              href="#live-previews"
              className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-semibold text-sm transition flex items-center justify-center gap-2"
            >
              <FiActivity className="text-indigo-700 w-4 h-4" />
              <span>Explore the school portal</span>
            </a>
          </div>

          {/* Quick Metrics Bar */}
          <div id="features" className="scroll-mt-2 mt-14 pt-8 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl mx-auto">
            {['Admissions', 'Attendance', 'Fees', 'Academics'].map((module) => (
              <div key={module}>
                <p className="text-lg sm:text-xl font-extrabold text-slate-900">{module}</p>
                <p className="text-xs text-slate-600 mt-1">Connected school workflow</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. SUBDOMAIN CLAIMER SECTION */}
      <section id="subdomains" className="py-16 bg-slate-50 border-y border-slate-200/80 relative">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-3">
            <FiGlobe className="w-3.5 h-3.5" />
            <span>Dedicated School Domain</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Claim Your School’s Dedicated Cloud Portal
          </h2>
          <p className="text-sm text-slate-600 mt-2 max-w-lg mx-auto">
            Every school gets its own isolated branded subdomain with independent logins for Super Admins, Teachers, Accountants, Parents, and Students.
          </p>

          <form onSubmit={handleCheckSubdomain} className="mt-8 max-w-xl mx-auto flex flex-col sm:flex-row items-center gap-2">
            <div className="relative flex-1 w-full">
              <input
                type="text"
                placeholder="e.g. dps-delhi, stmarys-pune"
                value={subdomainInput}
                onChange={(e) => {
                  setSubdomainInput(e.target.value);
                  setSubdomainStatus(null);
                }}
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent font-medium"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm transition shadow-md shadow-indigo-600/30 whitespace-nowrap"
            >
              Check Availability
            </button>
          </form>

          {subdomainStatus && typeof subdomainStatus === 'object' && (
            <div className="mt-4 p-4 rounded-xl bg-blue-50 border border-indigo-500/40 max-w-xl mx-auto text-left animate-fade-in flex flex-wrap [overflow-wrap:anywhere] items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                  <FiCheckCircle className="w-4 h-4" />
                  <span>{subdomainStatus.available ? 'School portal name is available' : 'School portal name is unavailable'}</span>
                </p>
                <p className="text-sm font-bold text-slate-900 font-mono mt-0.5">
                  {subdomainStatus.subdomain}
                </p>
                <p className="text-xs text-slate-600 mt-1">
                  {subdomainStatus.message || 'You can request this portal name during school onboarding.'}
                </p>
              </div>
              <button
                onClick={() => setIsDemoModalOpen(true)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold transition shrink-0"
              >
                Request a demo
              </button>
            </div>
          )}
          {subdomainError && <p role="alert" className="mt-3 text-sm text-rose-700">{subdomainError}</p>}
        </div>
      </section>

      <SchoolPreview id="live-previews" includeAttendance
        portalUrl={import.meta.env.VITE_LMS_BASE_URL || 'https://app.arionschool.com'} />

      {/* 6. SCHOOL ERP ONBOARDING */}
      <section id="pricing" className="py-20 bg-slate-50 border-t border-slate-200 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-14">
            <span className="px-3.5 py-1 rounded-full bg-amber-500/20 text-amber-700 text-xs font-extrabold uppercase tracking-wider border border-amber-500/30">School ERP</span>
            <h2 className="text-3xl sm:text-5xl font-black text-slate-900 mt-3">
              A practical platform for <span className="text-amber-700">everyday school operations</span>
            </h2>
            <p className="text-slate-700 text-sm sm:text-base mt-3">
              Talk with our team about your school’s size, workflows and onboarding needs.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 max-w-5xl mx-auto items-stretch">
            {/* Standard Tier */}
            <div className="bg-white border border-slate-200 rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Starter School</h3>
                <p className="text-xs text-slate-600 mt-1">For primary or standalone institutions.</p>
                <div className="mt-4 pb-4 border-b border-slate-200">
                  <span className="text-3xl font-black text-slate-900">School</span>
                  <span className="text-xs text-slate-600 font-medium"> ERP</span>
                </div>
                <ul className="mt-5 space-y-3 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Student records, admissions and school operations</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Admissions & Fee Management</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Student Report Cards</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>School portal setup</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => setIsDemoModalOpen(true)}
                className="mt-8 w-full py-2.5 rounded-xl border border-slate-200 hover:border-slate-500 text-slate-800 text-xs font-bold transition"
              >
                Request a demo
              </button>
            </div>

            {/* FULL SCHOOL ERP */}
            <div className="relative bg-gradient-to-b from-blue-50 to-white border-2 border-amber-500/80 rounded-2xl p-7 flex flex-col justify-between shadow-2xl shadow-indigo-500/10 lg:-translate-y-2">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-amber-600 text-indigo-950 text-[11px] font-black uppercase tracking-wider shadow">
                ArionSchool ERP
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">Complete School ERP</h3>
                <p className="text-xs text-amber-700 mt-1">All modules unlocked. Zero feature restrictions.</p>
                <div className="mt-4 pb-4 border-b border-slate-200">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-black text-amber-700">Flexible</span>
                  </div>
                  <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                    Plans are tailored to your school’s requirements
                  </p>
                </div>
                <ul className="mt-5 space-y-3 text-xs text-slate-800">
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>All Modules Included:</strong> Fees, CCE, RFID, AI, TC, Seating</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>Dedicated School Subdomain</strong> + Custom Domain (CNAME)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>Automated Razorpay Fee Desk</strong> with split heads</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>Teacher AI Copilot:</strong> Lesson plans & quiz engine</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>Data onboarding:</strong> Migration planned with your school team</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0 font-bold" />
                    <span><strong>Onboarding support</strong> for administrators and school staff</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => setIsDemoModalOpen(true)}
                className="mt-8 w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-indigo-950 font-black text-sm transition shadow-lg shadow-amber-500/30 hover:scale-[1.02]"
              >
                Request a school demo
              </button>
            </div>

            {/* Enterprise Tier */}
            <div className="bg-white border border-slate-200 rounded-2xl p-7 flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Trust / Multi-Campus</h3>
                <p className="text-xs text-slate-600 mt-1">For school groups managing multiple campuses.</p>
                <div className="mt-4 pb-4 border-b border-slate-200">
                  <span className="text-3xl font-black text-slate-900">Custom</span>
                  <span className="text-xs text-slate-600 font-medium"> School Group</span>
                </div>
                <ul className="mt-5 space-y-3 text-xs text-slate-700">
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Unlimited Campuses & Branches</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Centralized Headquarters Dashboard</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Cross-Campus Student Transfers</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <FiCheck className="text-emerald-700 shrink-0" />
                    <span>Custom ERP Integration APIs</span>
                  </li>
                </ul>
              </div>
              <button
                onClick={() => setIsDemoModalOpen(true)}
                className="mt-8 w-full py-2.5 rounded-xl border border-slate-200 hover:border-slate-500 text-slate-800 text-xs font-bold transition"
              >
                Contact Enterprise
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 7. FREQUENTLY ASKED QUESTIONS */}
      <section id="faq" className="py-20 max-w-4xl mx-auto px-4 sm:px-6">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Frequently Asked Questions
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            Answers about ArionSchool ERP.
          </p>
        </div>

        <div className="space-y-3">
          {[
            {
              q: "How can our school get started?",
              a: "Request a demo with your school name and contact details. The ArionSchool ERP team will follow up to understand your requirements and plan onboarding."
            },
            {
              q: "Will our school get its own dedicated login and URL?",
              a: "Each school has its own secure workspace. Portal URLs and any custom domain setup are confirmed during onboarding."
            },
            {
              q: "How do we migrate our existing student data from Excel or another software?",
              a: "We review your existing records with you and agree on a migration plan before importing student, staff and fee data. Timing depends on data quality and volume."
            },
            {
              q: "Is our school's financial and student data strictly private and isolated?",
              a: "School data is separated by tenant and campus access. Staff permissions determine which school records each account can access."
            },
            {
              q: "Can parents pay school fees online via UPI or Net Banking?",
              a: "Online payment options depend on your school’s configured payment gateway and account. Our team can review the setup during onboarding."
            }
          ].map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden transition"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between text-sm font-bold text-slate-900 hover:text-indigo-700 transition"
                >
                  <span>{item.q}</span>
                  {isOpen ? <FiChevronUp className="w-4 h-4 text-indigo-700" /> : <FiChevronDown className="w-4 h-4 text-slate-500" />}
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-xs text-slate-700 leading-relaxed border-t border-slate-200/60 pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 8. FOOTER */}
      <footer className="border-t border-slate-200 bg-slate-50 py-12 text-xs text-slate-600">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <img className="w-10 h-10 shrink-0" src="/arionschool.svg" alt="" />
              <span className="font-extrabold text-slate-900 text-base">ArionSchool ERP</span>
            </div>
            <p className="text-slate-600 leading-relaxed">
              School Management ERP for school leaders, teachers, staff, parents and students.
            </p>
            <p className="text-[11px] text-slate-500 mt-3">
              © {new Date().getFullYear()} ArionSchool ERP by ArionexTech. All rights reserved.
            </p>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider mb-3 text-[11px]">Core Modules</h4>
            <ul className="space-y-2">
              <li><a href="#live-previews" className="hover:text-indigo-700 transition">Razorpay Fee Counter</a></li>
              <li><a href="#live-previews" className="hover:text-indigo-700 transition">CBSE CCE Report Cards</a></li>
              <li><a href="#live-previews" className="hover:text-indigo-700 transition">RFID Student Attendance</a></li>
              <li><a href="#live-previews" className="hover:text-indigo-700 transition">Teacher AI Copilot</a></li>
              <li><a href="#live-previews" className="hover:text-indigo-700 transition">Transfer Certificates (TC)</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider mb-3 text-[11px]">SaaS Architecture</h4>
            <ul className="space-y-2">
              <li><a href="#subdomains" className="hover:text-indigo-700 transition">School Subdomains</a></li>
              <li><a href="#pricing" className="hover:text-indigo-700 transition">School ERP Plans</a></li>
              <li><a href={import.meta.env.VITE_LMS_BASE_URL || 'https://app.arionschool.com'} className="hover:text-indigo-700 transition">School Login</a></li>
              <li><a href="#faq" className="hover:text-indigo-700 transition">Data & Onboarding</a></li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-slate-900 uppercase tracking-wider mb-3 text-[11px]">Contact & Support</h4>
            <p className="text-slate-700">ArionSchool ERP by ArionexTech</p>
            {import.meta.env.VITE_SUPPORT_EMAIL && <a className="mt-2 block" href={'mailto:' + import.meta.env.VITE_SUPPORT_EMAIL}>{import.meta.env.VITE_SUPPORT_EMAIL}</a>}
            {import.meta.env.VITE_SUPPORT_PHONE && <a className="mt-2 block" href={'tel:' + import.meta.env.VITE_SUPPORT_PHONE}>{import.meta.env.VITE_SUPPORT_PHONE}</a>}
          </div>
        </div>
      </footer>

      {/* 9. SCHOOL DEMO REQUEST */}
      {isDemoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full max-h-[90dvh] overflow-y-auto p-5 sm:p-6 shadow-2xl relative">
            <button
              onClick={() => setIsDemoModalOpen(false)}
              aria-label="Close demo form"
              className="absolute top-4 right-4 text-slate-600 hover:text-indigo-700 p-1 rounded-lg"
            >
              <FiX className="w-5 h-5" />
            </button>

            <div className="text-center pb-4 border-b border-slate-200">
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 text-[10px] font-black uppercase tracking-wider border border-amber-500/30">
                ArionSchool ERP
              </span>
              <h3 className="text-xl font-bold text-slate-900 mt-2">
                Request a School ERP Demo
              </h3>
              <p className="text-xs text-slate-600 mt-1">
                Share your school details and our team will contact you about the platform and onboarding.
              </p>
            </div>

            {demoSuccess ? (
              <div className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-50 p-4 text-center" role="status">
                <FiCheckCircle className="w-8 h-8 text-emerald-700 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">Request received</p>
                <p className="text-xs text-slate-700 mt-1">{demoSuccess}</p>
                <button type="button" onClick={() => { setIsDemoModalOpen(false); setDemoSuccess(''); }} className="mt-4 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white">Done</button>
              </div>
            ) : <form onSubmit={handleDemoSubmit} className="mt-4 space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Your Full Name & Designation</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rajesh Sharma, Principal"
                  value={demoFormData.name}
                  onChange={(e) => setDemoFormData({ ...demoFormData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">School / Institution Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. St. Xavier's International School"
                  value={demoFormData.schoolName}
                  onChange={(e) => setDemoFormData({ ...demoFormData, schoolName: e.target.value })}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Official Email</label>
                  <input
                    type="email"
                    required
                    placeholder="principal@school.edu"
                    value={demoFormData.email}
                    onChange={(e) => setDemoFormData({ ...demoFormData, email: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mobile / WhatsApp</label>
                  <input
                    type="tel"
                    required
                    placeholder="+91 98765 43210"
                    value={demoFormData.phone}
                    onChange={(e) => setDemoFormData({ ...demoFormData, phone: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Approx. Student Strength</label>
                  <select
                    value={demoFormData.studentCount}
                    onChange={(e) => setDemoFormData({ ...demoFormData, studentCount: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="100-500">100 - 500 Students</option>
                    <option value="500-1000">500 - 1,000 Students</option>
                    <option value="1000-2500">1,000 - 2,500 Students</option>
                    <option value="2500+">2,500+ Students</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Affiliation Board</label>
                  <select
                    value={demoFormData.board}
                    onChange={(e) => setDemoFormData({ ...demoFormData, board: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="CBSE">CBSE</option>
                    <option value="ICSE">ICSE / ISC</option>
                    <option value="State">State Board</option>
                    <option value="IB/Cambridge">IB / Cambridge</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={demoSubmitted}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 text-indigo-950 font-black text-sm transition shadow-lg shadow-amber-500/20 mt-4 disabled:opacity-70"
              >
                {demoSubmitted ? 'Sending request…' : 'Request a school demo'}
              </button>
              {demoError && <p role="alert" className="text-rose-700 text-xs">{demoError}</p>}
            </form>}
          </div>
        </div>
      )}
    </div>
  );
}
