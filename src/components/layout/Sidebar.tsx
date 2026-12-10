import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  BellRing,
  BookOpen,
  Bot,
  CalendarClock,
  Compass,
  FileCheck2,
  FlaskConical,
  Globe,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  Library,
  MapPin,
  Network,
  Printer,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAuth } from '@/features/authentication';
import { Badge } from '@/components/common';

interface SidebarProps {
  unreadCount: number;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  roles?: string[];
}

export const Sidebar: React.FC<SidebarProps> = ({ unreadCount }) => {
  const { user } = useAuth();

  const roleSubtitle =
    user?.role === 'staff'
      ? 'Librarian Command Center'
      : user?.role === 'faculty'
        ? 'Faculty & Research Portal'
        : `Student Portal · ${user?.memberCode ?? 'PVPSIT'}`;

  const groups: Array<{ title: string; items: NavItem[] }> =
    user?.role === 'staff'
      ? [
          {
            title: 'Librarian Operations',
            items: [
              { to: '/dashboard', label: 'Command Center', icon: <LayoutDashboard size={17} /> },
              { to: '/staff-management', label: 'Staff & Analytics', icon: <Users size={17} />, roles: ['staff'] },
              { to: '/notifications', label: 'All Campus Alerts', icon: <Bell size={17} />, badge: unreadCount },
            ],
          },
          {
            title: 'Catalog & Floor Map',
            items: [
              { to: '/discover', label: 'Book Discovery', icon: <Compass size={17} /> },
              { to: '/library-twin', label: 'Library Twin Map', icon: <MapPin size={17} /> },
              { to: '/bookings', label: 'Seat Pre-Booking', icon: <CalendarClock size={17} /> },
              { to: '/eprint', label: 'E-Print Flow', icon: <Printer size={17} /> },
            ],
          },
          {
            title: 'Academic & Portals',
            items: [
              { to: '/pvpsit-portal', label: 'PVPSIT Portal', icon: <Globe size={17} /> },
              { to: '/national-library', label: 'National Library', icon: <Landmark size={17} /> },
              { to: '/research-papers', label: 'Research & Journals', icon: <FlaskConical size={17} /> },
              { to: '/visual-studio', label: 'PDF & Visual Studio', icon: <Network size={17} /> },
              { to: '/exam-alerts', label: 'Exam Alerts (Live)', icon: <BellRing size={17} /> },
              { to: '/academic-documents', label: 'Academic Repo', icon: <FileCheck2 size={17} /> },
            ],
          },
        ]
      : user?.role === 'faculty'
        ? [
            {
              title: 'Faculty Workspace',
              items: [
                { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
                { to: '/research-papers', label: 'Research & Journals', icon: <FlaskConical size={17} /> },
                { to: '/visual-studio', label: 'PDF & Visual Studio', icon: <Network size={17} /> },
                { to: '/academic-documents', label: 'Academic Repo', icon: <FileCheck2 size={17} /> },
                { to: '/notifications', label: 'Notifications', icon: <Bell size={17} />, badge: unreadCount },
              ],
            },
            {
              title: 'Catalog & Navigation',
              items: [
                { to: '/discover', label: 'Book Discovery', icon: <Compass size={17} /> },
                { to: '/recommendations', label: 'Recommendations', icon: <Sparkles size={17} /> },
                { to: '/book-bot', label: 'AI Book Bot', icon: <Bot size={17} /> },
                { to: '/library-twin', label: 'Library Twin Map', icon: <MapPin size={17} /> },
              ],
            },
            {
              title: 'Portals & Services',
              items: [
                { to: '/pvpsit-portal', label: 'PVPSIT Portal', icon: <Globe size={17} /> },
                { to: '/national-library', label: 'National Library', icon: <Landmark size={17} /> },
                { to: '/digital-library', label: 'Digital Library', icon: <Library size={17} /> },
                { to: '/exam-alerts', label: 'Exam Alerts (Live)', icon: <BellRing size={17} /> },
                { to: '/bookings', label: 'Seat Pre-Booking', icon: <CalendarClock size={17} /> },
                { to: '/eprint', label: 'E-Print Flow', icon: <Printer size={17} /> },
              ],
            },
          ]
        : [
            {
              title: 'My Overview',
              items: [
                { to: '/dashboard', label: 'Dashboard', icon: <LayoutDashboard size={17} /> },
                { to: '/notifications', label: 'Notifications', icon: <Bell size={17} />, badge: unreadCount },
                { to: '/pvpsit-portal', label: 'PVPSIT Portal', icon: <Globe size={17} /> },
                { to: '/national-library', label: 'National Library', icon: <Landmark size={17} /> },
              ],
            },
            {
              title: 'Discover & Navigate',
              items: [
                { to: '/discover', label: 'Book Discovery', icon: <Compass size={17} /> },
                { to: '/recommendations', label: 'Recommendations', icon: <Sparkles size={17} /> },
                { to: '/book-bot', label: 'AI Book Bot', icon: <Bot size={17} /> },
                { to: '/library-twin', label: 'Library Twin Map', icon: <MapPin size={17} /> },
              ],
            },
            {
              title: 'Study, Research & Exams',
              items: [
                { to: '/visual-studio', label: 'PDF & Visual Studio', icon: <Network size={17} /> },
                { to: '/exam-alerts', label: 'Exam Alerts (Live)', icon: <BellRing size={17} /> },
                { to: '/exam-hub', label: 'Exam Hub', icon: <GraduationCap size={17} /> },
                { to: '/research-papers', label: 'Research & Journals', icon: <FlaskConical size={17} /> },
                { to: '/digital-library', label: 'Digital Library', icon: <Library size={17} /> },
                { to: '/academic-documents', label: 'Academic Repo', icon: <FileCheck2 size={17} /> },
              ],
            },
            {
              title: 'My Campus Services',
              items: [
                { to: '/bookings', label: 'Seat Pre-Booking', icon: <CalendarClock size={17} /> },
                { to: '/eprint', label: 'E-Print Flow', icon: <Printer size={17} /> },
              ],
            },
          ];

  return (
    <aside className="kairo-sidebar" aria-label="Primary navigation">
      <div className="kairo-brand">
        <div className="kairo-brand-logo">
          <BookOpen size={20} />
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: '17px', letterSpacing: '-0.02em', color: '#fff' }}>
            KAIRO
          </div>
          <div style={{ fontSize: '11px', color: '#cbd5e1' }}>{roleSubtitle}</div>
        </div>
      </div>

      <nav className="kairo-nav-scroll">
        {groups.map((group) => {
          const visibleItems = group.items.filter(
            (item) => !item.roles || (user && item.roles.includes(user.role))
          );
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title} className="kairo-nav-group">
              <div className="kairo-nav-label">{group.title}</div>
              {visibleItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `kairo-nav-link ${isActive ? 'active' : ''}`}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {typeof item.badge === 'number' && item.badge > 0 && (
                    <Badge tone="warning">{item.badge}</Badge>
                  )}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>

      {user && (
        <div
          style={{
            padding: '14px 16px',
            borderTop: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div
            style={{
              width: '34px',
              height: '34px',
              borderRadius: '50%',
              background: 'var(--primary)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontSize: '12px',
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {user.avatarInitials}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: '#fff' }}>{user.name}</div>
            <div style={{ fontSize: '11.5px', color: '#94a3b8', textTransform: 'capitalize' }}>
              {user.role} · {user.branch}
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
