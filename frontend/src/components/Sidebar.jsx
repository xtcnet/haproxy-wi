import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  IconDashboard,
  IconNetwork,
  IconServer,
  IconCertificate,
  IconCloudComputing,
  IconFileText,
  IconSettings,
  IconUsers,
  IconLogout,
} from '@tabler/icons-react';

const navItems = [
  { to: '/', icon: IconDashboard, label: 'Dashboard' },
  { to: '/proxies', icon: IconNetwork, label: 'Proxies' },
  { to: '/servers', icon: IconServer, label: 'Servers' },
  { to: '/certificates', icon: IconCertificate, label: 'Certificates' },
  { to: '/nodes', icon: IconCloudComputing, label: 'Nodes' },
  { to: '/logs', icon: IconFileText, label: 'Logs' },
  { to: '/config', icon: IconSettings, label: 'Config' },
  { to: '/users', icon: IconUsers, label: 'Users' },
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="navbar navbar-vertical navbar-expand-lg" data-bs-theme="dark">
      <div className="container-fluid">
        <h1 className="navbar-brand navbar-brand-autodark">
          <a href="/" style={{ textDecoration: 'none', color: 'inherit' }}>
            HAProxy-WI
          </a>
        </h1>
        <div className="navbar-collapse collapse show">
          <ul className="navbar-nav pt-lg-3">
            {navItems.map((item) => (
              <li className="nav-item" key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `nav-link ${isActive ? 'active' : ''}`
                  }
                >
                  <span className="nav-link-icon d-md-none d-lg-inline-block">
                    <item.icon size={20} />
                  </span>
                  <span className="nav-link-title">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
          <div className="mt-auto p-3">
            <div className="d-flex align-items-center text-white mb-2">
              <span className="me-2">{user?.display_name}</span>
            </div>
            <button
              className="btn btn-outline-light btn-sm w-100"
              onClick={handleLogout}
            >
              <IconLogout size={16} className="me-1" /> Logout
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
