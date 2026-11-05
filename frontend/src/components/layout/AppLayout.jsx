import { useState } from 'react';
import { MdMenu, MdClose } from 'react-icons/md';
import Sidebar from './Sidebar';
import './AppLayout.css';

export default function AppLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebarCollapsed') === '1');

  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem('sidebarCollapsed', c ? '0' : '1');
      return !c;
    });
  };

  return (
    <div className="app-layout">
      <div className="app-layout__topbar-mobile">
        <button
          className="app-layout__menu-btn"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
        >
          <MdMenu />
        </button>
        <span className="app-layout__topbar-title">SPIMS</span>
      </div>

      <div className={`app-layout__sidebar-slot ${mobileOpen ? 'app-layout__sidebar-slot--open' : ''}`}>
        <Sidebar
          onNavigate={() => setMobileOpen(false)}
          collapsed={collapsed}
          onToggle={toggleCollapsed}
        />
      </div>

      {mobileOpen && (
        <button
          className="app-layout__scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
        >
          <MdClose className="app-layout__close-icon" />
        </button>
      )}

      <main className="app-layout__main">{children}</main>
    </div>
  );
}
