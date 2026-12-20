import { APP_VERSION } from '../config/version';
import React, { useRef, useLayoutEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useBranding } from '../context/BrandingContext';
import { FiHome, FiUsers, FiBookOpen, FiCheckSquare, FiBriefcase, FiCalendar, FiBell, FiChevronLeft,
  FiChevronRight, FiSettings, FiLayers, FiFileText, FiCreditCard, FiBarChart2, FiGrid, FiAward } from 'react-icons/fi';
import { navigation } from '../navigation/portal.mjs';

const icons = {
  Dashboard: FiHome, Admissions: FiFileText, Students: FiUsers, Academics: FiBookOpen,
  Attendance: FiCheckSquare, Finance: FiCreditCard, 'Staff & HR': FiBriefcase, Communication: FiBell,
  Reports: FiBarChart2, Settings: FiSettings, Documents: FiFileText, Operations: FiLayers,
  Classroom: FiBookOpen, 'Family overview': FiCalendar, Examinations: FiAward
};
const scrollPositions = new Map();

const Sidebar = ({ role, user, openAssistant, isOpen = true, toggleSidebar = () => { } }) => {
  const location = useLocation();
  const scrollRef = useRef(null);
  const { schoolName, shortName, logoUrl, branding, isLightSidebar } = useBranding();
  const { portal: portalLabel, home, menu, active: current } = navigation(role, location, user);

  useLayoutEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollPositions.get(role) || 0;
  }, [role]);

  const handleScroll = e => scrollPositions.set(role, e.currentTarget.scrollTop);

  return (
    <aside id="erp-sidebar" aria-label="Main menu"
      style={{
        backgroundColor: 'var(--brand-sidebar, #131b2e)',
        borderColor: 'var(--brand-sidebar-border, #1e2742)'
      }}
      className={`fixed lg:static inset-y-0 left-0 z-[60] lg:z-auto max-w-[calc(100vw-42px)] border-r flex flex-col transition-all duration-300 ease-in-out shrink-0 select-none shadow-md ${isOpen ? 'w-64 translate-x-0' : 'invisible lg:visible w-64 -translate-x-full lg:w-20 lg:translate-x-0'
        }`}
    >
      {/* Top Header / Multi-Tenant School Branding with Collapse Icon */}
      <div
        style={{
          backgroundColor: 'var(--brand-sidebar, #131b2e)',
          borderColor: 'var(--brand-sidebar-border, #1e2742)'
        }}
        className="h-14 flex items-center justify-between px-3.5 sm:px-4 border-b shrink-0"
      >
        <Link to={home || '/'} className="flex items-center gap-2.5 overflow-hidden">
          <div className={`w-9 h-9 rounded-lg overflow-hidden flex items-center justify-center shadow-xs shrink-0 ${isLightSidebar ? 'bg-primary-600 text-white' : 'bg-white'}`}>
            {logoUrl ? (
              <img src={logoUrl} alt={schoolName} className="w-full h-full object-contain" />
            ) : (
              <span className={`font-extrabold text-sm ${isLightSidebar ? 'text-white' : 'text-primary-600'}`}>{(shortName || 'A')[0]}</span>
            )}
          </div>
          {isOpen && (
            <div className="flex min-w-0 flex-col truncate leading-tight">
              <span className={`font-extrabold text-sm tracking-tight truncate ${isLightSidebar ? 'text-slate-900' : 'text-white'}`}>{schoolName}</span>
              <span className={`text-[9px] font-semibold uppercase tracking-wider ${isLightSidebar ? 'text-primary-600' : 'text-primary-300'}`}>
                {branding.identity?.address?.city || 'Arion'} • {portalLabel}
              </span>
            </div>
          )}
        </Link>

        {/* Toggle Collapse Button */}
        <button
          type="button"
          onClick={toggleSidebar}
          className={`p-1.5 rounded-lg transition ${isLightSidebar ? 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70' : 'text-white/70 hover:text-white hover:bg-white/10'}`}
          aria-label={isOpen ? 'Close sidebar' : 'Expand sidebar'}
          title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        >
          {isOpen ? <FiChevronLeft className="w-4 h-4" /> : <FiChevronRight className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation List - Section headers + items */}
      <nav
        ref={scrollRef}
        onScroll={handleScroll}
        className={`flex-1 overflow-y-auto px-3 py-3 space-y-1 ${isLightSidebar ? '' : 'sidebar-scroll'}`}
      >
        {menu.map((item, idx) => {
          if (item.section) {
            if (!isOpen) return <div key={idx} className={`my-2 border-t ${isLightSidebar ? 'border-slate-200' : 'border-white/10'}`} />;
            return (
              <div key={idx} data-active-section={item.active || undefined} className={`${item.active ? "underline underline-offset-4" : ""} pt-3 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider ${isLightSidebar ? 'text-slate-400' : 'text-white/45'}`}>
                {item.section}
              </div>
            );
          }

          const Icon = icons[item.group] || FiGrid;
          const active = current === item.path;

          return (
            <Link
              key={idx}
              to={item.path} aria-label={item.label}
              aria-current={active ? "page" : undefined}
              onClick={() => { if (window.innerWidth < 1024 && isOpen) toggleSidebar(); }}
              title={!isOpen ? item.label : undefined}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all group relative ${
                isLightSidebar
                  ? active
                    ? 'bg-primary-50 text-primary-700 font-bold ring-1 ring-primary-200 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                  : active
                    ? 'bg-white/15 text-white shadow-xs ring-1 ring-white/15'
                    : 'text-white/75 hover:text-white hover:bg-white/10'
              } ${!isOpen ? 'justify-center px-2' : ''}`}
            >
              <Icon
                className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                  isLightSidebar
                    ? active ? 'text-primary-600' : 'text-slate-400 group-hover:text-slate-700'
                    : active ? 'text-primary-300' : 'text-white/55 group-hover:text-white/90'
                }`}
              />

              {isOpen && (
                <span className="truncate flex-1 tracking-wide">{item.label}</span>
              )}

              {isOpen && item.badge && (
                <span className={`px-1.5 py-0.2 rounded text-[10px] font-bold border ${
                  isLightSidebar
                    ? 'bg-primary-100 text-primary-700 border-primary-200'
                    : 'bg-primary-500/25 text-primary-200 border-primary-400/30'
                }`}>
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {openAssistant && (
        <button type="button" onClick={openAssistant}
          className="mx-3 my-2 shrink-0 rounded-lg bg-primary-600 text-white py-3 font-semibold lg:hidden">
          Open Arion AI Copilot
        </button>
      )}

      {/* Footer Branding & Version */}
      {isOpen && (
        <div
          style={{
            backgroundColor: 'var(--brand-sidebar, #131b2e)',
            borderColor: 'var(--brand-sidebar-border, #1e2742)'
          }}
          className={`p-3.5 border-t text-xs flex items-center justify-between shrink-0 ${isLightSidebar ? 'text-slate-500' : 'text-white/60'}`}
        >
          <div className={`flex items-center gap-1.5 font-medium ${isLightSidebar ? 'text-slate-700' : 'text-white/80'}`}>
            <span className="truncate max-w-[120px]">{schoolName}</span>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
              isLightSidebar ? 'bg-slate-100 text-slate-700 border-slate-200' : 'bg-white/10 text-white/85 border-white/15'
            }`}>v{APP_VERSION}</span>
          </div>
          <span className="text-emerald-500 font-semibold flex items-center gap-1.5 text-[11px]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Online
          </span>
        </div>
      )}
    </aside>
  );
};

export default Sidebar;

