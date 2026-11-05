import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import logo from '../../assets/spimsLogoLight.png';
import {
  MdOutlineDashboardCustomize,
  MdOutlineInventory2,
  MdOutlineLocalShipping,
  MdOutlineGroup,
  MdOutlinePayments,
  MdOutlineHistory,
  MdOutlineAssignment,
  MdOutlineReceiptLong,
  MdOutlineLogout,
} from 'react-icons/md';
import './Sidebar.css';

const LINKS = [
  { to: '/dashboard', icon: <MdOutlineDashboardCustomize />, label: 'Dashboard',        roles: ['admin', 'staff'] },
  { to: '/stock',     icon: <MdOutlineInventory2 />,         label: 'Stock List',       roles: ['admin', 'staff'] },
  { to: '/orders',    icon: <MdOutlineLocalShipping />,      label: 'Orders',           roles: ['admin', 'staff'] },
  { to: '/payments',  icon: <MdOutlinePayments />,           label: 'Payments',         roles: ['admin', 'staff'] },
  { to: '/history/stock',  icon: <MdOutlineHistory />,            label: 'Stock History',    roles: ['admin', 'staff'] },
  { to: '/history/orders', icon: <MdOutlineAssignment />,         label: 'Order History',    roles: ['admin', 'staff'] },
  { to: '/my-orders', icon: <MdOutlineReceiptLong />,        label: 'My Orders',        roles: ['buyer'] },
  { to: '/users',     icon: <MdOutlineGroup />,               label: 'User Management', roles: ['admin'] },
];

export default function Sidebar({ onNavigate }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.name || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <img src={logo} alt="SPIMS" className="sidebar__logo" />
        <div className="sidebar__tagline">Smart Poultry Inventory</div>
      </div>

      <div className="sidebar__user">
        <div className="sidebar__avatar">{initials}</div>
        <div>
          <div className="sidebar__user-name">{user?.name}</div>
          <div className="sidebar__user-role">{user?.role}</div>
        </div>
      </div>

      <nav className="sidebar__nav">
        {LINKS.filter((l) => l.roles.includes(user?.role)).map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            onClick={onNavigate}
            className={({ isActive }) => `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`}
          >
            <span className="sidebar__link-icon">{link.icon}</span>
            {link.label}
          </NavLink>
        ))}
      </nav>

      <button className="sidebar__logout" onClick={handleLogout}>
        <MdOutlineLogout />
        Logout
      </button>
    </aside>
  );
}
