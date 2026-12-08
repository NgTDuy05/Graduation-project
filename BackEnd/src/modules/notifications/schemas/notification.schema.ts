import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type NotificationDocument = Notification & Document;

export type NotificationType =
  | 'ASSIGNMENT'
  | 'GRADE'
  | 'DEADLINE'
  | 'ANNOUNCEMENT'
  | 'CLASS'
  | 'SYSTEM';

@Schema({ collection: 'notifications', timestamps: true })
export class Notification {
  @Prop({ required: true, index: true })
  userId: number;

  @Prop({
    type: String,
    enum: ['ASSIGNMENT', 'GRADE', 'DEADLINE', 'ANNOUNCEMENT', 'CLASS', 'SYSTEM'],
    default: 'SYSTEM',
  })
  type: NotificationType;

  @Prop({ required: true })
  title: string;

  @Prop({ required: true })
  message: string;

  @Prop({ default: null })
  link?: string;

  @Prop({ default: false, index: true })
  isRead: boolean;

  @Prop({ type: Object, default: {} })
  metadata?: Record<string, unknown>;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ userId: 1, createdAt: -1 });
