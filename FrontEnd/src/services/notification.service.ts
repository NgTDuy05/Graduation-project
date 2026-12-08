import { api } from './api';

export interface NotificationItem {
  _id: string;
  userId: number;
  type: 'ASSIGNMENT' | 'GRADE' | 'DEADLINE' | 'ANNOUNCEMENT' | 'CLASS' | 'SYSTEM';
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
}

export const notificationService = {
  async getMyNotifications(limit = 20): Promise<{
    notifications: NotificationItem[];
    unreadCount: number;
  }> {
    const res = await api.get(`/notifications?limit=${limit}`);
    return res.data;
  },

  async markAsRead(notificationId: string): Promise<{ message: string }> {
    const res = await api.patch(`/notifications/${notificationId}/read`);
    return res.data;
  },

  async markAllAsRead(): Promise<{ message: string }> {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },
};
