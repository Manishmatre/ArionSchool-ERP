import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiMenu, FiCheck, FiX, FiChevronRight, FiCalendar } from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
import { APP_VERSION } from '../config/version';
import { getHomeRouteForRole } from '../utils/roles';
import { useAuth } from '../context/AuthContext';

import api from '../api/axios';
import Overview from '../../../shared/marketing/Overview';

export default function LandingPage() {
  const { user } = useAuth();
  const site = (import.meta.env.VITE_PUBLIC_SITE_URL || (import.meta.env.DEV ? 'http://localhost:3001' : 'https://arionschool.com')).replace(/\/$/, '');
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoForm, setDemoForm] = useState({
    schoolName: '',
    contactPerson: '',
    email: '',
    phone: '',
    studentCount: '',
    board: ''
  });
  const [demoSubmitted, setDemoSubmitted] = useState(false);
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoError, setDemoError] = useState('');

  const schoolName = 'ArionSchool ERP';
  const companyName = 'ArionexTech';

  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef(null);
  const menuButton = useRef(null);
  const demo = useRef(null);
  const [submittedPhone, setSubmittedPhone] = useState('');

  useEffect(() => {
    if (!menuOpen) return;
    function dismiss(event) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButton.current?.focus();
      } else if (event.type !== 'keydown' && !header.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('keydown', dismiss);
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('keydown', dismiss);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!demoModalOpen) return;
    const dialog = demo.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, [demoModalOpen]);

  function openDemo() {
    setMenuOpen(false);
    setDemoModalOpen(true);
  }
  function closeDemo() {
    setDemoModalOpen(false);
    setDemoSubmitted(false);
    setDemoError('');
  }

  const links = [
    ['#features', 'Features'], ['#rollout', 'Implementation'], [site + '/pricing/', 'Pricing'], ['#faq', 'FAQ']
  ].map(([id, label]) => (
    <a key={id} href={id} className="flex items-center justify-between min-h-[46px] hover:text-primary-600"
      onClick={() => setMenuOpen(false)}>{label}<FiChevronRight className="xl:hidden text-slate-400" /></a>
  ));

  const handleDemoSubmit = async (e) => {
    e.preventDefault();
    setDemoSubmitting(true);
    setDemoError('');
    try {
      const response = await api.post('/platform-admin/public/leads', {
        schoolName: demoForm.schoolName,
        contactName: demoForm.contactPerson,
        intent: 'demo', sourcePage: '/', utmSource: 'school_portal',
        email: demoForm.email,
        phone: demoForm.phone,
        studentCount: demoForm.studentCount,
        board: demoForm.board
      });
      if (!response.data?.success) throw new Error(response.data?.message || 'Could not submit your demo request.');
      setSubmittedPhone(demoForm.phone);
      setDemoSubmitted(true);
      setDemoForm({
        schoolName: '',
        contactPerson: '',
        email: '',
        phone: '',
        studentCount: '',
        board: ''
      });
    } catch (error) {
      setDemoError(error.response?.data?.message || error.message || 'Could not submit your demo request. Please try again.');
    } finally {
      setDemoSubmitting(false);
    }
  };

  const getDashboardLink = () => user ? getHomeRouteForRole(user.role) : '/login';

  return (
    <div className="school-home marketing min-h-screen bg-white">
      <header ref={header} className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-2xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[62px] lg:min-h-[72px] py-2 flex gap-2 sm:gap-4 items-center justify-between">
          <Link to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2 sm:gap-3 min-w-0">
            <img src={'/arionschool.svg'} alt="" className="w-8 h-8 sm:w-10 sm:h-10 object-contain shrink-0" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[14px] min-[370px]:text-base sm:text-xl font-black tracking-tight text-slate-900 leading-tight break-words min-w-0">{schoolName}</span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-500 font-medium">by {companyName}</p>
            </div>
          </Link>

          <nav aria-label="Main navigation" className="hidden xl:flex items-center gap-5 text-sm font-semibold text-slate-600">
            {links}
          </nav>
          <div className="flex items-center gap-1.5 shrink-0">
            <Link to={getDashboardLink()}
              className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-4 min-h-[42px] rounded-xl text-sm font-bold bg-primary-600 text-white hover:bg-primary-700 shadow-sm whitespace-nowrap">
              {user ? 'Dashboard' : <><span className="hidden min-[400px]:inline">Portal</span>Login</>}
              <FiChevronRight aria-hidden="true" className="hidden sm:block" />
            </Link>
            <button ref={menuButton} type="button" className="xl:hidden grid place-items-center w-[42px] h-[42px] rounded-xl text-slate-800 hover:bg-slate-100"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'} aria-expanded={menuOpen}
              aria-controls="site-menu" onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <FiX size={22} /> : <FiMenu size={22} />}
            </button>
          </div>
        </div>
        <nav id="site-menu" hidden={!menuOpen} aria-label="Site navigation"
          className="xl:hidden absolute inset-x-0 top-full bg-white border-y border-slate-200 shadow-lg max-h-[calc(100dvh-108px)] overflow-y-auto overscroll-contain">
          <div className="mx-auto flex flex-col px-4 py-2 divide-y divide-slate-100 text-base text-slate-800 font-semibold">
            {links}
            <button type="button" onClick={openDemo} className="flex items-center justify-between min-h-[46px] text-primary-700">
              Book a Demo <FiCalendar />
            </button>
          </div>
        </nav>
      </header>

      <main><Overview site={site} onDemo={openDemo} /></main>
      <footer className="site-footer"><div className="site-wrap">
        <div><strong>ArionSchool ERP</strong>by ArionexTech · v{APP_VERSION}</div>
        <a href={site + '/about/'}>About the product</a>
        <a href={site + '/privacy/'}>Privacy policy</a>
        <a href={site + '/terms/'}>Terms of use</a>
      </div></footer>

      {/* 10. BOOK DEMO MODAL */}
      {demoModalOpen && (
        <dialog ref={demo} aria-label="Book a school demo" onCancel={closeDemo} className="home-demo m-auto w-[calc(100%-1.5rem)] max-w-lg rounded-2xl p-0 shadow-2xl backdrop:bg-slate-950/70">
          <div className="bg-white relative w-full p-4 sm:p-6 text-slate-900">
            <button
              type="button" aria-label="Close demo form" onClick={closeDemo}
              className="absolute top-2 right-2 text-slate-500 hover:text-slate-600 p-3 rounded-lg hover:bg-slate-100 transition"
            >
              <FiX className="w-5 h-5" />
            </button>

            {demoSubmitted ? (
              <div className="text-center py-8">
                <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <FiCheck className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Demo Request Submitted!</h3>
                <p className="text-sm text-slate-600 mt-2">
                  Thank you! Our school ERP onboarding specialist from {companyName} will contact you shortly on <strong>{submittedPhone}</strong>.
                </p>
              </div>
            ) : (
              <>
                <div className="mb-5 pr-8">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-bold mb-2">
                    <HiSparkles className="w-3.5 h-3.5 text-primary-600" /> School software demo
                  </div>
                  <h3 className="text-xl font-bold text-slate-950">Schedule a Live ERP Walkthrough</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    See how {schoolName} streamlines admissions, fees, and examination workflows for your school.
                  </p>
                </div>

                <form onSubmit={handleDemoSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">School / Institution Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Modern Public School"
                      value={demoForm.schoolName}
                      onChange={(e) => setDemoForm({ ...demoForm, schoolName: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Contact Person *</label>
                      <input
                        type="text"
                        required
                        placeholder="Principal / Trustee"
                        value={demoForm.contactPerson}
                        onChange={(e) => setDemoForm({ ...demoForm, contactPerson: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Mobile Number *</label>
                      <input
                        type="tel"
                        required
                        placeholder="+91 98765 43210"
                        value={demoForm.phone}
                        onChange={(e) => setDemoForm({ ...demoForm, phone: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Official Email *</label>
                      <input
                        type="email"
                        required
                        placeholder="principal@school.edu"
                        value={demoForm.email}
                        onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">Affiliation Board</label>
                      <select
                        value={demoForm.board}
                        onChange={(e) => setDemoForm({ ...demoForm, board: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                      >
                        <option value="">Choose a board (optional)</option>
                        <option value="CBSE">CBSE Board</option>
                        <option value="ICSE">ICSE / ISC Board</option>
                        <option value="State">State Education Board</option>
                        <option value="IB/Cambridge">IB / Cambridge</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Total Student Strength</label>
                    <select
                      value={demoForm.studentCount}
                      onChange={(e) => setDemoForm({ ...demoForm, studentCount: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500"
                    >
                      <option value="">Choose a range (optional)</option>
                      <option value="under-500">Under 500 Students</option>
                      <option value="500-1500">500 to 1,500 Students</option>
                      <option value="1500-3000">1,500 to 3,000 Students</option>
                      <option value="3000+">3,000+ Students (Multi-Branch)</option>
                    </select>
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={demoSubmitting}
                      className="w-full py-2.5 rounded-xl font-bold text-white bg-primary-600 hover:bg-primary-700 shadow-md shadow-primary-500/20 transition"
                    >
                      {demoSubmitting ? 'Submitting request…' : 'Submit Demo Request'}
                    </button>
                  </div>
                  {demoError && <p role="alert" className="text-rose-600 text-xs">{demoError}</p>}
                </form>
              </>
            )}
          </div>
        </dialog>
      )}
    </div>
  );
}

