import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuth } from '@/features/authentication';
import { FloatingBookBot } from '@/features/book-bot';
import { generateDueReminders, getKolkataDateAndHour } from '@/features/notifications/reminderEngine';
import { kairoDataStore } from '@/services/dataStore';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const AppShell: React.FC = () => {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const isVisibleToUser = (targetUserId: string) =>
      !user || user.role === 'staff' || targetUserId === user.id || targetUserId === 'ALL';

    const sync = async () => {
      const items = await kairoDataStore.operations.getNotifications();
      if (active) {
        setUnreadCount(items.filter((n) => !n.readAt && isVisibleToUser(n.userId)).length);
      }

      // Run 07:00 Asia/Kolkata reminder check while app tab is open
      const { hour } = getKolkataDateAndHour();
      if (hour >= 7) {
        const [loans, books] = await Promise.all([
          kairoDataStore.catalog.getLoans(),
          kairoDataStore.catalog.getBooks(),
        ]);
        const { nextNotifications, createdCount } = generateDueReminders(loans, books, items);
        if (createdCount > 0) {
          await kairoDataStore.operations.saveNotifications(nextNotifications);
          if (active) {
            setUnreadCount(nextNotifications.filter((n) => !n.readAt && isVisibleToUser(n.userId)).length);
          }
        }
      }
    };

    sync();
    const timer = window.setInterval(sync, 15000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user]);

  return (
    <div className="kairo-shell">
      <Sidebar unreadCount={unreadCount} />
      <div className="kairo-main-wrap">
        <Topbar unreadCount={unreadCount} />
        <main className="kairo-content">
          <Outlet />
        </main>
      </div>
      <MobileNav />
      <FloatingBookBot />
    </div>
  );
};
