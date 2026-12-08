import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from './schemas/notification.schema';

export interface CreateNotificationInput {
  userId: number;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
  ) {}

  async createForUser(input: CreateNotificationInput): Promise<void> {
    try {
      await this.notificationModel.create({
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        link: input.link,
        metadata: input.metadata || {},
        isRead: false,
      });
    } catch (err) {
      this.logger.warn(
        `Không thể tạo thông báo cho user ${input.userId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async createForUsers(
    userIds: number[],
    payload: Omit<CreateNotificationInput, 'userId'>,
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
    if (uniqueIds.length === 0) return;

    try {
      await this.notificationModel.insertMany(
        uniqueIds.map((userId) => ({
          userId,
          type: payload.type,
          title: payload.title,
          message: payload.message,
          link: payload.link,
          metadata: payload.metadata || {},
          isRead: false,
        })),
      );
    } catch (err) {
      this.logger.warn(
        `Không thể tạo thông báo hàng loạt: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async getMyNotifications(userId: number, limit = 20) {
    const [notifications, unreadCount] = await Promise.all([
      this.notificationModel
        .find({ userId })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean()
        .exec(),
      this.notificationModel.countDocuments({ userId, isRead: false }),
    ]);

    return {
      notifications,
      unreadCount,
    };
  }

  async markAsRead(userId: number, notificationId: string) {
    await this.notificationModel
      .updateOne({ _id: notificationId, userId }, { $set: { isRead: true } })
      .exec();
    return { message: 'Đã đánh dấu đã đọc' };
  }

  async markAllAsRead(userId: number) {
    await this.notificationModel
      .updateMany({ userId, isRead: false }, { $set: { isRead: true } })
      .exec();
    return { message: 'Đã đánh dấu tất cả thông báo là đã đọc' };
  }
}
