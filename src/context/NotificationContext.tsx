import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import type { NotificationItem } from '../models/notification.model';
import * as notificationService from '../services/notification.service';

interface Value { notifications: NotificationItem[]; unreadCount: number; loading: boolean; refresh: (signal?: AbortSignal) => Promise<void>; markRead: (id: string) => Promise<NotificationItem>; markAll: () => Promise<void>; }
const Context = createContext<Value | null>(null);
export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async (signal?: AbortSignal) => {
    if (!user) { setNotifications([]); setUnreadCount(0); return; }
    setLoading(true);
    try { const result = await notificationService.getAll(signal); setNotifications(result.notifications); setUnreadCount(result.unreadCount); }
    finally { setLoading(false); }
  }, [user]);
  const markRead = useCallback(async (id: string) => {
    const result = await notificationService.markAsRead(id);
    setNotifications((items) => items.map((item) => item._id === id ? result.notification : item));
    setUnreadCount(result.unreadCount);
    return result.notification;
  }, []);
  const markAll = useCallback(async () => {
    const result = await notificationService.markAllAsRead();
    setNotifications((items) => items.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(result.unreadCount);
  }, []);
  useEffect(() => { if (user) void refresh().catch(() => undefined); else { setNotifications([]); setUnreadCount(0); } }, [user, refresh]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active' && user) void refresh().catch(() => undefined);
    });
    return () => subscription.remove();
  }, [user, refresh]);
  const value = useMemo(() => ({ notifications, unreadCount, loading, refresh, markRead, markAll }), [notifications, unreadCount, loading, refresh, markRead, markAll]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useNotifications() { const value = useContext(Context); if (!value) throw new Error('useNotifications debe usarse dentro de NotificationProvider'); return value; }
