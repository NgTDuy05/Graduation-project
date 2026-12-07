import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatMessage, ChatMessageSchema } from './schemas/chat-message.schema';
import { Announcement, AnnouncementSchema } from './schemas/announcement.schema';
import { Class } from '../classes/entities/class.entity';
import { ClassMember } from '../classes/entities/class-member.entity';
import { AuthModule } from '../auth/auth.module';
import { ChatService } from './chat.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([Class, ClassMember]),
    MongooseModule.forFeature([
      { name: ChatMessage.name, schema: ChatMessageSchema },
      { name: Announcement.name, schema: AnnouncementSchema },
    ]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway],
  exports: [ChatService, ChatGateway],
})
export class ChatModule {}
