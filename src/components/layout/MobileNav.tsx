import React from 'react';
import { NavLink } from 'react-router-dom';
import { Bell, CalendarClock, Compass, LayoutDashboard, MapPin } from 'lucide-react';

export const MobileNav: React.FC = () => {
  const links = [
    { to: '/dashboard', label: 'Home', icon: <LayoutDashboard size={18} /> },
    { to: '/discover', label: 'Books', icon: <Compass size={18} /> },
    { to: '/library-twin', label: 'Map', icon: <MapPin size={18} /> },
    { to: '/bookings', label: 'Pods', icon: <CalendarClock size={18} /> },
    { to: '/notifications', label: 'Alerts', icon: <Bell size={18} /> },
  ];

  return (
    <nav className="kairo-mobile-nav" aria-label="Mobile navigation">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          style={({ isActive }) => ({
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '2px',
            fontSize: '11px',
            fontWeight: 600,
            color: isActive ? 'var(--primary)' : 'var(--text-subtle)',
            padding: '4px 8px',
          })}
        >
          {link.icon}
          <span>{link.label}</span>
        </NavLink>
      ))}
    </nav>
  );
};
