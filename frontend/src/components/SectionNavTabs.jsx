import { navigation } from '../navigation/portal.mjs';
import React from 'react';
import TabStrip from './ui/TabStrip';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowLeft } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useBranding } from '../context/BrandingContext';

/**
 * Unified Horizontal Top Tab Bar across all portals and roles.
 * Ensures 100% consistent sub-navigation on every Admin, School, Teacher, Accountant, Parent, and Student page.
 */
export default function SectionNavTabs({ extraActions = null, portalRef = null }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isDarkCanvas, themeMode } = useBranding();
  const nav = navigation(user?.role, location, user);
  const isSubPage = nav.detail;
  const { pathname, search, hash } = location;

  return (
    <div
      className={`border-b shadow-sm z-30 flex-shrink-0 px-3 sm:px-5 lg:px-6 transition-colors duration-200 ${
        isDarkCanvas
          ? 'bg-slate-900 border-slate-800'
          : themeMode === 'tinted-studio'
            ? 'bg-white/90 backdrop-blur-sm border-slate-200/80'
            : 'bg-white border-slate-200/90'
      }`}
    >
      <div className="erp-section-bar flex flex-wrap items-center justify-between min-h-[44px] gap-x-3">
        {/* Left Side: Consistent Horizontal Top Section Tabs */}
        <TabStrip activeKey={pathname + search + hash} label="sections" className="xl:flex-1">
          {nav.tabs.map((tab, idx) => {
            const active = nav.active === tab.path;
            return (
              <Link
                key={idx}
                to={tab.path} aria-current={active ? "page" : undefined}
                style={active ? (
                  isDarkCanvas ? {
                    color: 'rgb(var(--brand-300))',
                    borderBottomColor: 'rgb(var(--brand-400))',
                    backgroundColor: 'rgb(var(--brand-600) / 0.18)'
                  } : {
                    color: 'rgb(var(--brand-700))',
                    borderBottomColor: 'rgb(var(--brand-600))',
                    backgroundColor: 'rgb(var(--brand-50) / 0.72)'
                  }
                ) : undefined}
                className={`text-xs font-semibold px-3 py-2.5 rounded-t-md transition-all whitespace-nowrap border-b-2 flex items-center gap-1.5 ${
                  active
                    ? 'font-bold'
                    : isDarkCanvas
                      ? 'text-slate-300 border-transparent hover:text-white hover:bg-slate-800/80 hover:border-slate-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:bg-slate-50 hover:border-slate-300'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </TabStrip>

        {/* Right Side: Back Button & Contextual Page Actions */}
        <div className="erp-actions flex flex-wrap max-w-full items-center gap-2 py-1 xl:ml-auto">
          {isSubPage && (
            <button
              type="button"
              onClick={() => navigate(nav.parent)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 hover:text-slate-900 shadow-2xs transition whitespace-nowrap"
              title="Back to section"
            >
              <FiArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          )}

          {extraActions && (
            <div className="flex items-center gap-2">
              {extraActions}
            </div>
          )}

          {/* Contextual Action Portal Container */}
          <div
            ref={portalRef}
            id="header-extra-actions-portal"
            className="flex min-w-0 flex-wrap items-center gap-2 empty:hidden [&_button]:text-xs [&_button]:py-1.5 [&_button]:px-3 [&_button]:whitespace-nowrap [&_a]:text-xs [&_a]:py-1.5 [&_a]:px-3 [&_a]:whitespace-nowrap"
          />
        </div>
      </div>
    </div>
  );
}
