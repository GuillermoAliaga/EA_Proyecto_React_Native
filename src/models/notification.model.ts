export const NOTIFICATION_TYPES = [
  'ACTIVITY_REPORTED', 'ACTIVITY_AUTO_HIDDEN', 'ACTIVITY_INVITE', 'FRIEND_JOINED_ACTIVITY',
  'ACTIVITY_RECOMMENDED', 'FRIEND_REQUEST', 'ACTIVITY_NEW_PARTICIPANT', 'STORE_HOST_REQUEST',
  'STORE_HOST_APPROVED', 'STORE_HOST_REJECTED',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export interface NotificationItem {
  _id: string;
  type: NotificationType | string;
  title?: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  relatedActivityId?: string | { _id: string } | null;
  [key: string]: unknown;
}
export interface NotificationsResponse {
  notifications: NotificationItem[];
  unreadCount: number;
}
