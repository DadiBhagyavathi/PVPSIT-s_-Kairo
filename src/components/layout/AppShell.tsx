import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { FloatingBookBot } from '@/features/book-bot';
import { generateDueReminders, getKolkataDateAndHour } from '@/features/notifications/reminderEngine';
import { kairoDataStore } from '@/services/dataStore';
import { MobileNav } from './MobileNav';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

export const AppShell: React.FC = () => {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const sync = async () => {
      const items = await kairoDataStore.operations.getNotifications();
      if (active) {
        setUnreadCount(items.filter((n) => !n.readAt).length);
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
            setUnreadCount(nextNotifications.filter((n) => !n.readAt).length);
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
  }, []);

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
