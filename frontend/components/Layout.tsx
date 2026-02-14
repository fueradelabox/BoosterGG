
import React, { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import OperationsAssistantWidget from './OperationsAssistantWidget';
import { SkipLink } from './accessibility';

const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const isHomePage = location.pathname === '/';

  // Use Outlet to render child routes
  return (
    <div className="flex h-screen">
      {/* WCAG 2.4.1: Skip Navigation Link */}
      <SkipLink />
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex-1 flex flex-col overflow-hidden" role="region" aria-label="Contenido principal">
        <Header setSidebarOpen={setSidebarOpen} />
        <main
          id="main-content"
          role="main"
          aria-label="Contenido de la página"
          tabIndex={-1}
          className={`flex-1 overflow-x-hidden overflow-y-auto p-3 sm:p-4 ${isHomePage ? 'bg-transparent' : ''}`}
        >
          <Outlet />
        </main>
      </div>
      <OperationsAssistantWidget />
    </div>
  );
};

export default Layout;
