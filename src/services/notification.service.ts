import { apiClient } from './apiClient';
import type { NotificationItem, NotificationsResponse } from '../models/notification.model';

export async function getAll(signal?: AbortSignal): Promise<NotificationsResponse> {
  const response = await apiClient<NotificationsResponse>('/notifications', { signal });
  if (!response || !Array.isArray(response.notifications)) return { notifications: [], unreadCount: 0 };
  return response;
}

export async function markAsRead(id: string): Promise<{ notification: NotificationItem; unreadCount: number }> {
  const response = await apiClient<{ notification: NotificationItem; unreadCount: number }>(
    `/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' },
  );
  if (!response) throw new Error('El servidor no devolvió la notificación actualizada.');
  return response;
}

export async function markAllAsRead(): Promise<{ updatedCount?: number; unreadCount: number }> {
  const response = await apiClient<{ updatedCount?: number; unreadCount: number }>(
    '/notifications/read-all', { method: 'PATCH' },
  );
  return response ?? { unreadCount: 0 };
}
