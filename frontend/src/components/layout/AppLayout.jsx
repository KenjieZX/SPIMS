import { useState } from 'react';
import { MdMenu, MdClose } from 'react-icons/md';
import Sidebar from './Sidebar';
import './AppLayout.css';

export default function AppLayout({ children }) {
  const [mobileOpen, setMobileOpen] = useState(false);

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
        <Sidebar onNavigate={() => setMobileOpen(false)} />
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
