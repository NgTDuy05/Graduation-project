import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type TutorMessageDocument = TutorMessage & Document;

@Schema({ collection: 'tutor_messages', timestamps: true })
export class TutorMessage {
  @Prop({ required: true, index: true })
  userId: number;

  @Prop({ required: true, index: true })
  lessonId: string;

  @Prop({ type: String, enum: ['user', 'tutor'], required: true })
  sender: 'user' | 'tutor';

  @Prop({ required: true })
  text: string;

  @Prop()
  interactionId?: string;

  @Prop({ default: false })
  poweredByGemini?: boolean;
}

export const TutorMessageSchema = SchemaFactory.createForClass(TutorMessage);
TutorMessageSchema.index({ userId: 1, lessonId: 1, createdAt: 1 });
