import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import usePlatformSettings from '../hooks/usePlatformSettings';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import SectionNavTabs from './SectionNavTabs';
import AiAssistantDrawer from './ai/AiAssistantDrawer';
import { useAuth } from '../context/AuthContext';
import HeaderPortalContext from '../context/HeaderPortalContext';

const Layout = ({ children, title, breadcrumbs, actions }) => {
  const { user } = useAuth();
  const settings = usePlatformSettings();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [headerPortalEl, setHeaderPortalEl] = useState(null);
  const { pathname } = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024 && sessionStorage.getItem('erp:collapsed') !== '1';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mq = window.matchMedia('(min-width: 1024px)');
    const handleChange = (e) => {
      setIsSidebarOpen(e.matches && sessionStorage.getItem('erp:collapsed') !== '1');
    };

    handleChange(mq);

    if (mq.addEventListener) {
      mq.addEventListener('change', handleChange);
    } else {
      mq.addListener(handleChange);
    }

    return () => {
      if (mq.removeEventListener) {
        mq.removeEventListener('change', handleChange);
      } else {
        mq.removeListener(handleChange);
      }
    };
  }, []);

  useEffect(() => {
    if (window.matchMedia('(max-width: 1023px)').matches) setIsSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!isSidebarOpen || window.matchMedia('(min-width: 1024px)').matches) return;
    const closeOnEscape = event => {
      if (event.key === 'Escape') setIsSidebarOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isSidebarOpen]);

  const toggleSidebar = () => {
    if (window.matchMedia('(min-width: 1024px)').matches) {
      sessionStorage.setItem('erp:collapsed', isSidebarOpen ? '1' : '0');
    }
    setIsSidebarOpen(!isSidebarOpen);
  };

  return (
    <div
      style={{ backgroundColor: 'var(--brand-bg, #f8fafc)' }}
      className="erp-shell h-screen flex overflow-hidden font-sans transition-colors duration-200"
    >
      {/* 1. Left Theme-Responsive Sidebar */}
      {isSidebarOpen && <button type="button" aria-label="Dismiss sidebar" tabIndex={-1}
        onClick={() => setIsSidebarOpen(false)} className="fixed inset-0 z-50 bg-slate-950/50 lg:hidden" />}
      <Sidebar
        openAssistant={() => { setIsSidebarOpen(false); setAssistantOpen(true); }}
        role={user?.role} 
        user={user}
        isOpen={isSidebarOpen} 
        toggleSidebar={toggleSidebar} 
      />

      {/* 2. Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Theme-Responsive Header Navbar */}
        <Navbar 
          isSidebarOpen={isSidebarOpen} 
          toggleSidebar={toggleSidebar}
          pageTitle={title}
          pageBreadcrumbs={breadcrumbs}
        />

        {settings?.maintenanceMode && (
          <aside role="status" className="bg-amber-50 px-5 py-2 text-sm text-amber-950 border-b border-amber-200 break-words">
            {settings.maintenanceMessage}
          </aside>
        )}
        {/* Horizontal Sub-Navigation Tab Strip */}
        <SectionNavTabs extraActions={actions} portalRef={setHeaderPortalEl} />

        {/* Main Content - Scrollable Canvas */}
        <HeaderPortalContext.Provider value={headerPortalEl}>
          <main
            style={{ backgroundColor: 'var(--brand-bg, #f8fafc)' }}
            className="flex-1 min-h-0 min-w-0 overflow-y-auto compact-ui transition-colors duration-200"
          >
            <div className="erp-content p-3 sm:p-4 lg:p-6 max-w-[1600px] mx-auto w-full">
              {children}
            </div>
          </main>
        </HeaderPortalContext.Provider>
      </div>

      {/* Global Arion AI Assistant Floating Drawer */}
      <AiAssistantDrawer isOpen={assistantOpen} setIsOpen={setAssistantOpen} />
    </div>
  );
};

export default Layout;
